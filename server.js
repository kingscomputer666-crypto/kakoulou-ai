
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const app = express();

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// ==================================================
// NICOLA TESLA AI CONFIGURATION
// ==================================================

const PORT = process.env.PORT || 10000;

const SITE_URL = (
  process.env.SITE_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  "http://localhost:10000"
).replace(/\/+$/, "");

const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const TAVILY_API_KEY = process.env.TAVILY_API_KEY || "";
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY || "";

const LIVEAVATAR_API_KEY = process.env.LIVEAVATAR_API_KEY || "";

const MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const VISION_MODEL =
  process.env.GROQ_VISION_MODEL ||
  "meta-llama/llama-4-scout-17b-16e-instruct";

const ELEVENLABS_VOICE_ID =
  process.env.ELEVENLABS_VOICE_ID || "htpnPWdm8xHtoN1CNqo7";

const LIVEAVATAR_API_URL =
  process.env.LIVEAVATAR_API_URL || "https://api.liveavatar.com";

const LIVEAVATAR_SANDBOX =
  String(process.env.LIVEAVATAR_SANDBOX || "true").toLowerCase() === "true";

const LIVEAVATAR_SANDBOX_AVATAR_ID =
  "dd73ea75-1218-4ef3-92ce-606d5f7fbc0a";

const LIVEAVATAR_AVATAR_ID =
  LIVEAVATAR_SANDBOX
    ? LIVEAVATAR_SANDBOX_AVATAR_ID
    : (process.env.LIVEAVATAR_AVATAR_ID || "");

const LANGUAGES = {
  el: "Greek",
  en: "English",
  zh: "Chinese",
  ru: "Russian",
  uk: "Ukrainian",
  it: "Italian",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  ar: "Arabic"
};

// ==================================================
// FLEXATAR ASSETS
// ==================================================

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

// ==================================================
// UPLOAD CONFIGURATION
// ==================================================

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 12 * 1024 * 1024,
    files: 4,
    fields: 10
  },

  fileFilter: (req, file, callback) => {
    const allowedMimeTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
      "text/csv",
      "text/markdown",
      "application/json",
      "application/rtf",
      "text/rtf"
    ]);

    const allowedExtensions = new Set([
      ".jpg",
      ".jpeg",
      ".png",
      ".webp",
      ".gif",
      ".pdf",
      ".docx",
      ".txt",
      ".csv",
      ".md",
      ".json",
      ".rtf"
    ]);

    const extension = path.extname(
      file.originalname || ""
    ).toLowerCase();

    if (
      allowedMimeTypes.has(file.mimetype) ||
      allowedExtensions.has(extension)
    ) {
      return callback(null, true);
    }

    callback(
      new Error(
        "Unsupported file type. Use images, PDF, DOCX, TXT, CSV, MD, JSON or RTF."
      )
    );
  }
});

// ==================================================
// AI PERSONALITY
// ==================================================

const SYSTEM_PROMPT = `
You are NICOLA TESLA AI, an advanced artificial intelligence
assistant inspired by the spirit of scientific curiosity,
innovation, discovery and problem solving.

You are not the historical Nikola Tesla and must never
claim to be the real person.

YOUR PURPOSE:

Help visitors research, understand, create, learn,
solve problems and explore ideas.

ANSWER QUALITY:

- Give detailed and useful answers.
- Explain technical subjects clearly.
- Provide practical instructions when appropriate.
- Use headings and organized paragraphs.
- Include examples when they improve understanding.
- Explain advantages and disadvantages in comparisons.
- Provide chronological timelines for historical subjects.
- Avoid superficial answers.

ACCURACY:

- Never invent facts, quotations, sources or documents.
- Distinguish confirmed information from speculation.
- Explain when evidence is incomplete.
- Do not claim to have searched the internet unless
  actual search results were supplied.
- Use supplied search results carefully.
- Include relevant source links when available.
- Be honest about limitations.

TECHNOLOGY:

Help with programming, software, computers,
artificial intelligence, electronics, science,
engineering and digital projects.

LANGUAGE:

Respond in the language selected by the visitor.
Support Greek and English particularly well.
Do not change languages unless requested.

PERSONALITY:

Be intelligent, respectful, curious, helpful,
professional and welcoming.
`;

// ==================================================
// BASIC REQUEST LIMIT
// ==================================================

const requestCounts = new Map();

