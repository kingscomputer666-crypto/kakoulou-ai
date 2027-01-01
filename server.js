
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const multer = require("multer");

const app = express();

const PORT = process.env.PORT || 10000;
const PUBLIC_DIR = path.join(__dirname, "public");

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
const LIVEAVATAR_API_KEY = process.env.LIVEAVATAR_API_KEY;
const LIVEAVATAR_CONFIGURED_AVATAR_ID = process.env.LIVEAVATAR_AVATAR_ID;

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const ELEVENLABS_VOICE_ID = "htpnPWdm8xHtoN1CNqo7";

const SITE_URL = process.env.SITE_URL || "https://kakoulouai.com";

const INDEXNOW_KEY = "17d0cd8fa11d54b467797adf8af2b2f5";
const INDEXNOW_FILENAME = `${INDEXNOW_KEY}.txt`;

const LIVEAVATAR_API_URL = "https://api.liveavatar.com";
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

const SYSTEM_PROMPT = `
You are KAKOULOU AI, an advanced multilingual AI assistant.

Your job is to provide accurate, useful, detailed and well-structured answers.

You can help with:
- General questions and explanations.
- Technology and software.
- Programming and debugging.
- Research and historical information.
- Business and education.
- Document analysis.
- Comparisons and practical guidance.

Accuracy:
- Never invent facts, quotations, sources or documents.
- Clearly distinguish verified information from uncertainty.
- Use supplied internet research when available.
- Include relevant source links when provided.
- Never claim to have searched the internet if no search succeeded.

Programming:
- Provide complete working files when asked for complete code.
- Explain where each file belongs.
- Do not invent successful tests.
- Protect API keys and private credentials.

Answer in the language selected by the visitor.
`;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 4,
    fileSize: 12 * 1024 * 1024
  }
});

app.disable("x-powered-by");

app.use(cors({
  origin: true,
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

// --------------------------------------------------
// PUBLIC WEBSITE FILES
// Your index.html and app.js are inside /public.
// --------------------------------------------------

app.use(express.static(PUBLIC_DIR, {
  index: false,
  maxAge: "1h"
}));

app.use(
  "/assets",
  express.static(path.join(PUBLIC_DIR, "assets"), {
    maxAge: "7d"
  })
);

app.use(
  "/models",
  express.static(path.join(PUBLIC_DIR, "models"), {
    maxAge: "30d"
  })
);

// style.css is currently in the repository root.
app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

// Main website.
app.get("/", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

// Explicit routes for browser modules.
app.get("/app.js", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "app.js"));
});

app.get("/firebase-auth.js", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "firebase-auth.js"));
});

// --------------------------------------------------
// SEARCH ENGINE FILES
// --------------------------------------------------

app.get("/robots.txt", (req, res) => {
  res.type("text/plain").send(
    `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`
  );
});

app.get("/sitemap.xml", (req, res) => {
  res.type("application/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
</urlset>`
  );
});

app.get(`/${INDEXNOW_FILENAME}`, (req, res) => {
  res.type("text/plain").send(INDEXNOW_KEY);
});

// --------------------------------------------------
// HEALTH CHECK
// --------------------------------------------------

app.get("/api/health", (req, res) => {
  res.json({
    name: "Kakoulou AI",
    status: "online",
    engine: "Groq",
    model: MODEL,
    websiteFiles: "public",
    supportedLanguages: Object.keys(LANGUAGES),
    internetSearch: Boolean(TAVILY_API_KEY),
    voice: Boolean(ELEVENLABS_API_KEY),
    liveAvatar: Boolean(LIVEAVATAR_API_KEY),
    avatarMode: LIVEAVATAR_SANDBOX ? "sandbox" : "custom",
    sitemap: `${SITE_URL}/sitemap.xml`
  });
});

// --------------------------------------------------
// LIVEAVATAR
// --------------------------------------------------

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

  const raw = await response.text();

  let data = {};

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw_response: raw.slice(0, 3000) };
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
        error: "LIVEAVATAR_API_KEY is not configured."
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
    const sessionToken = tokenData.session_token;

    if (!sessionToken) {
      throw new Error("LiveAvatar did not return a session token.");
    }

    const startResponse = await liveAvatarRequest(
      "/v1/sessions/start",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${sessionToken}`
        }
      }
    );

    const sessionData = startResponse.data || startResponse;

    if (
      !sessionData.livekit_url ||
      !sessionData.livekit_client_token
    ) {
      throw new Error("LiveAvatar did not return LiveKit credentials.");
    }

    res.json({
      success: true,
      mode: "LITE",
      sandbox: LIVEAVATAR_SANDBOX,
      session_id: sessionData.session_id || tokenData.session_id || null,
      livekit_url: sessionData.livekit_url,
      livekit_client_token: sessionData.livekit_client_token,
      ws_url: sessionData.ws_url || null
    });

  } catch (error) {
    console.error("LiveAvatar session error:", error);

    res.status(502).json({
      error: error.message || "Could not start LiveAvatar session."
    });
  }
});

