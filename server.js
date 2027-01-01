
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

// ==========================================
// NICOLA TESLA AI - SERVER CONFIGURATION
// ==========================================

const PORT = Number(process.env.PORT) || 10000;

const SITE_URL = (
  process.env.SITE_URL || 'https://kakoulouai.com'
).replace(/\/+$/, '');

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL =
  process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const TAVILY_API_KEY = process.env.TAVILY_API_KEY;

const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const ELEVENLABS_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID || 'htpnPWdm8xHtoN1CNqo7';

const CLOUDFLARE_ACCOUNT_ID =
  process.env.CLOUDFLARE_ACCOUNT_ID;

const CLOUDFLARE_API_TOKEN =
  process.env.CLOUDFLARE_API_TOKEN;

const CLOUDFLARE_IMAGE_MODEL =
  process.env.CLOUDFLARE_IMAGE_MODEL ||
  '@cf/black-forest-labs/flux-1-schnell';

const LIVEAVATAR_API_KEY = process.env.LIVEAVATAR_API_KEY;

const LIVEAVATAR_CONFIGURED_AVATAR_ID =
  process.env.LIVEAVATAR_AVATAR_ID;

const LIVEAVATAR_API_URL = 'https://api.liveavatar.com';

const LIVEAVATAR_SANDBOX = true;

const LIVEAVATAR_SANDBOX_AVATAR_ID =
  'dd73ea75-1218-4ef3-92ce-606d5f7fbc0a';

const LIVEAVATAR_AVATAR_ID = LIVEAVATAR_SANDBOX
  ? LIVEAVATAR_SANDBOX_AVATAR_ID
  : LIVEAVATAR_CONFIGURED_AVATAR_ID;

const INDEXNOW_KEY =
  '17d0cd8fa11d54b467797adf8af2b2f5';

const INDEXNOW_FILENAME = `${INDEXNOW_KEY}.txt`;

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
You are NICOLA TESLA AI, an advanced multilingual AI assistant.

Your job is to provide accurate, useful, detailed and clearly
structured answers.

GENERAL RULES:
- Be helpful, precise and honest.
- Never invent facts, sources, quotations or capabilities.
- Explain uncertainty when evidence is incomplete.
- Distinguish facts from assumptions and opinions.
- Do not claim to have searched the internet unless search
  results were actually provided.
- Protect user privacy and confidential information.

RESEARCH:
- Prefer official and primary sources.
- Compare independent sources where possible.
- Identify disagreements and missing evidence.
- Cite only sources actually supplied to you.
- Never fabricate citations.

CODING:
- Provide complete and runnable code when requested.
- Explain filenames and installation steps.
- Include error handling and security considerations.
- Do not claim code was tested unless it was actually tested.

LANGUAGES:
- Follow the language selected by the visitor.
- Support Greek, English, Chinese, Russian, Ukrainian,
  Italian and Spanish.

Be thorough without unnecessary repetition.
`;


// ==========================================
// EXPRESS AND SECURITY
// ==========================================

app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false
}));

app.use(cors());

app.use(express.json({
  limit: '3mb'
}));

app.use(express.urlencoded({
  extended: true,
  limit: '3mb'
}));

app.use(
  '/assets',
  express.static(
    path.join(__dirname, 'public', 'assets'),
    { maxAge: '7d' }
  )
);

app.use(
  '/models',
  express.static(
    path.join(__dirname, 'public', 'models'),
    { maxAge: '30d' }
  )
);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    error: 'Too many requests. Please wait one minute.'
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


// ==========================================
// HELPER FUNCTIONS
// ==========================================

function safeUrl(value) {
  try {
    const url = new URL(value);

    if (!['https:', 'http:'].includes(url.protocol)) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function getLanguagePrompt(code) {
  const language = LANGUAGES[code] || 'English';

  return `
