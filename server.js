
'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const multer = require('multer');
const path = require('path');
const rateLimit = require('express-rate-limit');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const app = express();
const PORT = process.env.PORT || 10000;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');

const SITE_URL = process.env.SITE_URL || 'https://kakoulou-ai.onrender.com';
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID || 'htpnPWdm8xHtoN1CNqo7';
const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const IMAGE_MODEL = process.env.CLOUDFLARE_IMAGE_MODEL || '@cf/black-forest-labs/flux-1-schnell';

app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));
app.use(cors({ origin: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Website files are inside /public.
app.use(express.static(PUBLIC));
app.use('/assets', express.static(path.join(PUBLIC, 'assets'), { maxAge: '7d' }));
app.use('/models', express.static(path.join(PUBLIC, 'models'), { maxAge: '30d' }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many requests. Please wait one minute and try again.' }
});
app.use('/api/', apiLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 4 }
});

const LANGUAGES = {
  el: 'Greek',
  en: 'English',
  zh: 'Chinese',
  ru: 'Russian',
  uk: 'Ukrainian',
  it: 'Italian',
  es: 'Spanish'
};

const SYSTEM_PROMPT = `You are NICOLA TESLA AI, a precise, capable multilingual assistant. Answer in the visitor's selected language. Be thorough but clear. Never invent sources, quotations, facts, capabilities, or actions. Distinguish verified facts, inference, and uncertainty. For coding, provide complete, runnable solutions, explain file placement and configuration, and consider security, validation, error handling, accessibility and mobile use. For research, prioritize primary sources, compare independent sources, identify disagreements and dates, and cite only supplied source URLs. Do not claim you browsed unless search material was supplied.`;

function safeUrl(value) {
  try {
    const u = new URL(value);
    return ['https:', 'http:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

function getUserQuestion(messages) {
  return [...messages].reverse().find(m => m.role === 'user')?.content?.toString() || '';
}

async function groq(messages, maxTokens = 5000) {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured in Render.');
  }

  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GROQ_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      max_tokens: maxTokens,
      temperature: 0.35
    })
  });

  const d = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw new Error(d.error?.message || `AI provider returned HTTP ${r.status}`);
  }

  const answer = d.choices?.[0]?.message?.content;
  if (!answer) throw new Error('AI provider returned an empty answer.');

  return answer;
}

async function tavilySearch(query, deep = false) {
  if (!TAVILY_API_KEY) {
    throw new Error('TAVILY_API_KEY is not configured in Render.');
  }

  const r = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TAVILY_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query,
      topic: 'general',
      search_depth: 'advanced',
      max_results: deep ? 12 : 7,
      chunks_per_source: deep ? 3 : 2,
      include_answer: false,
      include_raw_content: deep ? 'markdown' : false,
      include_images: !deep,
      include_image_descriptions: !deep
    })
  });

  const d = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw new Error(d.detail || d.message || `Search provider returned HTTP ${r.status}`);
  }

  const results = (d.results || [])
    .map(x => ({
      title: String(x.title || 'Untitled source'),
      url: safeUrl(x.url),
      content: String(x.raw_content || x.content || '').slice(0, deep ? 12000 : 4500),
      score: x.score ?? null
    }))
    .filter(x => x.url);

  const sources = results.map((x, i) => ({
    id: i + 1,
    title: x.title,
    url: x.url,
    score: x.score
  }));

  const images = (d.images || [])
    .map(x => ({
      url: safeUrl(typeof x === 'string' ? x : x.url || x.image_url),
      description: typeof x === 'string' ? '' : (x.description || x.alt || '')
    }))
    .filter(x => x.url)
    .slice(0, 8);

  return { results, sources, images };
}

