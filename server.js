
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;

// ==========================================
// CONFIGURATION
// ==========================================

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

const LIVEAVATAR_API_KEY = process.env.LIVEAVATAR_API_KEY;
const LIVEAVATAR_CONFIGURED_AVATAR_ID =
  process.env.LIVEAVATAR_AVATAR_ID;

const CLOUDFLARE_ACCOUNT_ID =
  process.env.CLOUDFLARE_ACCOUNT_ID;

const CLOUDFLARE_API_TOKEN =
  process.env.CLOUDFLARE_API_TOKEN;

const CLOUDFLARE_IMAGE_MODEL =
  process.env.CLOUDFLARE_IMAGE_MODEL ||
  "@cf/black-forest-labs/flux-1-schnell";

const MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const ELEVENLABS_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID ||
  "htpnPWdm8xHtoN1CNqo7";

const SITE_URL =
  process.env.SITE_URL || "https://kakoulouai.com";

const INDEXNOW_KEY =
  "17d0cd8fa11d54b467797adf8af2b2f5";

const INDEXNOW_FILENAME = `${INDEXNOW_KEY}.txt`;

const LIVEAVATAR_API_URL =
  "https://api.liveavatar.com";

const LIVEAVATAR_SANDBOX = true;

const LIVEAVATAR_SANDBOX_AVATAR_ID =
  "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a";

const LIVEAVATAR_AVATAR_ID = LIVEAVATAR_SANDBOX
  ? LIVEAVATAR_SANDBOX_AVATAR_ID
  : LIVEAVATAR_CONFIGURED_AVATAR_ID;

const LANGUAGES = {
  el: "Greek",
  en: "English",
  zh: "Chinese",
  ru: "Russian",
  uk: "Ukrainian",
  it: "Italian",
  es: "Spanish"
};

// ==========================================
// SECURITY AND MIDDLEWARE
// ==========================================

app.disable("x-powered-by");

app.use(helmet({
  crossOriginResourcePolicy: {
    policy: "cross-origin"
  },
  contentSecurityPolicy: false
}));

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(",").map(x => x.trim())
    : true
}));

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({
  extended: true,
  limit: "2mb"
}));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please wait a moment."
  }
});

app.use("/api", apiLimiter);

// ==========================================
// FILE UPLOAD CONFIGURATION
// ==========================================

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 4,
    fileSize: 12 * 1024 * 1024
  },
  fileFilter: (req, file, callback) => {
    const allowed = [
      "text/plain",
      "text/markdown",
      "text/csv",
      "application/json",
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ];

    const allowedExtensions =
      /\.(txt|md|csv|json|pdf|docx)$/i;

    if (
      allowed.includes(file.mimetype) ||
      allowedExtensions.test(file.originalname)
    ) {
      return callback(null, true);
    }

    callback(
      new Error("Unsupported file. Use TXT, MD, CSV, JSON, PDF or DOCX.")
    );
  }
});

// ==========================================
// STATIC ASSETS
// ==========================================

app.use(
  "/assets",
  express.static(
    path.join(__dirname, "public", "assets"),
    { maxAge: "7d" }
  )
);

app.use(
  "/models",
  express.static(
    path.join(__dirname, "public", "models"),
    { maxAge: "30d" }
  )
);

// ==========================================
// NICOLA TESLA AI SYSTEM
// ==========================================

const BASE_PROMPT = `
You are NICOLA TESLA AI, an advanced multilingual artificial intelligence
assistant.

Your purpose is to provide accurate, useful, detailed and intelligent help.

CORE RULES:
- Be honest and precise.
- Never invent facts, quotations, documents or sources.
- Clearly distinguish confirmed facts from assumptions.
- Explain uncertainty.
- Give practical, step-by-step instructions when appropriate.
- Use headings and structured explanations.
- Respect the language selected by the visitor.
- Support Greek, English, Chinese, Russian, Ukrainian, Italian and Spanish.
- Do not claim to have performed actions that you have not performed.
- Protect user privacy and confidential information.
`;

