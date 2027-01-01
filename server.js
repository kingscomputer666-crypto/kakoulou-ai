
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const multer = require("multer");
const rateLimit = require("express-rate-limit");
const path = require("path");
const fs = require("fs");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const app = express();
const PORT = Number(process.env.PORT || 10000);

const PUBLIC_DIR = path.join(__dirname, "public");
const SITE_URL = (
  process.env.SITE_URL || "https://kakoulou-ai.onrender.com"
).replace(/\/$/, "");

const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const TAVILY_API_KEY = process.env.TAVILY_API_KEY || "";

const MODEL =
  process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const VISION_MODEL =
  process.env.GROQ_VISION_MODEL ||
  "meta-llama/llama-4-scout-17b-16e-instruct";

const LANGUAGES = {
  en: "English",
  el: "Greek"
};

app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);

app.use(
  cors({
    origin: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
  })
);

app.use(express.json({ limit: "1mb" }));

// Confirm the public directory exists.
if (!fs.existsSync(PUBLIC_DIR)) {
  console.error("PUBLIC DIRECTORY NOT FOUND:", PUBLIC_DIR);
}

// Explicit Firebase authentication file route.
app.get("/firebase-auth.js", (req, res) => {
  const authFile = path.join(PUBLIC_DIR, "firebase-auth.js");

  if (!fs.existsSync(authFile)) {
    console.error("Firebase authentication file missing:", authFile);
    return res.status(404).send("Firebase authentication file not found.");
  }

  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  return res.sendFile(authFile);
});

// Serve all website files from public.
app.use(
  express.static(PUBLIC_DIR, {
    etag: true,
    maxAge: "1h",
    index: "index.html"
  })
);

const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 60000),
  limit: Number(process.env.RATE_LIMIT_MAX || 20),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: "Too many requests. Please wait a moment and try again."
  }
});

const allowedMime = new Set([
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

const allowedExt = new Set([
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

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 12 * 1024 * 1024,
    files: 4,
    fields: 10
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();

    if (allowedMime.has(file.mimetype) || allowedExt.has(ext)) {
      return cb(null, true);
    }

    cb(
      new Error(
        "Unsupported file type. Use JPG, PNG, WEBP, GIF, PDF, DOCX, TXT, CSV, MD, JSON or RTF."
      )
    );
  }
});

const SYSTEM_PROMPT = `
You are Nicola Tesla AI, an independent AI assistant inspired by
Nikola Tesla's curiosity, inventiveness and disciplined thinking.

You are not Nikola Tesla and must never claim to be the historical person.

Be accurate, thoughtful, practical and clear.
Answer in the language selected by the visitor.
Explain complex subjects in useful steps.
Distinguish facts, estimates and uncertainty.
Never invent sources, quotations, documents or capabilities.

When web research is supplied, use it carefully, compare sources
and include relevant URLs.

When files are attached, base document answers on the extracted text.
State clearly if a scanned PDF has no extractable text.

Do not claim to have searched the web if search was unavailable.
For medical, legal and financial topics, provide general information
and encourage appropriate professional advice.
Avoid unnecessary verbosity but answer fully.
`;

function safeHttpUrl(value) {
  try {
    const url = new URL(value);

    if (["http:", "https:"].includes(url.protocol)) {
      return url.href;
    }

    return null;
  } catch {
    return null;
  }
}

async function searchInternet(query) {
  if (!TAVILY_API_KEY) {
    return {
      results: [],
      images: [],
      sources: [],
      available: false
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
      search_depth: "basic",
      max_results: 6,
      include_answer: false,
      include_images: true
    })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail ||
      data.message ||
      `Search failed (${response.status})`
    );
  }

  const results = (data.results || [])
    .map(item => ({
      title: String(item.title || ""),
      url: safeHttpUrl(item.url),
      content: String(item.content || "").slice(0, 3500)
    }))
    .filter(item => item.url);

  const images = (data.images || [])
    .map(item =>
      typeof item === "string" ? { url: item } : item
    )
    .map(item => ({
      url: safeHttpUrl(item.url || item.image_url),
      description: String(
        item.description || item.title || ""
      )
    }))
    .filter(item => item.url)
    .slice(0, 6);

  return {
    results,
    images,
    sources: results.map(item => ({
      title: item.title,
      url: item.url
    })),
    available: true
  };
}

