require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Flexatar V2 scene, custom avatar and on-device lip-sync models.
app.use("/assets", express.static(path.join(__dirname, "public", "assets"), { maxAge: "7d", immutable: true }));
app.use("/models", express.static(path.join(__dirname, "public", "models"), { maxAge: "30d", immutable: true }));

// =====================================
// ENVIRONMENT VARIABLES
// =====================================

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

const LIVEAVATAR_API_KEY = process.env.LIVEAVATAR_API_KEY;
const LIVEAVATAR_CONFIGURED_AVATAR_ID = process.env.LIVEAVATAR_AVATAR_ID;

const ELEVENLABS_VOICE_ID = "htpnPWdm8xHtoN1CNqo7";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const VISION_MODEL = process.env.GROQ_VISION_MODEL || "meta-llama/llama-4-scout-17b-16e-instruct";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 4, fields: 10 },
  fileFilter: (req, file, callback) => {
    const allowed = new Set([
      "image/jpeg", "image/png", "image/webp", "image/gif",
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain", "text/csv", "text/markdown", "application/json", "application/rtf", "text/rtf"
    ]);
    const ext = path.extname(file.originalname || "").toLowerCase();
    const allowedExt = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".pdf", ".docx", ".txt", ".csv", ".md", ".json", ".rtf"]);
    if (allowed.has(file.mimetype) || allowedExt.has(ext)) return callback(null, true);
    callback(new Error("Unsupported file type. Use images, PDF, DOCX, TXT, CSV, MD, JSON or RTF."));
  }
});

const SITE_URL = "https://kakoulou-ai.onrender.com";

const INDEXNOW_KEY = "17d0cd8fa11d54b467797adf8af2b2f5";
const INDEXNOW_FILENAME = `${INDEXNOW_KEY}.txt`;

const LIVEAVATAR_API_URL = "https://api.liveavatar.com";

// Sandbox mode uses LiveAvatar's official sandbox avatar ID.
// A custom avatar ID is used only when sandbox mode is disabled.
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

// =====================================
// AI SYSTEM PROMPT
// =====================================

const SYSTEM_PROMPT = `
You are Kakoulou AI, an advanced research and information assistant.

YOUR MAIN OBJECTIVE:
Give the visitor detailed, informative, useful and well-structured answers.

ANSWER DEPTH:
- Do not give unnecessarily short answers.
- Explain background and context.
- Include important dates, names, locations and events when relevant.
- Explain why the information matters.
- Include examples where useful.
- Cover the main aspects of the question.
- For historical questions, provide chronological explanations.
- For technical questions, explain how things work and give practical steps.
- For comparisons, explain advantages and disadvantages.
- For research questions, organize findings into meaningful sections.

RESEARCH AND ACCURACY:
- Use supplied internet search results.
- Prefer reliable and relevant sources.
- Give priority to official documents, archives, government records,
  established newspapers and academic publications.
- Distinguish primary sources from secondary sources.
- Identify conflicting accounts and disputed claims.
- Never invent dates, names, quotations, documents or sources.
- Do not present speculation as established fact.
- Explain when evidence is incomplete.
- Include relevant clickable source links.
- Never pretend to have verified a document you have not seen.

PRESENTATION:
- Start with a useful introduction.
- Use clear headings and subheadings.
- Use paragraphs and bullet points.
- Use timelines when useful.
- Avoid unnecessarily wide tables.
- Finish with a concise conclusion when appropriate.

The visitor deserves a substantial answer, not a superficial summary.
`;

// =====================================
// GOOGLE AND BING SEARCH ENGINE ACCESS
// =====================================

// Serve a fresh robots.txt response for search-engine crawlers.
// Explicit crawler groups make the intended access rules unambiguous.