// ==========================================
// WEBSITE AND SEARCH ENGINE ROUTES
// ==========================================

app.get("/robots.txt", (req, res) => {
  res.type("text/plain");
  res.send(
    `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`
  );
});

app.get("/sitemap.xml", (req, res) => {
  res.type("application/xml");
  res.send(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url>
<loc>${SITE_URL}/</loc>
</url>
</urlset>`
  );
});

app.get(`/${INDEXNOW_FILENAME}`, (req, res) => {
  res.type("text/plain");
  res.send(INDEXNOW_KEY);
});

app.get(
  "/2bf95625-2354-47c7-96b2-e009fb3e43a1.png",
  (req, res) => {
    res.sendFile(
      path.join(
        __dirname,
        "2bf95625-2354-47c7-96b2-e009fb3e43a1.png"
      )
    );
  }
);

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    name: "NICOLA TESLA AI",
    status: "online",
    engine: "Groq",
    model: MODEL,
    languages: Object.keys(LANGUAGES),
    modes: [
      "chat",
      "research",
      "coding",
      "image"
    ],
    internetResearch: Boolean(TAVILY_API_KEY),
    imageGeneration: Boolean(
      CLOUDFLARE_ACCOUNT_ID &&
      CLOUDFLARE_API_TOKEN
    ),
    voice: Boolean(ELEVENLABS_API_KEY),
    fileUpload: true,
    liveAvatar: Boolean(LIVEAVATAR_API_KEY),
    localAvatarAssets: true,
    sitemap: `${SITE_URL}/sitemap.xml`
  });
});

// ==========================================
// LIVEAVATAR INTEGRATION
// ==========================================

async function liveAvatarRequest(endpoint, options = {}) {
  const response = await fetch(
    `${LIVEAVATAR_API_URL}${endpoint}`,
    {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    }
  );

  const responseText = await response.text();

  let data = {};

  try {
    data = responseText
      ? JSON.parse(responseText)
      : {};
  } catch {
    data = {
      raw_response: responseText.slice(0, 2000)
    };
  }

  if (!response.ok) {
    console.error("LiveAvatar error:", data);

    throw new Error(
      data.message ||
      data.error ||
      `LiveAvatar HTTP ${response.status}`
    );
  }

  return data;
}

app.post("/api/liveavatar/session", async (req, res) => {
  try {
    if (!LIVEAVATAR_API_KEY) {
      return res.status(503).json({
        error: "LiveAvatar API key is not configured."
      });
    }

    if (!LIVEAVATAR_AVATAR_ID) {
      return res.status(503).json({
        error: "LiveAvatar avatar ID is missing."
      });
    }

    const tokenResponse = await liveAvatarRequest(
      "/v1/sessions/token",
      {
        method: "POST",
        headers: {
          "X-API-KEY": LIVEAVATAR_API_KEY
        },
        body: JSON.stringify({
          mode: "LITE",
          is_sandbox: LIVEAVATAR_SANDBOX,
          avatar_id: LIVEAVATAR_AVATAR_ID
        })
      }
    );

    const tokenData = tokenResponse.data || tokenResponse;

    if (!tokenData.session_token) {
      throw new Error("LiveAvatar did not return a session token.");
    }

    const startResponse = await liveAvatarRequest(
      "/v1/sessions/start",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenData.session_token}`
        }
      }
    );

    const sessionData = startResponse.data || startResponse;

    if (
      !sessionData.livekit_url ||
      !sessionData.livekit_client_token
    ) {
      throw new Error("LiveAvatar did not return room credentials.");
    }

    res.json({
      success: true,
      mode: "LITE",
      sandbox: LIVEAVATAR_SANDBOX,
      session_id: sessionData.session_id || null,
      livekit_url: sessionData.livekit_url,
      livekit_client_token: sessionData.livekit_client_token,
      ws_url: sessionData.ws_url || null
    });

  } catch (error) {
    console.error("LiveAvatar:", error.message);

    res.status(502).json({
      error: error.message
    });
  }
});