async function extractDocument(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();

  if (ext === ".pdf" || file.mimetype === "application/pdf") {
    const parsed = await pdfParse(file.buffer);
    return String(parsed.text || "").slice(0, 40000);
  }

  if (
    ext === ".docx" ||
    file.mimetype.includes("wordprocessingml")
  ) {
    const parsed = await mammoth.extractRawText({
      buffer: file.buffer
    });

    return String(parsed.value || "").slice(0, 40000);
  }

  if (
    [".txt", ".csv", ".md", ".json", ".rtf"].includes(ext) ||
    file.mimetype.startsWith("text/")
  ) {
    return file.buffer.toString("utf8").slice(0, 40000);
  }

  return "";
}

function getImageMime(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();

  return (
    {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".webp": "image/webp",
      ".gif": "image/gif"
    }[ext] || file.mimetype
  );
}

// Health check.
app.get("/api/health", (req, res) => {
  res.json({
    name: "Nicola Tesla AI",
    status: "online",
    model: MODEL,
    internetSearch: Boolean(TAVILY_API_KEY),
    fileAnalysis: true,
    imageAnalysis: true,
    voice: "browser speech synthesis",
    pwa: true,
    firebaseFile: fs.existsSync(
      path.join(PUBLIC_DIR, "firebase-auth.js")
    )
  });
});

