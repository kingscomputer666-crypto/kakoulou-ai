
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
const SITE_URL = process.env.SITE_URL || 'https://kakoulouai.com';

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID || 'htpnPWdm8xHtoN1CNqo7';

const CF_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CF_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN;

const GROQ_MODEL =
  process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const IMAGE_MODEL =
  process.env.CLOUDFLARE_IMAGE_MODEL ||
  '@cf/black-forest-labs/flux-1-schnell';

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const MODELS_DIR = path.join(PUBLIC_DIR, 'models');

app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

app.use(cors({
  origin: true
}));

app.use(express.json({
  limit: '2mb'
}));

app.use(express.urlencoded({
  extended: true,
  limit: '2mb'
}));

// Static Tesla images and avatar assets.
app.use('/assets', express.static(ASSETS_DIR, {
  maxAge: '7d',
  fallthrough: true
}));

// Flexatar renderer and neural model assets.
// These folders must exist in the repository when the
// official renderer and model files are installed.
app.use('/models', express.static(MODELS_DIR, {
  maxAge: '30d',
  fallthrough: true
}));

app.use('/vendor', express.static(
  path.join(PUBLIC_DIR, 'vendor'), {
    maxAge: '30d',
    fallthrough: true
  }
));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please wait one minute and try again.'
  }
});

app.use('/api/', apiLimiter);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
    files: 4
  }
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

const SYSTEM_PROMPT = `
You are NICOLA TESLA AI, a precise and capable multilingual AI assistant.

Answer in the visitor's selected language.

Be clear, helpful, thorough and honest.

Never invent sources, quotations, facts, capabilities or actions.

Distinguish verified facts, inference and uncertainty.

For coding requests:
- Provide complete, runnable solutions.
- Give exact file paths.
- Explain installation and configuration.
- Include security, validation and error handling.
- Consider Android and mobile browser compatibility.

For research:
- Prioritize primary and official sources.
- Compare independent sources.
- Identify disagreements and dates.
- Cite only supplied source URLs.
- Never claim to have browsed unless search material was supplied.

Do not claim an action has succeeded unless it actually has.
`;

function safeUrl(value) {
  try {
    const url = new URL(value);

    if (
      url.protocol !== 'https:' &&
      url.protocol !== 'http:'
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function getUserQuestion(messages) {
  return [...messages]
    .reverse()
    .find(message => message.role === 'user')
    ?.content?.toString() || '';
}

function languagePrompt(code) {
  return `LANGUAGE: Reply entirely in ${
    LANGUAGES[code] || 'English'
  }, unless the user explicitly asks for another language.`;
}

async function groq(messages, maxTokens = 5000) {
  if (!GROQ_API_KEY) {
    throw new Error(
      'GROQ_API_KEY is not configured in Render.'
    );
  }

  const response = await fetch(
    'https://api.groq.com/openai/v1/chat/completions',
    {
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
      }),

      signal: AbortSignal.timeout(120000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
      `AI provider returned HTTP ${response.status}`
    );
  }

  const answer = data.choices?.[0]?.message?.content;

  if (!answer) {
    throw new Error('AI provider returned an empty answer.');
  }

  return answer;
}

async function tavilySearch(query, deep = false) {
  if (!TAVILY_API_KEY) {
    throw new Error(
      'TAVILY_API_KEY is not configured. Add it in Render to enable web research.'
    );
  }

  const response = await fetch(
    'https://api.tavily.com/search',
    {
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
      }),

      signal: AbortSignal.timeout(120000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.message ||
      `Search provider returned HTTP ${response.status}`
    );
  }

  const results = (data.results || [])
    .map(item => ({
      title: String(item.title || 'Untitled source'),
      url: safeUrl(item.url),
      content: String(
        item.raw_content || item.content || ''
      ).slice(0, deep ? 12000 : 4500),
      score: item.score ?? null
    }))
    .filter(item => item.url);

  const sources = results.map((item, index) => ({
    id: index + 1,
    title: item.title,
    url: item.url,
    score: item.score
  }));

  const images = (data.images || [])
    .map(item => ({
      url: safeUrl(
        typeof item === 'string'
          ? item
          : item.url || item.image_url
      ),
      description:
        typeof item === 'string'
          ? ''
          : item.description || item.alt || ''
    }))
    .filter(item => item.url)
    .slice(0, 8);

  return {
    results,
    sources,
    images
  };
}

async function extractFiles(files) {
  const extracted = [];

  for (const file of (files || []).slice(0, 4)) {
    const name = String(
      file.originalname || 'uploaded-file'
    ).slice(0, 160);

    let content = '';

    try {
      if (
        file.mimetype === 'application/pdf' ||
        name.toLowerCase().endsWith('.pdf')
      ) {
        content = (await pdfParse(file.buffer)).text;

      } else if (
        file.mimetype.includes('wordprocessingml') ||
        name.toLowerCase().endsWith('.docx')
      ) {
        content = (
          await mammoth.extractRawText({
            buffer: file.buffer
          })
        ).value;

      } else if (
        file.mimetype.startsWith('text/') ||
        /\.(txt|md|csv|json|js|ts|html|css|py|java|xml|log)$/i.test(name)
      ) {
        content = file.buffer.toString('utf8');

      } else {
        content =
          `[${name}: unsupported text extraction for ${
            file.mimetype || 'unknown file type'
          }]`;
      }

    } catch (error) {
      content =
        `[Could not extract ${name}: ${error.message}]`;
    }

    extracted.push({
      name,
      text: content.slice(0, 18000)
    });
  }

  return extracted;
}

// Website files.
app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT, 'index.html'));
});