// ==========================================
// TAVILY INTERNET RESEARCH
// ==========================================

async function searchInternet(query, depth = "advanced") {
  if (!TAVILY_API_KEY) {
    return {
      available: false,
      results: [],
      sources: [],
      images: []
    };
  }

  const response = await fetch(
    "https://api.tavily.com/search",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${TAVILY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query,
        topic: "general",
        search_depth: depth,
        max_results: 10,
        include_answer: true,
        include_raw_content: false,
        include_images: true
      }),
      signal: AbortSignal.timeout(30000)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.message ||
      "Internet research failed."
    );
  }

  const results = (data.results || []).map(item => ({
    title: String(item.title || ""),
    url: String(item.url || ""),
    content: String(item.content || "").slice(0, 6000),
    score: item.score || null
  }));

  const sources = results
    .filter(item => {
      try {
        return new URL(item.url).protocol === "https:";
      } catch {
        return false;
      }
    })
    .map(item => ({
      title: item.title,
      url: item.url
    }));

  const images = (data.images || [])
    .map(item => {
      const url = typeof item === "string"
        ? item
        : item.url || item.image_url;

      try {
        const parsed = new URL(url);

        if (!["https:", "http:"].includes(parsed.protocol)) {
          return null;
        }

        return {
          url: parsed.href,
          description: String(
            item.description || ""
          ).slice(0, 250)
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .slice(0, 10);

  return {
    available: true,
    answer: data.answer || "",
    results,
    sources,
    images
  };
}

// ==========================================
// FILE TEXT EXTRACTION
// ==========================================

async function extractFileText(file) {
  const name = file.originalname.toLowerCase();

  if (name.endsWith(".pdf")) {
    const pdfParse = require("pdf-parse");
    const result = await pdfParse(file.buffer);

    return result.text || "";
  }

  if (name.endsWith(".docx")) {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({
      buffer: file.buffer
    });

    return result.value || "";
  }

  return file.buffer.toString("utf8");
}

async function extractUploads(files) {
  const output = [];

  for (const file of files || []) {
    try {
      const content = await extractFileText(file);

      output.push({
        filename: file.originalname,
        content: content.slice(0, 30000)
      });

    } catch (error) {
      console.error(
        "File extraction error:",
        file.originalname,
        error.message
      );

      output.push({
        filename: file.originalname,
        content: "[This file could not be read.]"
      });
    }
  }

  return output;
}

// ==========================================
// GROQ AI ENGINE
// ==========================================

async function callGroq(messages, options = {}) {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is missing from Render.");
  }

  const response = await fetch(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: options.maxTokens || 5000,
        temperature: options.temperature ?? 0.4
      }),
      signal: AbortSignal.timeout(120000)
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.error("Groq API error:", data);

    throw new Error(
      data.error?.message ||
      "The AI engine could not complete the request."
    );
  }

  const answer = data.choices?.[0]?.message?.content;

  if (!answer) {
    throw new Error("The AI returned an empty answer.");
  }

  return answer;
}

// ==========================================
// FOUR AI MODES
// ==========================================

const MODE_PROMPTS = {
  chat: `
MODE: ADVANCED AI CHAT

Answer questions clearly and intelligently.
Explain complex subjects in an accessible way.
Give practical instructions and examples.
`,

  research: `
MODE: DEEP RESEARCH

Conduct a detailed evidence-based investigation using the supplied
internet search material.

Requirements:
1. Identify the main findings.
2. Compare information from different sources.
3. Distinguish primary and secondary sources when possible.
4. Identify disagreements and uncertainty.
5. Never claim that a search snippet proves more than it does.
6. Include source links.
7. Do not invent references or quotations.
8. Explain what remains unknown.
9. Organize the answer into detailed sections.
`,

  coding: `
MODE: ADVANCED SOFTWARE DEVELOPMENT

Act as a senior software engineer and technical architect.

Requirements:
1. Understand the requested application and its architecture.
2. Provide complete working files when code is requested.
3. Keep frontend and backend interfaces compatible.
4. Explain required environment variables.
5. Identify security and privacy issues.
6. Avoid exposing API keys in frontend code.
7. Explain how to test the implementation.
8. Never claim untested code has passed tests.
`,

  image: `
MODE: IMAGE PROMPT DESIGN

The user is asking for an image.
Create a detailed image-generation prompt describing the subject,
composition, environment, lighting, camera perspective, style and
important visual details.

Do not claim an image has been generated by this text endpoint.
`
};