async function extractFiles(files) {
  const extracted = [];

  for (const f of (files || []).slice(0, 4)) {
    const name = String(f.originalname || 'uploaded-file').slice(0, 160);
    let text = '';

    try {
      if (f.mimetype === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) {
        text = (await pdfParse(f.buffer)).text;
      } else if (f.mimetype.includes('wordprocessingml') || name.toLowerCase().endsWith('.docx')) {
        text = (await mammoth.extractRawText({ buffer: f.buffer })).value;
      } else if (
        f.mimetype.startsWith('text/') ||
        /\.(txt|md|csv|json|js|ts|html|css|py|java|xml|log)$/i.test(name)
      ) {
        text = f.buffer.toString('utf8');
      } else {
        text = `[${name}: unsupported text extraction for ${f.mimetype || 'unknown file type'}]`;
      }
    } catch (e) {
      text = `[Could not extract ${name}: ${e.message}]`;
    }

    extracted.push({ name, text: text.slice(0, 18000) });
  }

  return extracted;
}

function languagePrompt(code) {
  return `LANGUAGE: Reply entirely in ${LANGUAGES[code] || 'English'}, unless the user explicitly asks for a different language.`;
}

// Main website: public/index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'index.html'));
});

// Frontend scripts inside public/
app.get('/app.js', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'app.js'));
});

app.get('/firebase-auth.js', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'firebase-auth.js'));
});

app.get('/style.css', (req, res) => {
  res.sendFile(path.join(PUBLIC, 'style.css'));
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml`
  );
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(
    `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE_URL}/</loc></url></urlset>`
  );
});

app.get('/api/health', (req, res) => {
  res.json({
    name: 'NICOLA TESLA AI',
    status: 'online',
    model: GROQ_MODEL,
    modes: ['chat', 'research', 'coding', 'image'],
    search: Boolean(TAVILY_API_KEY),
    imageGeneration: Boolean(CF_ACCOUNT_ID && CF_API_TOKEN),
    voice: Boolean(ELEVENLABS_API_KEY),
    uploads: true,
    languages: Object.keys(LANGUAGES),
    avatar: {
      portrait: '/assets/tesla-avatar.png',
      package: '/assets/flexatar-5174c0bd-e2fc-4f64-a495-6317008277f4.p',
      rendererInstalled: false,
      lipSyncReady: false
    }
  });
});

// Chat, web search and document uploads.
app.post('/api/chat', upload.array('files', 4), async (req, res) => {
  try {
    const body = req.body || {};
    let messages = [];

    if (Array.isArray(body.messages)) {
      messages = body.messages;
    } else if (typeof body.messages === 'string') {
      messages = JSON.parse(body.messages);
    } else if (body.message) {
      messages = [{ role: 'user', content: body.message }];
    }

    messages = messages.slice(-18).map(m => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content || '').slice(0, 16000)
    }));

    if (!messages.length) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const lang = String(body.language || 'en');
    const question = getUserQuestion(messages);
    const files = await extractFiles(req.files || []);

    let search = { results: [], sources: [], images: [] };
    const wantSearch = body.webSearch === true || body.webSearch === 'true';

    if (wantSearch && question) {
      search = await tavilySearch(question, false);
    }

    const fileContext = files.length
      ? `\nUPLOADED FILE EXTRACTS:\n${files.map(f => `\nFILE: ${f.name}\n${f.text}`).join('\n')}`
      : '';

    const webContext = search.results.length
      ? `\nWEB RESULTS:\n${search.results.map((s, i) =>
          `[${i + 1}] ${s.title}\nURL: ${s.url}\n${s.content}`
        ).join('\n\n')}\nCite claims with matching URLs.`
      : '';

    const reply = await groq([
      {
        role: 'system',
        content: `${SYSTEM_PROMPT}\n${languagePrompt(lang)}${fileContext}${webContext}`
      },
      ...messages
    ]);

    res.json({
      reply,
      searchStatus: wantSearch ? 'completed' : 'not_requested',
      sources: search.sources,
      images: search.images,
      files: files.map(f => f.name)
    });
  } catch (e) {
    console.error('chat:', e);
    res.status(500).json({ error: e.message || 'Chat request failed.' });
  }
});

// Deep research.
app.post('/api/research', async (req, res) => {
  try {
    const question = String(req.body?.question || '').trim().slice(0, 2000);
    const lang = String(req.body?.language || 'en');

    if (question.length < 4) {
      return res.status(400).json({
        error: 'Enter a research question with a little more detail.'
      });
    }

    const research = await tavilySearch(question, true);

    if (!research.results.length) {
      return res.status(502).json({
        error: 'The research search returned no usable sources.'
      });
    }

    const sourcePack = research.results.map((s, i) =>
      `SOURCE [${i + 1}]\nTitle: ${s.title}\nURL: ${s.url}\nExtracted material:\n${s.content}`
    ).join('\n\n----------------\n\n');

    const instructions = `Perform a rigorous deep-research synthesis. Structure the report with: Executive summary; Scope and method; Detailed findings; Chronology if relevant; Comparison of sources; Conflicts, gaps and uncertainty; Conclusions; Further research. Cite material factual claims inline as [1], [2] etc. List exact source URLs. Never invent citations. ${languagePrompt(lang)}`;

    const answer = await groq([
      { role: 'system', content: SYSTEM_PROMPT + '\n' + instructions },
      {
        role: 'user',
        content: `RESEARCH QUESTION:\n${question}\n\nSOURCE PACK:\n${sourcePack}`
      }
    ], 7000);

    res.json({
      answer,
      sources: research.sources,
      sourceCount: research.sources.length,
      mode: 'deep-research'
    });
  } catch (e) {
    console.error('research:', e);
    res.status(500).json({ error: e.message || 'Deep research failed.' });
  }
});

// Image generation.
app.post('/api/image', async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim();

    if (prompt.length < 5 || prompt.length > 1800) {
      return res.status(400).json({
        error: 'Image prompt must be between 5 and 1,800 characters.'
      });
    }

    if (!CF_ACCOUNT_ID || !CF_API_TOKEN) {
      return res.status(503).json({
        error: 'Image creation is not configured yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Render.'
      });
    }

    if (!/^@?[a-z0-9._-]+(?:\/[a-z0-9._-]+)+$/i.test(IMAGE_MODEL)) {
      throw new Error('Invalid CLOUDFLARE_IMAGE_MODEL setting.');
    }

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(CF_ACCOUNT_ID)}/ai/run/${IMAGE_MODEL}`;

    const r = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CF_API_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prompt, steps: 8 }),
      signal: AbortSignal.timeout(120000)
    });

    const data = await r.json().catch(() => ({}));

    if (!r.ok || data.success === false) {
      throw new Error(data.errors?.[0]?.message || `Image provider returned HTTP ${r.status}`);
    }

    const base64 = data.result?.image || data.image;

    if (!base64) {
      throw new Error('Image provider did not return an image.');
    }

    res.json({
      image: `data:image/jpeg;base64,${base64}`,
      model: IMAGE_MODEL,
      prompt
    });
  } catch (e) {
    console.error('image:', e);
    res.status(500).json({ error: e.message || 'Image generation failed.' });
  }
});