The visitor selected ${language}.
Write your answer in ${language}, unless they
explicitly request another language.
`;
}

function getLatestUserQuestion(messages) {
  return [...messages]
    .reverse()
    .find(message => message.role === 'user')
    ?.content?.toString() || '';
}

function parseMessages(value) {
  if (Array.isArray(value)) return value;

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}


// ==========================================
// GROQ AI ENGINE
// ==========================================

async function askGroq(messages, maxTokens = 5000) {
  if (!GROQ_API_KEY) {
    throw new Error(
      'GROQ_API_KEY is missing from Render Environment.'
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
      signal: AbortSignal.timeout(90000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
      `Groq returned HTTP ${response.status}`
    );
  }

  const answer = data.choices?.[0]?.message?.content;

  if (!answer) {
    throw new Error('Groq returned an empty answer.');
  }

  return answer;
}


// ==========================================
// TAVILY INTERNET SEARCH
// ==========================================

async function tavilySearch(query, deep = false) {
  if (!TAVILY_API_KEY) {
    throw new Error(
      'TAVILY_API_KEY is not configured in Render.'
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
      signal: AbortSignal.timeout(60000)
    }
  );

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.message ||
      `Tavily returned HTTP ${response.status}`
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
          : String(item.description || item.alt || '')
    }))
    .filter(item => item.url)
    .slice(0, 8);

  return {
    results,
    sources,
    images
  };
}


// ==========================================
// DOCUMENT EXTRACTION
// ==========================================

async function extractFiles(files) {
  const extracted = [];

  for (const file of (files || []).slice(0, 4)) {
    const name = String(
      file.originalname || 'uploaded-file'
    ).slice(0, 160);

    let content = '';

    try {
      const lowerName = name.toLowerCase();

      if (
        file.mimetype === 'application/pdf' ||
        lowerName.endsWith('.pdf')
      ) {
        const result = await pdfParse(file.buffer);
        content = result.text || '';
      }

      else if (
        file.mimetype.includes('wordprocessingml') ||
        lowerName.endsWith('.docx')
      ) {
        const result = await mammoth.extractRawText({
          buffer: file.buffer
        });

        content = result.value || '';
      }

      else if (
        file.mimetype.startsWith('text/') ||
        /\.(txt|md|csv|json|js|ts|html|css|py|java|xml|log)$/i.test(name)
      ) {
        content = file.buffer.toString('utf8');
      }

      else {
        content =
          `[Unsupported file format: ${name}]`;
      }

    } catch (error) {
      console.error('File extraction error:', error.message);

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


// ==========================================
// WEBSITE ROUTES
// ==========================================

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/app.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'app.js'));
});

app.get('/firebase-auth.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'firebase-auth.js'));
});

app.get('/style.css', (req, res) => {
  res.sendFile(path.join(__dirname, 'style.css'));
});

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(
    `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml`
  );
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
</urlset>`
  );
});

app.get(`/${INDEXNOW_FILENAME}`, (req, res) => {
  res.type('text/plain').send(INDEXNOW_KEY);
});


// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {
  res.status(200).json({
    name: 'NICOLA TESLA AI',
    status: 'online',
    engine: 'Groq',
    model: GROQ_MODEL,

    modes: [
      'chat',
      'research',
      'coding',
      'image'
    ],

    supportedLanguages: Object.keys(LANGUAGES),

    internetSearch: Boolean(TAVILY_API_KEY),

    imageGeneration: Boolean(
      CLOUDFLARE_ACCOUNT_ID &&
      CLOUDFLARE_API_TOKEN
    ),

    voice: Boolean(ELEVENLABS_API_KEY),

    liveAvatar: Boolean(LIVEAVATAR_API_KEY),

    uploads: true,

    sitemap: `${SITE_URL}/sitemap.xml`
  });
});


// ==========================================
// LIVEAVATAR SESSION
// ==========================================

async function liveAvatarRequest(endpoint, options = {}) {
  const response = await fetch(
    `${LIVEAVATAR_API_URL}${endpoint}`,
    {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      signal: AbortSignal.timeout(60000)
    }
  );

  const text = await response.text();

  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = {
        raw_response: text.slice(0, 3000)
      };
    }
  }

  if (!response.ok) {
    console.error('LiveAvatar error:', data);

    throw new Error(
      data.message ||
      data.error ||
      `LiveAvatar returned HTTP ${response.status}`
    );
  }

  return data;
}