// ==========================================
// CHAT / RESEARCH / CODING API
// ==========================================

app.post(
  "/api/chat",
  upload.array("files", 4),
  async (req, res) => {
    try {
      if (!GROQ_API_KEY) {
        return res.status(503).json({
          error: "AI service is not configured."
        });
      }

      let incoming = req.body.messages;

      if (typeof incoming === "string") {
        try {
          incoming = JSON.parse(incoming);
        } catch {
          incoming = [];
        }
      }

      if (!Array.isArray(incoming)) {
        incoming = req.body.message
          ? [{
              role: "user",
              content: String(req.body.message)
            }]
          : [];
      }

      incoming = incoming
        .slice(-20)
        .map(message => ({
          role: message.role === "assistant"
            ? "assistant"
            : "user",
          content: String(message.content || "").slice(0, 30000)
        }));

      if (!incoming.length) {
        return res.status(400).json({
          error: "Please enter a message."
        });
      }

      const languageCode =
        String(req.body.language || "el");

      const language =
        LANGUAGES[languageCode] || "Greek";

      const modeInput =
        String(req.body.mode || "chat").toLowerCase();

      const mode = MODE_PROMPTS[modeInput]
        ? modeInput
        : "chat";

      const lastUserMessage = [...incoming]
        .reverse()
        .find(message => message.role === "user");

      const question = lastUserMessage?.content || "";

      const files = await extractUploads(req.files || []);

      const fileContext = files.length
        ? `
USER UPLOADED FILES:

${files.map(file => `
FILE: ${file.filename}
CONTENT:
${file.content}
`).join("\n")}
`
        : "";

      let searchData = {
        available: false,
        results: [],
        sources: [],
        images: []
      };

      const wantsSearch =
        mode === "research" ||
        String(req.body.webSearch) === "true";

      if (wantsSearch && question && TAVILY_API_KEY) {
        try {
          searchData = await searchInternet(question);
        } catch (error) {
          console.error("Tavily error:", error.message);
        }
      }

      const researchContext = searchData.results.length
        ? `
INTERNET SEARCH RESULTS:

${searchData.results.map((item, index) => `
SOURCE ${index + 1}
Title: ${item.title}
URL: ${item.url}
Content: ${item.content}
`).join("\n")}

Search summary:
${searchData.answer || "No search summary available."}

Use these results responsibly. Link claims to relevant sources.
`
        : wantsSearch
          ? `
Internet search was requested but no search results were returned.
Do not claim that internet research was completed.
`
          : "";

      const systemMessage = `
${BASE_PROMPT}

${MODE_PROMPTS[mode]}

LANGUAGE:
The selected language is ${language}.
Write the answer in ${language}.

${fileContext}

${researchContext}
`;

      const reply = await callGroq([
        {
          role: "system",
          content: systemMessage
        },
        ...incoming
      ]);

      return res.json({
        success: true,
        reply,
        message: reply,
        answer: reply,
        mode,
        language: languageCode,
        searchStatus: searchData.available
          ? "completed"
          : wantsSearch
            ? "unavailable"
            : "not_requested",
        sources: searchData.sources,
        images: searchData.images,
        uploadedFiles: files.map(file => file.filename)
      });

    } catch (error) {
      console.error("Chat API error:", error);

      return res.status(500).json({
        error: error.message ||
          "The AI could not complete your request."
      });
    }
  }
);

// ==========================================
// IMAGE GENERATION - CLOUDFLARE WORKERS AI
// ==========================================