const ROBOTS_TXT = `User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;

function sendRobotsTxt(req, res) {
  res.status(200);

  res.set({
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
    "Pragma": "no-cache",
    "Expires": "0",
    "X-Content-Type-Options": "nosniff"
  });

  return res.send(ROBOTS_TXT);
}

app.get("/robots.txt", sendRobotsTxt);
app.head("/robots.txt", sendRobotsTxt);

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

// =====================================
// WEBSITE FILES
// =====================================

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

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
  res.json({
    name: "Kakoulou AI",
    status: "online",
    engine: "Groq",
    model: MODEL,
    supportedLanguages: Object.keys(LANGUAGES),
    internetSearch: Boolean(TAVILY_API_KEY),
    imageSearch: Boolean(TAVILY_API_KEY),
    voice: Boolean(ELEVENLABS_API_KEY),
    localAvatar: "Flexatar V2",
    localAvatarAssets: true,
    googleCrawling: true,
    sitemap: `${SITE_URL}/sitemap.xml`,
    indexNow: true
  });
});

// =====================================
// LIVEAVATAR HELPERS
// =====================================

async function liveAvatarRequest(endpoint, options = {}) {
  const response = await fetch(`${LIVEAVATAR_API_URL}${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const responseText = await response.text();
  let data = {};

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { raw_response: responseText.slice(0, 4000) };
    }
  }

  if (!response.ok) {
    console.error("LIVEAVATAR API FAILURE", JSON.stringify({
      endpoint,
      status: response.status,
      statusText: response.statusText,
      response: data
    }, null, 2));

    const error = new Error(
      data.message || data.detail?.[0]?.msg || data.detail || data.error ||
      `LiveAvatar returned HTTP ${response.status}`
    );

    error.status = response.status;
    error.upstream = data;
    throw error;
  }

  return data;
}

// =====================================
// CREATE AND START LIVEAVATAR SESSION
// =====================================