app.get('/app.js', (req, res) => {
  res.sendFile(path.join(ROOT, 'app.js'));
});

app.get('/firebase-auth.js', (req, res) => {
  res.sendFile(path.join(ROOT, 'firebase-auth.js'));
});

app.get('/style.css', (req, res) => {
  res.sendFile(path.join(ROOT, 'style.css'));
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml`
  );
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(
    `<?xml version="1.0"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <url><loc>${SITE_URL}/</loc></url>
    </urlset>`
  );
});

// Health check.
app.get('/api/health', (req, res) => {
  res.json({
    name: 'NICOLA TESLA AI',
    status: 'online',
    model: GROQ_MODEL,
    modes: [
      'chat',
      'research',
      'coding',
      'image'
    ],
    search: Boolean(TAVILY_API_KEY),
    imageGeneration: Boolean(
      CF_ACCOUNT_ID && CF_API_TOKEN
    ),
    voice: Boolean(ELEVENLABS_API_KEY),
    browserSpeechFallback: true,
    uploads: true,
    languages: Object.keys(LANGUAGES),

    avatar: {
      portrait: '/assets/tesla-avatar.png',
      package:
        '/assets/flexatar-5174c0bd-e2fc-4f64-a495-6317008277f4.p',
      rendererInstalled: false,
      lipSyncReady: false
    }
  });
});

// Normal chat, optional web search and document uploads.
app.post(
  '/api/chat',
  upload.array('files', 4),
  async (req, res) => {
    try {
      const body = req.body || {};

      let messages = [];

      if (Array.isArray(body.messages)) {
        messages = body.messages;

      } else if (typeof body.messages === 'string') {
        messages = JSON.parse(body.messages);

      } else if (body.message) {
        messages = [{
          role: 'user',
          content: body.message
        }];
      }

      messages = messages
        .slice(-18)
        .map(message => ({
          role:
            message.role === 'assistant'
              ? 'assistant'
              : 'user',

          content: String(
            message.content || ''
          ).slice(0, 16000)
        }));

      if (!messages.length) {
        return res.status(400).json({
          error: 'Please enter a message.'
        });
      }

      const lang = String(body.language || 'en');

      const question = getUserQuestion(messages);

      const files = await extractFiles(req.files || []);

      let search = {
        results: [],
        sources: [],
        images: []
      };

      const wantSearch =
        body.webSearch === true ||
        body.webSearch === 'true';

      if (wantSearch && question) {
        search = await tavilySearch(question, false);
      }

      const fileContext = files.length
        ? `
UPLOADED FILE EXTRACTS:
${files.map(file => `
FILE: ${file.name}
${file.text}
`).join('\n')}
`
        : '';

      const webContext = search.results.length
        ? `
WEB RESULTS:
${search.results.map((item, index) => `
[${index + 1}] ${item.title}
URL: ${item.url}
${item.content}
`).join('\n')}

Cite claims with matching URLs.
Do not invent facts not present in the supplied results.
`
        : '';

      const reply = await groq([
        {
          role: 'system',

          content:
            `${SYSTEM_PROMPT}\n` +
            `${languagePrompt(lang)}\n` +
            fileContext +
            webContext
        },

        ...messages
      ]);

      res.json({
        reply,

        searchStatus: wantSearch
          ? 'completed'
          : 'not_requested',

        sources: search.sources,
        images: search.images,

        files: files.map(file => file.name)
      });

    } catch (error) {
      console.error('Chat error:', error);

      res.status(500).json({
        error: error.message || 'Chat request failed.'
      });
    }
  }
);

// Deep research.
app.post('/api/research', async (req, res) => {
  try {
    const question = String(
      req.body?.question || ''
    ).trim().slice(0, 2000);

    const lang = String(
      req.body?.language || 'en'
    );

    if (question.length < 4) {
      return res.status(400).json({
        error:
          'Enter a research question with a little more detail.'
      });
    }

    const research = await tavilySearch(question, true);

    if (!research.results.length) {
      return res.status(502).json({
        error:
          'The research search returned no usable sources.'
      });
    }

    const sourcePack = research.results
      .map((item, index) => `
SOURCE [${index + 1}]
Title: ${item.title}
URL: ${item.url}
Extracted material:
${item.content}
`)
      .join('\n----------------\n');

    const instructions = `
Perform a rigorous deep-research synthesis.

Structure:
1. Executive summary
2. Scope and method
3. Detailed findings
4. Chronology, if relevant
5. Comparison of sources
6. Conflicts, gaps and uncertainty
7. Conclusions
8. Further research

Use only the supplied source pack for sourced claims.

Cite factual claims inline as [1], [2] etc.

List the sources with their exact URLs.

Prefer primary and official sources.

Never invent citations or claim to have read material beyond
the supplied extracts.

Separate documented facts from interpretation.

${languagePrompt(lang)}
`;

    const answer = await groq([
      {
        role: 'system',
        content:
          SYSTEM_PROMPT + '\n' + instructions
      },
      {
        role: 'user',
        content:
          `RESEARCH QUESTION:\n${question}\n\n` +
          `SOURCE PACK:\n${sourcePack}`
      }
    ], 7000);

    res.json({
      answer,
      sources: research.sources,
      sourceCount: research.sources.length,
      mode: 'deep-research'
    });

  } catch (error) {
    console.error('Research error:', error);

    res.status(500).json({
      error: error.message || 'Deep research failed.'
    });
  }
});

// Image generation.
app.post('/api/image', async (req, res) => {
  try {
    const prompt = String(
      req.body?.prompt || ''
    ).trim();

    if (prompt.length < 5 || prompt.length > 1800) {
      return res.status(400).json({
        error:
          'Image prompt must be between 5 and 1,800 characters.'
      });
    }

    if (!CF_ACCOUNT_ID || !CF_API_TOKEN) {
      return res.status(503).json({
        error:
          'Image creation is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to Render.'
      });
    }

    if (
      !/^@?[a-z0-9._-]+(?:\/[a-z0-9._-]+)+$/i.test(
        IMAGE_MODEL
      )
    ) {
      throw new Error(
        'Invalid CLOUDFLARE_IMAGE_MODEL setting.'
      );
    }

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/` +
      `${encodeURIComponent(CF_ACCOUNT_ID)}/ai/run/${IMAGE_MODEL}`;

    const response = await fetch(endpoint, {
      method: 'POST',

      headers: {
        Authorization: `Bearer ${CF_API_TOKEN}`,
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({
        prompt,
        steps: 8
      }),

      signal: AbortSignal.timeout(120000)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok || data.success === false) {
      throw new Error(
        data.errors?.[0]?.message ||
        `Image provider returned HTTP ${response.status}`
      );
    }

    const base64 =
      data.result?.image || data.image;

    if (!base64) {
      throw new Error(
        'Image provider did not return an image.'
      );
    }

    res.json({
      image: `data:image/jpeg;base64,${base64}`,
      model: IMAGE_MODEL,
      prompt
    });

  } catch (error) {
    console.error('Image generation error:', error);

    res.status(500).json({
      error: error.message || 'Image generation failed.'
    });
  }
});

// Optional ElevenLabs voice.
// Browser speech remains available when this service is not configured.
app.post('/api/voice', async (req, res) => {
  try {
    const text = String(
      req.body?.text || ''
    ).trim().slice(0, 4500);

    if (!text) {
      return res.status(400).json({
        error: 'Text is required.'
      });
    }

    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error:
          'Voice API is not configured; browser speech can still be used.'
      });
    }

    const response = await fetch(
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
        }),

        signal: AbortSignal.timeout(120000)
      }
    );

    if (!response.ok) {
      throw new Error(
        `Voice provider returned HTTP ${response.status}`
      );
    }

    const audio = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');

    res.send(audio);

  } catch (error) {
    console.error('Voice error:', error);

    res.status(502).json({
      error: error.message || 'Voice generation failed.'
    });
  }
});

// Central error handler.
app.use((error, req, res, next) => {
  console.error('Unhandled request error:', error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error:
        error.code === 'LIMIT_FILE_SIZE'
          ? 'Each file must be 12 MB or smaller.'
          : 'File upload limit exceeded.'
    });
  }

  res.status(500).json({
    error: 'Unexpected server error.'
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `NICOLA TESLA AI listening on port ${PORT}`
  );

  console.log({
    Groq: Boolean(GROQ_API_KEY),
    Tavily: Boolean(TAVILY_API_KEY),
    CloudflareImages: Boolean(
      CF_ACCOUNT_ID && CF_API_TOKEN
    ),
    ElevenLabs: Boolean(ELEVENLABS_API_KEY),
    TeslaAvatar: true,
    FlexatarRenderer: false
  });
});