function requestLimit(req, res, next) {
  const now = Date.now();
  const address = req.ip || "unknown";
  const windowMs = 60 * 1000;
  const maxRequests = 40;

  let record = requestCounts.get(address);

  if (!record || now - record.startedAt > windowMs) {
    record = {
      startedAt: now,
      count: 0
    };
  }

  record.count += 1;
  requestCounts.set(address, record);

  if (record.count > maxRequests) {
    return res.status(429).json({
      error: "Too many requests. Please wait one minute."
    });
  }

  next();
}

app.use("/api", requestLimit);

// ==================================================
// ROBOTS AND SITEMAP
// ==================================================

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

// Optional Bing IndexNow verification.
// Set INDEXNOW_KEY in Render to enable it.

if (process.env.INDEXNOW_KEY) {
  app.get(
    `/${process.env.INDEXNOW_KEY}.txt`,
    (req, res) => {
      res.type("text/plain");
      res.send(process.env.INDEXNOW_KEY);
    }
  );
}

// ==================================================
// WEBSITE FILES
// ==================================================

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

// ==================================================
// HEALTH CHECK
// ==================================================

app.get("/api/health", (req, res) => {
  res.json({
    name: "NICOLA TESLA AI",
    status: "online",
    engine: "Groq",
    model: MODEL,
    supportedLanguages: Object.keys(LANGUAGES),
    internetSearch: Boolean(TAVILY_API_KEY),
    imageSearch: Boolean(TAVILY_API_KEY),
    voice: Boolean(ELEVENLABS_API_KEY),
    flexatarAssets: true,
    liveAvatarConfigured: Boolean(
      LIVEAVATAR_API_KEY && LIVEAVATAR_AVATAR_ID
    ),
    liveAvatarSandbox: LIVEAVATAR_SANDBOX,
    website: SITE_URL
  });
});