// ElevenLabs voice.
app.post('/api/voice', async (req, res) => {
  try {
    const text = String(req.body?.text || '').trim().slice(0, 4500);

    if (!text) {
      return res.status(400).json({ error: 'Text is required.' });
    }

    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: 'Voice API is not configured; browser speech can still be used.'
      });
    }

    const r = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
          'Content-Type': 'application/json',
          Accept: 'audio/mpeg'
        },
        body: JSON.stringify({
          text,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.8,
            style: 0.25,
            use_speaker_boost: true
          }
        })
      }
    );

    if (!r.ok) {
      throw new Error(`Voice provider returned HTTP ${r.status}`);
    }

    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(audio);
  } catch (e) {
    console.error('voice:', e);
    res.status(502).json({ error: e.message || 'Voice generation failed.' });
  }
});

// Not-found handler.
app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// Error handler.
app.use((err, req, res, next) => {
  console.error('Unhandled request error:', err);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      error: err.code === 'LIMIT_FILE_SIZE'
        ? 'Each file must be 12 MB or smaller.'
        : 'File upload limit exceeded.'
    });
  }

  res.status(500).json({ error: 'Unexpected server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `NICOLA TESLA AI listening on ${PORT}; ` +
    `Groq=${Boolean(GROQ_API_KEY)} ` +
    `Tavily=${Boolean(TAVILY_API_KEY)} ` +
    `CloudflareImages=${Boolean(CF_ACCOUNT_ID && CF_API_TOKEN)} ` +
    `ElevenLabs=${Boolean(ELEVENLABS_API_KEY)}`
  );
});