// Main AI chat endpoint.
app.post(
  "/api/chat",
  apiLimiter,
  upload.array("files", 4),
  async (req, res) => {
    try {
      if (!GROQ_API_KEY) {
        return res.status(503).json({
          error:
            "The AI service is not configured yet. Add GROQ_API_KEY in Render environment variables."
        });
      }

      let history;

      try {
        history = JSON.parse(req.body.messages || "[]");
      } catch {
        return res.status(400).json({
          error: "Invalid conversation data."
        });
      }

      if (!Array.isArray(history)) {
        return res.status(400).json({
          error: "Conversation must be a message list."
        });
      }

      history = history.slice(-16).map(message => ({
        role:
          message.role === "assistant"
            ? "assistant"
            : "user",
        content: String(message.content || "").slice(0, 12000)
      }));

      const files = req.files || [];

      if (!history.length && !files.length) {
        return res.status(400).json({
          error: "Write a message or attach a file."
        });
      }

      if (!history.length) {
        history.push({
          role: "user",
          content:
            "Please examine the attached file(s) and explain what they contain."
        });
      }

      const language = LANGUAGES[req.body.language]
        ? req.body.language
        : "en";

      const searchRequested = req.body.webSearch === "true";

      const lastUserIndex = history
        .map(message => message.role)
        .lastIndexOf("user");

      const userQuestion =
        history[lastUserIndex]?.content || "";

      const documentText = [];
      const imageParts = [];
      const fileNames = [];

      for (const file of files) {
        fileNames.push(file.originalname);

        const ext = path.extname(
          file.originalname || ""
        ).toLowerCase();

        if (
          file.mimetype.startsWith("image/") ||
          [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)
        ) {
          const mime = getImageMime(file);

          if (
            ![
              "image/jpeg",
              "image/png",
              "image/webp",
              "image/gif"
            ].includes(mime)
          ) {
            return res.status(400).json({
              error: `Unsupported image: ${file.originalname}`
            });
          }

          imageParts.push({
            type: "image_url",
            image_url: {
              url: `data:${mime};base64,${file.buffer.toString("base64")}`
            }
          });
        } else {
          const extracted = await extractDocument(file);

          documentText.push(
            `FILE: ${file.originalname}\n` +
            (
              extracted ||
              "No selectable text could be extracted. This may be a scanned PDF; OCR is not included in this free build."
            )
          );
        }
      }

      if (documentText.length || imageParts.length) {
        const previous = history[lastUserIndex];

        const context = documentText.length
          ? `\n\nATTACHED DOCUMENT TEXT:\n${documentText.join("\n\n---\n\n")}`
          : "";

        history[lastUserIndex] = {
          role: "user",
          content: imageParts.length
            ? [
                {
                  type: "text",
                  text:
                    (previous.content || "Please inspect these files.") +
                    context
                },
                ...imageParts
              ]
            : String(
                previous.content || "Please inspect these files."
              ) + context
        };
      }

      let research = {
        results: [],
        images: [],
        sources: [],
        available: false
      };

      if (
        searchRequested &&
        TAVILY_API_KEY &&
        userQuestion
      ) {
        try {
          research = await searchInternet(userQuestion);
        } catch (error) {
          console.error("Tavily search error:", error.message);
        }
      }

      const researchContext = research.results.length
        ? (
            "\nWEB RESEARCH (use cautiously; sources are not automatically authoritative):\n" +
            research.results
              .map(
                (source, index) =>
                  `${index + 1}. ${source.title}\nURL: ${source.url}\nExtract: ${source.content}`
              )
              .join("\n\n") +
            "\nCite relevant URLs in the answer and note uncertainty."
          )
        : (
            searchRequested
              ? "\nWeb search was requested but no search results were available. Do not claim that you searched."
              : "\nNo web search was requested. Do not claim that you searched."
          );

      const messages = [
        {
          role: "system",
          content:
            `${SYSTEM_PROMPT}\n\n` +
            `The visitor selected ${LANGUAGES[language]}. ` +
            `Respond entirely in ${LANGUAGES[language]}.` +
            researchContext
        },
        ...history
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
            model: imageParts.length ? VISION_MODEL : MODEL,
            messages,
            max_tokens: 3000,
            temperature: 0.45
          })
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        console.error(
          "Groq API error",
          response.status,
          data
        );

        return res.status(response.status).json({
          error:
            data.error?.message ||
            `AI provider returned HTTP ${response.status}. Check the model name and API quota.`
        });
      }

      const reply = data.choices?.[0]?.message?.content;

      if (!reply) {
        return res.status(502).json({
          error: "The AI provider returned an empty answer."
        });
      }

      res.json({
        reply,
        sources: research.sources,
        images: research.images,
        searchStatus: research.results.length
          ? "completed"
          : searchRequested
            ? "unavailable"
            : "not_requested",
        attachments: fileNames
      });
    } catch (error) {
      console.error("Chat route error:", error);

      res.status(500).json({
        error: "The AI request failed. Please try again."
      });
    }
  }
);

// Upload and API error handling.
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      error:
        error.code === "LIMIT_FILE_SIZE"
          ? "Each file must be 12 MB or smaller."
          : "You can attach up to four files."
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

  res.status(500).json({
    error: "Unexpected server error."
  });
});

// Search engine files.
app.get("/robots.txt", (req, res) => {
  res.type("text/plain").send(
    `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml`
  );
});

app.get("/sitemap.xml", (req, res) => {
  res.type("application/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    `<url><loc>${SITE_URL}/</loc></url>` +
    `</urlset>`
  );
});

// Website fallback.
app.get("*", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`NICOLA TESLA AI server listening on ${PORT}`);
  console.log(`Public directory: ${PUBLIC_DIR}`);
  console.log(`Firebase file exists: ${
    fs.existsSync(path.join(PUBLIC_DIR, "firebase-auth.js"))
  }`);
  console.log(`Groq model: ${MODEL}`);
  console.log(
    `Web search: ${TAVILY_API_KEY ? "configured" : "not configured"}`
  );
});