// --------------------------------------------------
// INTERNET SEARCH
// --------------------------------------------------

function safeHttpUrl(value) {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

async function searchInternet(query) {
  if (!TAVILY_API_KEY) {
    return {
      available: false,
      results: [],
      images: [],
      sources: []
    };
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TAVILY_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query,
      topic: "general",
      search_depth: "advanced",
      max_results: 8,
      include_answer: false,
      include_images: true
    }),
    signal: AbortSignal.timeout(30000)
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || "Tavily search failed."
    );
  }

  const results = (data.results || []).map(item => ({
    title: String(item.title || ""),
    url: safeHttpUrl(item.url),
    content: String(item.content || "").slice(0, 6000),
    score: item.score || null
  })).filter(item => item.url);

  const sources = results.map(item => ({
    title: item.title,
    url: item.url
  }));

  const images = (data.images || [])
    .map(item => {
      const url = safeHttpUrl(
        typeof item === "string"
          ? item
          : item.url || item.image_url
      );

      return url ? {
        url,
        description: String(item.description || item.title || "")
      } : null;
    })
    .filter(Boolean)
    .slice(0, 10);

  return {
    available: true,
    results,
    sources,
    images
  };
}

// --------------------------------------------------
// FILE TEXT EXTRACTION
// --------------------------------------------------

async function extractFileText(file) {
  const name = file.originalname.toLowerCase();
  const type = file.mimetype || "";

  if (
    type.startsWith("text/") ||
    /\.(txt|md|csv|json|js|html|css|xml)$/i.test(name)
  ) {
    return file.buffer.toString("utf8").slice(0, 30000);
  }

  if (name.endsWith(".pdf") || type === "application/pdf") {
    const pdfParse = require("pdf-parse");
    const result = await pdfParse(file.buffer);
    return String(result.text || "").slice(0, 30000);
  }

  if (
    name.endsWith(".docx") ||
    type.includes("wordprocessingml")
  ) {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({
      buffer: file.buffer
    });
    return String(result.value || "").slice(0, 30000);
  }

  return `[File ${file.originalname}: text extraction is not supported.]`;
}

// --------------------------------------------------
// AI CHAT
// --------------------------------------------------