app.post('/api/liveavatar/session', async (req, res) => {
  try {
    if (!LIVEAVATAR_API_KEY) {
      return res.status(503).json({
        error: 'LIVEAVATAR_API_KEY is not configured.'
      });
    }

    if (!LIVEAVATAR_AVATAR_ID) {
      return res.status(503).json({
        error: 'LiveAvatar avatar ID is missing.'
      });
    }

    const tokenResponse = await liveAvatarRequest(
      '/v1/sessions/token',
      {
        method: 'POST',
        headers: {
          'X-API-KEY': LIVEAVATAR_API_KEY
        },
        body: JSON.stringify({
          mode: 'LITE',
          is_sandbox: LIVEAVATAR_SANDBOX,
          avatar_id: LIVEAVATAR_AVATAR_ID
        })
      }
    );

    const tokenData =
      tokenResponse.data || tokenResponse;

    const sessionToken = tokenData.session_token;

    if (!sessionToken) {
      throw new Error(
        'LiveAvatar did not return a session token.'
      );
    }

    const startResponse = await liveAvatarRequest(
      '/v1/sessions/start',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionToken}`
        }
      }
    );

    const sessionData =
      startResponse.data || startResponse;

    if (
      !sessionData.livekit_url ||
      !sessionData.livekit_client_token
    ) {
      throw new Error(
        'LiveAvatar did not return LiveKit credentials.'
      );
    }

    return res.json({
      success: true,
      mode: 'LITE',
      sandbox: LIVEAVATAR_SANDBOX,
      session_id:
        sessionData.session_id ||
        tokenData.session_id ||
        null,
      livekit_url: sessionData.livekit_url,
      livekit_client_token:
        sessionData.livekit_client_token,
      ws_url: sessionData.ws_url || null
    });

  } catch (error) {
    console.error('LiveAvatar session:', error);

    return res.status(502).json({
      error: error.message ||
        'Could not start LiveAvatar session.'
    });
  }
});


// ==========================================
// CHAT API
// Supports JSON and multipart file uploads
// ==========================================

app.post(
  '/api/chat',
  upload.array('files', 4),
  async (req, res) => {
    try {
      const body = req.body || {};

      let messages = parseMessages(body.messages);

      if (!messages.length && body.message) {
        messages = [{
          role: 'user',
          content: String(body.message)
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

      const language = String(
        body.language || 'en'
      );

      const mode = String(
        body.mode || 'chat'
      );

      const question =
        getLatestUserQuestion(messages);

      const files = await extractFiles(
        req.files || []
      );

      const wantSearch =
        body.webSearch === true ||
        body.webSearch === 'true' ||
        mode === 'research';

      let search = {
        results: [],
        sources: [],
        images: []
      };

      if (wantSearch && question) {
        search = await tavilySearch(
          question,
          mode === 'research'
        );
      }

      const fileContext = files.length
        ? `
UPLOADED FILES:
${files.map(file =>
  `FILE: ${file.name}\n${file.text}`
).join('\n\n')}
`
        : '';

      const searchContext = search.results.length
        ? `
WEB RESEARCH RESULTS:
${search.results.map((item, index) =>
  `[${index + 1}] ${item.title}
URL: ${item.url}
${item.content}`
).join('\n\n')}

Use the supplied sources accurately.
Cite material claims using the exact source URLs.
Do not invent evidence.
`
        : '';

      let modeInstruction = '';

      if (mode === 'research') {
        modeInstruction = `
You are in DEEP RESEARCH mode.
Provide a detailed evidence-led report.
Compare sources, identify disagreements,
explain limitations and cite supplied URLs.
`;
      }

      if (mode === 'coding') {
        modeInstruction = `
You are in ADVANCED CODING mode.
Give complete code files when requested.
Explain installation, configuration and testing.
Do not omit important code sections.
`;
      }

      const reply = await askGroq([
        {
          role: 'system',
          content:
            SYSTEM_PROMPT +
            getLanguagePrompt(language) +
            modeInstruction +
            fileContext +
            searchContext
        },
        ...messages
      ]);

      return res.json({
        reply,
        answer: reply,
        message: reply,
        searchStatus: wantSearch
          ? 'completed'
          : 'not_requested',
        language,
        mode,
        sources: search.sources,
        images: search.images,
        files: files.map(file => file.name)
      });

    } catch (error) {
      console.error('Chat API error:', error);

      return res.status(500).json({
        error: error.message ||
          'The AI chat request failed.'
      });
    }
  }
);


// ==========================================
// DEEP RESEARCH API
// ==========================================

app.post('/api/research', async (req, res) => {
  try {
    const question = String(
      req.body?.question || ''
    ).trim().slice(0, 2000);

    const language = String(
      req.body?.language || 'en'
    );

    if (question.length < 4) {
      return res.status(400).json({
        error: 'Please enter a research question.'
      });
    }

    const research = await tavilySearch(
      question,
      true
    );

    if (!research.results.length) {
      return res.status(502).json({
        error: 'No usable research sources were returned.'
      });
    }

    const sourcePack = research.results
      .map((source, index) =>
        `SOURCE [${index + 1}]
Title: ${source.title}
URL: ${source.url}
Material:
${source.content}`
      )
      .join('\n\n----------------\n\n');

    const instructions = `
Perform a detailed research report.

Include:
1. Executive summary.
2. Scope and research method.
3. Main findings.
4. Chronology where relevant.
5. Comparison of sources.
6. Conflicts and uncertainty.
7. Conclusions.
8. Further research.

Cite factual claims with [1], [2], etc.
Use only the supplied source pack.
Do not invent facts or citations.
${getLanguagePrompt(language)}
`;

    const answer = await askGroq([
      {
        role: 'system',
        content: SYSTEM_PROMPT + '\n' + instructions
      },
      {
        role: 'user',
        content:
          `RESEARCH QUESTION:\n${question}\n\n` +
          `SOURCE PACK:\n${sourcePack}`
      }
    ], 7000);

    return res.json({
      answer,
      sources: research.sources,
      sourceCount: research.sources.length,
      mode: 'deep-research'
    });

  } catch (error) {
    console.error('Research API error:', error);

    return res.status(500).json({
      error: error.message ||
        'Deep research failed.'
    });
  }
});


// ==========================================
// CLOUDFLARE IMAGE GENERATION
// ==========================================

async function createCloudflareImage(prompt) {
  if (
    !CLOUDFLARE_ACCOUNT_ID ||
    !CLOUDFLARE_API_TOKEN
  ) {
    throw new Error(
      'Cloudflare image generation is not configured. ' +
      'Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Render.'
    );
  }

  const endpoint =
    'https://api.cloudflare.com/client/v4/accounts/' +
    encodeURIComponent(CLOUDFLARE_ACCOUNT_ID) +
    '/ai/run/' +
    CLOUDFLARE_IMAGE_MODEL;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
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
      `Cloudflare returned HTTP ${response.status}`
    );
  }

  const imageBase64 =
    data.result?.image ||
    data.image;

  if (!imageBase64) {
    throw new Error(
      'Cloudflare did not return an image.'
    );
  }

  return Buffer.from(imageBase64, 'base64');
}


// Browser app.js calls this route and expects an image blob.
app.post('/api/generate-image', async (req, res) => {
  try {
    const prompt = String(
      req.body?.prompt || ''
    ).trim();

    if (prompt.length < 5 || prompt.length > 1800) {
      return res.status(400).json({
        error: 'Image prompt must contain 5–1,800 characters.'
      });
    }

    const image = await createCloudflareImage(prompt);

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Content-Length', image.length);
    res.setHeader('Cache-Control', 'no-store');

    return res.send(image);

  } catch (error) {
    console.error('Image generation error:', error);

    return res.status(502).json({
      error: error.message ||
        'Image generation failed.'
    });
  }
});


// Also support the alternative /api/image endpoint.
app.post('/api/image', async (req, res) => {
  try {
    const prompt = String(
      req.body?.prompt || ''
    ).trim();

    if (prompt.length < 5 || prompt.length > 1800) {
      return res.status(400).json({
        error: 'Image prompt must contain 5–1,800 characters.'
      });
    }

    const image = await createCloudflareImage(prompt);

    return res.json({
      image: `data:image/png;base64,${image.toString('base64')}`,
      model: CLOUDFLARE_IMAGE_MODEL,
      prompt
    });

  } catch (error) {
    console.error('Image generation error:', error);

    return res.status(502).json({
      error: error.message ||
        'Image generation failed.'
    });
  }
});


// ==========================================
// ELEVENLABS VOICE
// ==========================================

app.post('/api/voice', async (req, res) => {
  try {
    const text = String(
      req.body?.text || ''
    ).trim().slice(0, 4500);

    if (!text) {
      return res.status(400).json({
        error: 'Please provide text for voice generation.'
      });
    }

    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: 'ElevenLabs is not configured.'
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
        signal: AbortSignal.timeout(90000)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error('ElevenLabs error:', errorText);

      return res.status(502).json({
        error: 'ElevenLabs could not generate the voice.'
      });
    }

    const audio = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', audio.length);
    res.setHeader('Cache-Control', 'no-store');

    return res.send(audio);

  } catch (error) {
    console.error('Voice API error:', error);

    return res.status(502).json({
      error: error.message ||
        'Voice generation failed.'
    });
  }
});


// ==========================================
// UPLOAD AND SERVER ERROR HANDLING
// ==========================================

app.use((error, req, res, next) => {
  console.error('Server request error:', error);

  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Each uploaded file must be 12 MB or smaller.'
      });
    }

    return res.status(400).json({
      error: 'The upload limit was exceeded.'
    });
  }

  return res.status(500).json({
    error: 'Unexpected server error.'
  });
});


// ==========================================
// START SERVER - REQUIRED BY RENDER
// ==========================================

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log('======================================');
  console.log('NICOLA TESLA AI SERVER STARTED');
  console.log('======================================');

  console.log('Port:', PORT);
  console.log('Website:', SITE_URL);
  console.log('Groq:', Boolean(GROQ_API_KEY));
  console.log('Tavily:', Boolean(TAVILY_API_KEY));
  console.log(
    'Cloudflare image generation:',
    Boolean(
      CLOUDFLARE_ACCOUNT_ID &&
      CLOUDFLARE_API_TOKEN
    )
  );
  console.log('ElevenLabs:', Boolean(ELEVENLABS_API_KEY));
  console.log('LiveAvatar:', Boolean(LIVEAVATAR_API_KEY));

  console.log('======================================');
});

server.on('error', error => {
  console.error('SERVER STARTUP ERROR:', error);
  process.exit(1);
});

process.on('unhandledRejection', error => {
  console.error('UNHANDLED PROMISE REJECTION:', error);
});

process.on('uncaughtException', error => {
  console.error('UNCAUGHT EXCEPTION:', error);
  process.exit(1);
});