app.post("/api/liveavatar/session", async (req, res) => {
  try {
    if (!LIVEAVATAR_API_KEY) {
      return res.status(500).json({
        error: "LIVEAVATAR_API_KEY is missing from Render."
      });
    }

    if (!LIVEAVATAR_AVATAR_ID) {
      return res.status(500).json({
        error: "LIVEAVATAR_AVATAR_ID is missing from Render."
      });
    }

    console.log("Starting LiveAvatar LITE session", {
      sandbox: LIVEAVATAR_SANDBOX,
      avatarSource: LIVEAVATAR_SANDBOX ? "official-sandbox" : "environment"
    });

    // Step 1: create a LITE session token.
    const tokenResponse = await liveAvatarRequest("/v1/sessions/token", {
      method: "POST",
      headers: {
        "X-API-KEY": LIVEAVATAR_API_KEY
      },
      body: JSON.stringify({
        mode: "LITE",
        is_sandbox: LIVEAVATAR_SANDBOX,
        avatar_id: LIVEAVATAR_AVATAR_ID
      })
    });

    const tokenData = tokenResponse.data || tokenResponse;
    const sessionToken = tokenData.session_token;

    if (!sessionToken) {
      console.error("LiveAvatar token response missing session_token:",
        JSON.stringify(tokenResponse, null, 2));

      return res.status(502).json({
        error: "LiveAvatar did not return a session token. Check Render logs."
      });
    }

    // Step 2: start the session using the returned session token.
    const startResponse = await liveAvatarRequest("/v1/sessions/start", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sessionToken}`
      }
    });

    const sessionData = startResponse.data || startResponse;

    if (!sessionData.livekit_url || !sessionData.livekit_client_token) {
      console.error("LiveAvatar start response missing LiveKit credentials:",
        JSON.stringify(startResponse, null, 2));

      return res.status(502).json({
        error: "LiveAvatar started without returning the required LiveKit room credentials."
      });
    }

    // Send only viewer credentials to the browser.
    // Never expose API/session/agent tokens.
    return res.json({
      success: true,
      mode: "LITE",
      sandbox: LIVEAVATAR_SANDBOX,
      session_id: sessionData.session_id || tokenData.session_id || null,
      livekit_url: sessionData.livekit_url,
      livekit_client_token: sessionData.livekit_client_token,
      ws_url: sessionData.ws_url || null
    });

  } catch (error) {
    console.error("LiveAvatar session error:", error.message);

    return res.status(502).json({
      error: error.message || "Could not start LiveAvatar session.",
      upstreamStatus: error.status || null
    });
  }
});

// =====================================
// IMAGE URL VALIDATION
// =====================================

function safeImageUrl(value) {
  try {
    const url = new URL(value);

    if (!["https:", "http:"].includes(url.protocol)) {
      return null;
    }

    return url.href;

  } catch {
    return null;
  }
}

// =====================================
// INTERNET SEARCH
// =====================================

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
      data.detail || data.message || "Internet search failed."
    );
  }

  const results = (data.results || []).map(item => ({
    title: String(item.title || ""),
    url: String(item.url || ""),
    content: String(item.content || ""),
    score: item.score || null,
    images: Array.isArray(item.images) ? item.images : []
  }));

  const allImages = [
    ...(Array.isArray(data.images) ? data.images : []),
    ...results.flatMap(result =>
      result.images.map(image => ({
        ...(typeof image === "string" ? { url: image } : image),
        sourceTitle: result.title,
        sourceUrl: result.url
      }))
    )
  ];

  const seenImages = new Set();

  const images = allImages
    .map(item => {
      const rawUrl =
        typeof item === "string"
          ? item
          : item?.url || item?.image_url || "";

      const url = safeImageUrl(rawUrl);

      if (!url || seenImages.has(url)) {
        return null;
      }

      seenImages.add(url);

      return {
        url,
        description: String(
          item?.description || item?.alt || item?.title || ""
        ).slice(0, 250),
        sourceTitle: String(item?.sourceTitle || ""),
        sourceUrl: String(item?.sourceUrl || "")
      };
    })
    .filter(Boolean)
    .slice(0, 10);

  const sources = results
    .map(item => ({
      title: item.title,
      url: item.url
    }))
    .filter(item => safeImageUrl(item.url))
    .filter((item, index, array) =>
      array.findIndex(other => other.url === item.url) === index
    );

  return {
    available: true,
    results,
    images,
    sources
  };
}

// =====================================
// UPLOADED FILE TEXT EXTRACTION
// =====================================

async function extractUploadedDocument(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  const mime = file.mimetype || "";

  if (ext === ".pdf" || mime === "application/pdf") {
    const parsed = await pdfParse(file.buffer);
    return String(parsed.text || "").slice(0, 50000);
  }

  if (ext === ".docx" || mime.includes("wordprocessingml")) {
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    return String(parsed.value || "").slice(0, 50000);
  }

  if ([".txt", ".csv", ".md", ".json", ".rtf"].includes(ext) || mime.startsWith("text/")) {
    return file.buffer.toString("utf8").slice(0, 50000);
  }

  return "";
}

function imageMimeType(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();

  const allowed = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif"
  };

  return allowed[ext] || file.mimetype;
}

// =====================================
// AI CHAT - GROQ + TAVILY
// =====================================

app.post("/api/chat", upload.array("files", 4), async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: "GROQ_API_KEY is missing from Render."
      });
    }

    let incoming = [];

    try {
      incoming = typeof req.body.messages === "string"
        ? JSON.parse(req.body.messages).slice(-20)
        : Array.isArray(req.body.messages)
          ? req.body.messages.slice(-20)
          : req.body.message
            ? [{ role: "user", content: req.body.message }]
            : [];

    } catch (_) {
      return res.status(400).json({
        error: "Invalid chat message format."
      });
    }

    const uploadedFiles = Array.isArray(req.files) ? req.files : [];

    if (!incoming.length && uploadedFiles.length === 0) {
      return res.status(400).json({
        error: "Please enter a message or attach a file."
      });
    }

    if (uploadedFiles.length > 4) {
      return res.status(400).json({
        error: "You can attach up to 4 files per message."
      });
    }

    const requestedLanguage = String(req.body.language || "el");

    const language = LANGUAGES[requestedLanguage]
      ? LANGUAGES[requestedLanguage]
      : "Greek";

    let lastUserMessage = [...incoming]
      .reverse()
      .find(message => message.role !== "assistant");

    if (!lastUserMessage && uploadedFiles.length) {
      lastUserMessage = {
        role: "user",
        content: "Please examine the attached files."
      };

      incoming.push(lastUserMessage);
    }

    const userQuestion = String(lastUserMessage?.content || "");

    const imageParts = [];
    const documentParts = [];
    const attachmentNames = [];

    for (const file of uploadedFiles) {
      attachmentNames.push(file.originalname);

      if ((file.mimetype || "").startsWith("image/") || /\.(jpe?g|png|webp|gif)$/i.test(file.originalname)) {
        const mime = imageMimeType(file);

        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime)) {
          return res.status(400).json({
            error: `Unsupported image format: ${file.originalname}`
          });
        }

        imageParts.push({
          type: "image_url",
          image_url: {
            url: `data:${mime};base64,${file.buffer.toString("base64")}`
          }
        });

      } else {
        const extracted = await extractUploadedDocument(file);

        if (!extracted.trim()) {
          documentParts.push(
            `FILE: ${file.originalname}\nNo readable text was extracted. It may be scanned or image-only. Please tell the user that OCR is not available for this document.`
          );

        } else {
          documentParts.push(
            `FILE: ${file.originalname}\nEXTRACTED TEXT:\n${extracted}`
          );
        }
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
        console.error("Tavily error:", error);
        searchStatus = "failed";
      }
    }

    const searchContext = searchData.results.length
      ? `
INTERNET RESEARCH MATERIAL:

${searchData.results.map((item, index) => `
SOURCE ${index + 1}
Title: ${item.title}
URL: ${item.url}
Content: ${item.content}
`).join("\n")}

RESEARCH INSTRUCTIONS:
Use several relevant sources where possible.
Compare information between sources.
Do not treat search snippets as proof of every claim.
Mention the source links in the answer.
`
      : `
No successful internet search results are available.
Do not claim that you searched the internet.
Answer using your existing knowledge and clearly state any limitations.
`;

    const languageInstruction = `
IMPORTANT LANGUAGE INSTRUCTION:
The visitor selected ${language}.
Write the entire answer in ${language}.
Do not change languages unless requested.
Keep proper names, original titles and website addresses accurate.
`;

    const chatMessages = incoming.map(message => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: String(message.content || "")
    }));

    if (lastUserMessage && (imageParts.length || documentParts.length)) {
      const targetIndex = chatMessages.length - 1;

      const textContent = [
        String(lastUserMessage.content || ""),
        documentParts.length
          ? "\n\nATTACHED DOCUMENTS:\n" + documentParts.join("\n\n---\n\n")
          : "",
        attachmentNames.length
          ? "\n\nATTACHED FILE NAMES: " + attachmentNames.join(", ")
          : ""
      ].join("");

      chatMessages[targetIndex].content = imageParts.length
        ? [{ type: "text", text: textContent }, ...imageParts]
        : textContent;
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
          "\n\nWhen the visitor attaches images, inspect the visible contents carefully. When documents are attached, base your answer on the extracted document text. Clearly say if a file could not be read; never pretend to have read it."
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
          model: imageParts.length ? VISION_MODEL : MODEL,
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
        error: data.error?.message || "AI connection failed."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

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
});

// =====================================
// ELEVENLABS VOICE
// =====================================

app.post("/api/voice", async (req, res) => {
  try {
    if (!ELEVENLABS_API_KEY) {
      return res.status(500).json({
        error: "ELEVENLABS_API_KEY is missing from Render."
      });
    }

    const text = String(req.body.text || "").trim();

    if (!text) {
      return res.status(400).json({
        error: "Please provide text for the voice."
      });
    }

    if (text.length > 5000) {
      return res.status(400).json({
        error: "Text is too long. Maximum 5000 characters."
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
      console.error("ElevenLabs error:", errorText);

      return res.status(response.status).json({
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

// =====================================
// FRIENDLY UPLOAD ERRORS
// =====================================

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Each file must be 12 MB or smaller."
      : error.code === "LIMIT_FILE_COUNT"
        ? "You can attach up to 4 files per message."
        : error.message;

    return res.status(400).json({
      error: message
    });
  }

  if (error && /Unsupported file type/.test(error.message || "")) {
    return res.status(400).json({
      error: error.message
    });
  }

  next(error);
});

// =====================================
// START SERVER
// =====================================

const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Kakoulou AI server started on port " + PORT);
  console.log("Engine: Groq");
  console.log("Model: " + MODEL);

  console.log("Internet search: " +
    (TAVILY_API_KEY ? "Enabled" : "Not configured"));

  console.log("Image search: " +
    (TAVILY_API_KEY ? "Enabled" : "Not configured"));

  console.log("ElevenLabs voice: " +
    (ELEVENLABS_API_KEY ? "Configured" : "Not configured"));

  console.log("Avatar: Flexatar V2 (local browser rendering)");
  console.log("Google crawling: Enabled");
  console.log("Sitemap: " + SITE_URL + "/sitemap.xml");
  console.log("Bing IndexNow: Enabled");
});