app.post("/api/generate-image", async (req, res) => {
  try {
    if (
      !CLOUDFLARE_ACCOUNT_ID ||
      !CLOUDFLARE_API_TOKEN
    ) {
      return res.status(503).json({
        error:
          "Image generation is not configured. Add your Cloudflare account ID and API token to Render."
      });
    }

    const prompt = String(req.body.prompt || "").trim();

    if (!prompt) {
      return res.status(400).json({
        error: "Please describe the image you want."
      });
    }

    if (prompt.length > 3000) {
      return res.status(400).json({
        error: "Image prompt is too long. Maximum 3000 characters."
      });
    }

    const endpoint =
      `https://api.cloudflare.com/client/v4/accounts/` +
      `${CLOUDFLARE_ACCOUNT_ID}/ai/run/` +
      `${encodeURIComponent(CLOUDFLARE_IMAGE_MODEL)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        prompt
      }),
      signal: AbortSignal.timeout(120000)
    });

    const contentType =
      response.headers.get("content-type") || "";

    if (!response.ok) {
      const errorText = await response.text();

      console.error(
        "Cloudflare image error:",
        response.status,
        errorText.slice(0, 2000)
      );

      return res.status(502).json({
        error: "Cloudflare could not generate the image.",
        providerStatus: response.status
      });
    }

    let imageBuffer;
    let imageMime = "image/png";

    if (contentType.includes("application/json")) {
      const data = await response.json();

      const imageData =
        data.result?.image ||
        data.result?.output ||
        data.image;

      if (!imageData) {
        return res.status(502).json({
          error: "The image provider returned no image data."
        });
      }

      imageBuffer = Buffer.from(imageData, "base64");

    } else {
      imageBuffer = Buffer.from(
        await response.arrayBuffer()
      );

      if (contentType.startsWith("image/")) {
        imageMime = contentType;
      }
    }

    if (!imageBuffer || !imageBuffer.length) {
      return res.status(502).json({
        error: "The generated image was empty."
      });
    }

    res.setHeader("Content-Type", imageMime);
    res.setHeader("Cache-Control", "no-store");

    return res.send(imageBuffer);

  } catch (error) {
    console.error("Image generation error:", error);

    return res.status(500).json({
      error: error.message ||
        "Image generation failed."
    });
  }
});

// ==========================================
// ELEVENLABS VOICE
// ==========================================

app.post("/api/voice", async (req, res) => {
  try {
    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: "ElevenLabs is not configured."
      });
    }

    const text = String(req.body.text || "").trim();

    if (!text) {
      return res.status(400).json({
        error: "Please provide text for voice generation."
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: "Maximum voice text length is 5000 characters."
      });
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg"
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.8,
            style: 0.25,
            use_speaker_boost: true
          }
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error("ElevenLabs error:", errorText);

      return res.status(502).json({
        error: "ElevenLabs could not generate the voice."
      });
    }

    const audio = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");

    return res.send(audio);

  } catch (error) {
    console.error("Voice error:", error);

    return res.status(500).json({
      error: "Voice generation failed."
    });
  }
});

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((error, req, res, next) => {
  console.error("Server error:", error.message);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: error.code === "LIMIT_FILE_SIZE"
        ? "Each file must be 12MB or smaller."
        : error.message
    });
  }

  if (error) {
    return res.status(400).json({
      error: error.message || "Request failed."
    });
  }

  next();
});

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("NICOLA TESLA AI");
  console.log("--------------------------------");
  console.log("Server port:", PORT);
  console.log("Groq:", GROQ_API_KEY ? "Configured" : "Missing");
  console.log("Tavily:", TAVILY_API_KEY ? "Configured" : "Missing");
  console.log("ElevenLabs:", ELEVENLABS_API_KEY ? "Configured" : "Missing");
  console.log(
    "Cloudflare images:",
    CLOUDFLARE_API_TOKEN ? "Configured" : "Missing"
  );
  console.log(
    "LiveAvatar:",
    LIVEAVATAR_API_KEY ? "Configured" : "Missing"
  );
  console.log("Website:", SITE_URL);
  console.log("--------------------------------");
});