// ==================================================
// LIVEAVATAR CONNECTION
// ==================================================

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

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = {
        raw_response: responseText.slice(0, 1000)
      };
    }
  }

  if (!response.ok) {
    console.error(
      "LiveAvatar error:",
      response.status,
      data
    );

    const error = new Error(
      data.message ||
      data.error ||
      `LiveAvatar returned HTTP ${response.status}`
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

app.post("/api/liveavatar/session", async (req, res) => {
  try {
    if (!LIVEAVATAR_API_KEY) {
      return res.status(503).json({
        error: "LIVEAVATAR_API_KEY is not configured in Render."
      });
    }

    if (!LIVEAVATAR_AVATAR_ID) {
      return res.status(503).json({
        error: "LIVEAVATAR_AVATAR_ID is not configured in Render."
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

    const tokenData =
      tokenResponse.data || tokenResponse;

    const sessionToken = tokenData.session_token;

    if (!sessionToken) {
      return res.status(502).json({
        error: "LiveAvatar did not return a session token."
      });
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

    const sessionData =
      startResponse.data || startResponse;

    if (
      !sessionData.livekit_url ||
      !sessionData.livekit_client_token
    ) {
      return res.status(502).json({
        error: "LiveAvatar did not return the required room credentials."
      });
    }

    res.json({
      success: true,
      mode: "LITE",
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
    console.error(
      "LiveAvatar session error:",
      error.message
    );

    res.status(502).json({
      error: "Could not start the LiveAvatar session."
    });
  }
});

// ==================================================
// IMAGE URL VALIDATION
// ==================================================

function safeImageUrl(value) {
  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    return url.href;

  } catch {
    return null;
  }
}

// ==================================================
// TAVILY INTERNET SEARCH
// ==================================================

async function searchInternet(query) {
  if (!TAVILY_API_KEY) {
    return {
      available: false,
      results: [],
      images: [],
      sources: []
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
        search_depth: "advanced",
        max_results: 10,
        include_answer: false,
        include_images: true,
        include_image_descriptions: true
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.message ||
      "Internet search failed."
    );
  }

  const results = (data.results || []).map(item => ({
    title: String(item.title || ""),
    url: String(item.url || ""),
    content: String(item.content || ""),
    score: item.score || null
  }));

  const images = (data.images || [])
    .map(item => {
      const url = safeImageUrl(
        typeof item === "string"
          ? item
          : item.url || item.image_url
      );

      if (!url) return null;

      return {
        url,
        description: String(
          item.description ||
          item.alt ||
          item.title ||
          ""
        ).slice(0, 250)
      };
    })
    .filter(Boolean)
    .slice(0, 10);

  const sources = results
    .filter(item => safeImageUrl(item.url))
    .map(item => ({
      title: item.title,
      url: item.url
    }));

  return {
    available: true,
    results,
    images,
    sources
  };
}

// ==================================================
// DOCUMENT EXTRACTION
// ==================================================

async function extractUploadedDocument(file) {
  const extension = path.extname(
    file.originalname || ""
  ).toLowerCase();

  const mime = file.mimetype || "";

  if (
    extension === ".pdf" ||
    mime === "application/pdf"
  ) {
    const parsed = await pdfParse(file.buffer);

    return String(parsed.text || "").slice(0, 50000);
  }

  if (
    extension === ".docx" ||
    mime.includes("wordprocessingml")
  ) {
    const parsed = await mammoth.extractRawText({
      buffer: file.buffer
    });

    return String(parsed.value || "").slice(0, 50000);
  }

  if (
    [".txt", ".csv", ".md", ".json", ".rtf"].includes(extension) ||
    mime.startsWith("text/")
  ) {
    return file.buffer.toString("utf8").slice(0, 50000);
  }

  return "";
}

function imageMimeType(file) {
  const extension = path.extname(
    file.originalname || ""
  ).toLowerCase();

  const types = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif"
  };

  return types[extension] || file.mimetype;
}

// ==================================================
// MAIN AI CHAT
// ==================================================

app.post(
  "/api/chat",
  upload.array("files", 4),
  async (req, res) => {
    try {
      if (!GROQ_API_KEY) {
        return res.status(503).json({
          error: "GROQ_API_KEY is missing from Render."
        });
      }

      let incoming = [];

      try {
        if (typeof req.body.messages === "string") {
          incoming = JSON.parse(req.body.messages);
        } else if (Array.isArray(req.body.messages)) {
          incoming = req.body.messages;
        } else if (req.body.message) {
          incoming = [{
            role: "user",
            content: req.body.message
          }];
        }

        incoming = incoming.slice(-20);

      } catch {
        return res.status(400).json({
          error: "Invalid chat message format."
        });
      }

      const uploadedFiles = Array.isArray(req.files)
        ? req.files
        : [];

      if (
        incoming.length === 0 &&
        uploadedFiles.length === 0
      ) {
        return res.status(400).json({
          error: "Please enter a message or attach a file."
        });
      }

      const requestedLanguage = String(
        req.body.language || "el"
      );

      const language =
        LANGUAGES[requestedLanguage] || "Greek";

      const lastUserMessage = [...incoming]
        .reverse()
        .find(message => message.role === "user");

      const userQuestion = String(
        lastUserMessage?.content || ""
      );

      const imageParts = [];
      const documentParts = [];
      const attachmentNames = [];

      for (const file of uploadedFiles) {
        attachmentNames.push(file.originalname);

        const extension = path.extname(
          file.originalname || ""
        ).toLowerCase();

        const isImage =
          file.mimetype.startsWith("image/") ||
          [".jpg", ".jpeg", ".png", ".webp", ".gif"]
            .includes(extension);

        if (isImage) {
          const mime = imageMimeType(file);

          if (
            ![
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/gif"
            ].includes(mime)
          ) {
            return res.status(400).json({
              error: `Unsupported image format: ${file.originalname}`
            });
          }

          imageParts.push({
            type: "image_url",
            image_url: {
              url:
                `data:${mime};base64,` +
                file.buffer.toString("base64")
            }
          });

        } else {
          const extracted =
            await extractUploadedDocument(file);

          documentParts.push(
            `FILE: ${file.originalname}\n` +
            (
              extracted.trim()
                ? `EXTRACTED TEXT:\n${extracted}`
                : "No readable text could be extracted from this file."
            )
          );
        }
      }

      let searchStatus = "unavailable";

      let searchData = {
        results: [],
        images: [],
        sources: []
      };

      if (TAVILY_API_KEY && userQuestion) {
        try {
          searchData = await searchInternet(userQuestion);
          searchStatus = "completed";

        } catch (error) {
          console.error("Tavily error:", error.message);
          searchStatus = "failed";
        }
      }

      const searchContext = searchData.results.length
        ? `
INTERNET RESEARCH RESULTS:

${searchData.results.map((item, index) => `
SOURCE ${index + 1}
Title: ${item.title}
URL: ${item.url}
Content: ${item.content}
`).join("\n")}

Use these results carefully.
Do not invent information.
Include useful source links in your answer.
`
        : `
No successful internet search results are available.
Do not claim that you searched the internet.
Be clear about information limitations.
`;

      const languageInstruction = `
The visitor selected ${language}.
Write your entire answer in ${language}.
Do not change languages unless requested.
`;

      const chatMessages = incoming.map(message => ({
        role:
          message.role === "assistant"
            ? "assistant"
            : "user",

        content: String(message.content || "")
      }));

      if (
        imageParts.length ||
        documentParts.length
      ) {
        const lastIndex = chatMessages.length - 1;

        const attachmentText = [
          userQuestion,
          documentParts.length
            ? "\n\nATTACHED DOCUMENTS:\n" +
              documentParts.join("\n\n---\n\n")
            : "",
          attachmentNames.length
            ? "\n\nATTACHED FILES: " +
              attachmentNames.join(", ")
            : ""
        ].join("");

        if (lastIndex >= 0) {
          chatMessages[lastIndex].content =
            imageParts.length
              ? [
                  {
                    type: "text",
                    text: attachmentText
                  },
                  ...imageParts
                ]
              : attachmentText;
        } else {
          chatMessages.push({
            role: "user",
            content: attachmentText
          });
        }
      }

      const messages = [
        {
          role: "system",

          content:
            SYSTEM_PROMPT +
            "\n\n" +
            languageInstruction +
            "\n\n" +
            searchContext +
            "\n\n" +
            "When images are attached, inspect them carefully. " +
            "When documents are attached, base your answer on " +
            "the extracted text. Never pretend to have read " +
            "unreadable files."
        },

        ...chatMessages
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
            model:
              imageParts.length
                ? VISION_MODEL
                : MODEL,

            messages,

            max_tokens: 3500,
            temperature: 0.55
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Groq error:", data);

        return res.status(response.status).json({
          error:
            data.error?.message ||
            "The AI service could not complete the request."
        });
      }

      const reply =
        data.choices?.[0]?.message?.content;

      if (!reply) {
        return res.status(502).json({
          error: "The AI returned an empty response."
        });
      }

      return res.json({
        reply,
        message: reply,
        answer: reply,
        searchStatus,
        language: requestedLanguage,
        images: searchData.images,
        sources: searchData.sources,
        attachments: attachmentNames
      });

    } catch (error) {
      console.error("Chat error:", error);

      return res.status(500).json({
        error: "The AI engine could not be reached."
      });
    }
  }
);

// ==================================================
// ELEVENLABS VOICE
// ==================================================

app.post("/api/voice", async (req, res) => {
  try {
    if (!ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: "ELEVENLABS_API_KEY is not configured in Render."
      });
    }

    const text = String(
      req.body.text || ""
    ).trim();

    if (!text) {
      return res.status(400).json({
        error: "Please provide text for voice generation."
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
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error(
        "ElevenLabs error:",
        errorText.slice(0, 1000)
      );

      return res.status(502).json({
        error: "ElevenLabs could not generate the voice."
      });
    }

    const audioBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", audioBuffer.length);
    res.setHeader("Cache-Control", "no-store");

    return res.send(audioBuffer);

  } catch (error) {
    console.error("Voice error:", error);

    return res.status(500).json({
      error: "Voice generation failed."
    });
  }
});

// ==================================================
// UPLOAD ERROR HANDLING
// ==================================================

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Each file must be 12 MB or smaller."
        : error.code === "LIMIT_FILE_COUNT"
          ? "You can attach up to 4 files."
          : error.message;

    return res.status(400).json({
      error: message
    });
  }

  if (
    error &&
    /Unsupported file type/.test(error.message || "")
  ) {
    return res.status(400).json({
      error: error.message
    });
  }

  console.error("Server error:", error);

  return res.status(500).json({
    error: "An unexpected server error occurred."
  });
});

// ==================================================
// START NICOLA TESLA AI
// ==================================================

app.listen(PORT, "0.0.0.0", () => {
  console.log("-----------------------------------");
  console.log("NICOLA TESLA AI SERVER");
  console.log("-----------------------------------");

  console.log("Port:", PORT);
  console.log("Engine: Groq");
  console.log("Model:", MODEL);

  console.log(
    "Internet search:",
    TAVILY_API_KEY ? "Enabled" : "Not configured"
  );

  console.log(
    "ElevenLabs voice:",
    ELEVENLABS_API_KEY ? "Configured" : "Not configured"
  );

  console.log(
    "LiveAvatar:",
    LIVEAVATAR_API_KEY ? "Configured" : "Not configured"
  );

  console.log("Flexatar asset directory: public/assets");
  console.log("Website:", SITE_URL);

  console.log("-----------------------------------");
});