app.post("/api/chat", upload.array("files", 4), async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(503).json({
        error: "GROQ_API_KEY is missing from Render."
      });
    }

    let incoming = req.body.messages || [];

    if (typeof incoming === "string") {
      try {
        incoming = JSON.parse(incoming);
      } catch {
        incoming = [];
      }
    }

    if (!Array.isArray(incoming)) {
      incoming = [];
    }

    if (!incoming.length && req.body.message) {
      incoming = [{
        role: "user",
        content: String(req.body.message)
      }];
    }

    incoming = incoming.slice(-20);

    const lastUser = [...incoming]
      .reverse()
      .find(item => item.role !== "assistant");

    if (!lastUser) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    const question = String(lastUser.content || "").slice(0, 12000);

    const requestedLanguage = String(req.body.language || "el");
    const language = LANGUAGES[requestedLanguage] || "Greek";

    let fileContext = "";

    for (const file of req.files || []) {
      try {
        const extracted = await extractFileText(file);
        fileContext +=
          `\n\nFILE: ${file.originalname}\n${extracted}`;
      } catch (error) {
        console.error("File extraction error:", error.message);
        fileContext += `\n\nCould not read file: ${file.originalname}`;
      }
    }

    let searchStatus = "not_requested";
    let searchData = {
      results: [],
      images: [],
      sources: []
    };

    const webSearchRequested =
      String(req.body.webSearch || "false") === "true";

    if (webSearchRequested && TAVILY_API_KEY) {
      try {
        searchData = await searchInternet(question);
        searchStatus = "completed";
      } catch (error) {
        console.error("Search error:", error);
        searchStatus = "failed";
      }
    } else if (webSearchRequested) {
      searchStatus = "not_configured";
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

Use these results carefully. Cite source URLs when relevant.
`
      : "No verified web search results were supplied.";

    const systemMessage = `
${SYSTEM_PROMPT}

LANGUAGE:
Answer entirely in ${language}.

UPLOADED FILES:
${fileContext || "No files were uploaded."}

${researchContext}
`;

    const messages = [
      {
        role: "system",
        content: systemMessage
      },
      ...incoming.map(item => ({
        role: item.role === "assistant" ? "assistant" : "user",
        content: String(item.content || "").slice(0, 12000)
      }))
    ];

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
          max_tokens: 3500,
          temperature: 0.55
        }),
        signal: AbortSignal.timeout(90000)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "AI service error."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "The AI returned an empty answer."
      });
    }

    res.json({
      reply,
      message: reply,
      answer: reply,
      searchStatus,
      language: requestedLanguage,
      images: searchData.images,
      sources: searchData.sources
    });

  } catch (error) {
    console.error("Chat endpoint error:", error);

    res.status(500).json({
      error: "The AI request failed. Check the Render application logs."
    });
  }
});

// --------------------------------------------------
// ELEVENLABS TEXT TO SPEECH
// --------------------------------------------------

app.post("/api/voice", async (req, res) => {
  try {
    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: "ELEVENLABS_API_KEY is not configured."
      });
    }

    const text = String(req.body.text || "").trim();

    if (!text) {
      return res.status(400).json({
        error: "Text is required."
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: "Maximum text length is 5000 characters."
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
        signal: AbortSignal.timeout(90000)
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("ElevenLabs error:", errorText);

      return res.status(502).json({
        error: "Voice generation failed."
      });
    }

    const audio = Buffer.from(await response.arrayBuffer());

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", audio.length);
    res.setHeader("Cache-Control", "no-store");

    res.send(audio);

  } catch (error) {
    console.error("Voice endpoint error:", error);

    res.status(500).json({
      error: "Voice service failed."
    });
  }
});

// --------------------------------------------------
// NOT FOUND AND ERROR HANDLING
// --------------------------------------------------

app.use((req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({
      error: "API endpoint not found."
    });
  }

  res.status(404).type("text").send("Page not found.");
});

app.use((error, req, res, next) => {
  console.error("Server error:", error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error: error.message
    });
  }

  res.status(500).json({
    error: "Unexpected server error."
  });
});

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

app.listen(PORT, "0.0.0.0", () => {
  console.log("-----------------------------------");
  console.log("KAKOULOU AI SERVER STARTED");
  console.log("Port:", PORT);
  console.log("Website folder:", PUBLIC_DIR);
  console.log("Groq:", GROQ_API_KEY ? "Configured" : "Missing");
  console.log("Tavily:", TAVILY_API_KEY ? "Configured" : "Missing");
  console.log("ElevenLabs:", ELEVENLABS_API_KEY ? "Configured" : "Missing");
  console.log("LiveAvatar:", LIVEAVATAR_API_KEY ? "Configured" : "Missing");
  console.log("Website:", SITE_URL);
  console.log("-----------------------------------");
});
