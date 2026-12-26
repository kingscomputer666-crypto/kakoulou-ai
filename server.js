
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// =====================================
// DIRECTORIES
// =====================================

const PUBLIC_DIR = path.join(__dirname, "public");
const DIST_DIR = path.join(__dirname, "dist");
const ASSETS_DIR = path.join(PUBLIC_DIR, "assets");
const MODELS_DIR = path.join(PUBLIC_DIR, "models");

const SITE_URL = "https://kakoulou-ai.onrender.com";

// =====================================
// ENVIRONMENT VARIABLES
// =====================================

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

const ELEVENLABS_VOICE_ID = "htpnPWdm8xHtoN1CNqo7";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const INDEXNOW_KEY = "17d0cd8fa11d54b467797adf8af2b2f5";
const INDEXNOW_FILENAME = `${INDEXNOW_KEY}.txt`;

// =====================================
// LANGUAGES
// =====================================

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
// STATIC FLEXATAR ASSETS
// =====================================

// Custom avatar, scene, animation patterns and insertions.
if (fs.existsSync(ASSETS_DIR)) {
  app.use(
    "/assets",
    express.static(ASSETS_DIR, {
      maxAge: "7d"
    })
  );
}

// Local Flexatar lip-sync models.
if (fs.existsSync(MODELS_DIR)) {
  app.use(
    "/models",
    express.static(MODELS_DIR, {
      maxAge: "30d"
    })
  );
}

// =====================================
// SEARCH ENGINE FILES
// =====================================

app.get("/robots.txt", (req, res) => {
  res.type("text/plain");

  res.send(`User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`);
});

app.get("/sitemap.xml", (req, res) => {
  res.type("application/xml");

  res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${SITE_URL}/</loc>
  </url>
</urlset>`);
});

app.get(`/${INDEXNOW_FILENAME}`, (req, res) => {
  res.type("text/plain");
  res.send(INDEXNOW_KEY);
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
    avatar: "Flexatar V2",
    avatarAssets: fs.existsSync(ASSETS_DIR),
    lipSyncModels: fs.existsSync(MODELS_DIR),
    productionBuild: fs.existsSync(
      path.join(DIST_DIR, "index.html")
    ),
    sitemap: `${SITE_URL}/sitemap.xml`,
    indexNow: true
  });
});

// =====================================
// SAFE URL VALIDATION
// =====================================

function safeHttpUrl(value) {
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
// TAVILY INTERNET AND IMAGE SEARCH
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

  const rawImages = Array.isArray(data.images)
    ? data.images
    : [];

  const seenImages = new Set();

  const images = rawImages
    .map(item => {
      const rawUrl =
        typeof item === "string"
          ? item
          : item?.url || item?.image_url || "";

      const url = safeHttpUrl(rawUrl);

      if (!url || seenImages.has(url)) {
        return null;
      }

      seenImages.add(url);

      return {
        url,
        title: String(
          item?.description ||
          item?.title ||
          "Image"
        ).slice(0, 250)
      };
    })
    .filter(Boolean)
    .slice(0, 10);

  const sources = results
    .filter(item => safeHttpUrl(item.url))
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

// =====================================
// GROQ AI CHAT
// =====================================

app.post("/api/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: "GROQ_API_KEY is missing from Render."
      });
    }

    const incoming = Array.isArray(req.body.history)
      ? req.body.history.slice(-20)
      : Array.isArray(req.body.messages)
        ? req.body.messages.slice(-20)
        : req.body.message
          ? [{
              role: "user",
              content: req.body.message
            }]
          : [];

    if (!incoming.length) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    const requestedLanguage = String(
      req.body.language || "el"
    );

    const language = LANGUAGES[requestedLanguage]
      ? LANGUAGES[requestedLanguage]
      : "Greek";

    const lastUserMessage = [...incoming]
      .reverse()
      .find(item => item.role === "user");

    const userQuestion = String(
      lastUserMessage?.content || ""
    ).trim();

    if (!userQuestion) {
      return res.status(400).json({
        error: "Please enter a valid question."
      });
    }

    let searchStatus = "unavailable";

    let searchData = {
      results: [],
      images: [],
      sources: []
    };

    if (TAVILY_API_KEY) {
      try {
        searchData = await searchInternet(userQuestion);
        searchStatus = "completed";
      } catch (error) {
        console.error("Tavily search error:", error);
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

Use relevant sources and include clickable source links.
Distinguish verified facts from uncertain information.
`
      : `
No successful internet search results are available.
Do not claim that you searched the internet.
Answer from existing knowledge and state limitations.
`;

    const languageInstruction = `
IMPORTANT LANGUAGE INSTRUCTION:
The visitor selected ${language}.
Write the entire answer in ${language}.
Do not change languages unless requested.
Keep proper names, original titles and website addresses accurate.
`;

    const messages = [
      {
        role: "system",
        content:
          SYSTEM_PROMPT +
          "\n\n" +
          languageInstruction +
          "\n\n" +
          searchContext
      },
      ...incoming.map(item => ({
        role: item.role === "assistant"
          ? "assistant"
          : "user",
        content: String(item.content || "")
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
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);

      return res.status(response.status).json({
        error:
          data.error?.message ||
          "AI connection failed."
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
      sources: searchData.sources
    });

  } catch (error) {
    console.error("Chat endpoint error:", error);

    return res.status(500).json({
      error: error.message ||
        "The AI engine could not be reached."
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

      console.error("ElevenLabs API error:", errorText);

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
    console.error("Voice endpoint error:", error);

    return res.status(500).json({
      error: "Voice generation failed."
    });
  }
});

// =====================================
// VITE PRODUCTION BUILD
// =====================================

// IMPORTANT:
// Vite bundles app.js and its Flexatar package imports.
// Never serve the source app.js directly to the browser.

if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
  console.error(
    "ERROR: Vite production build is missing. " +
    "Check the Render build command: npm install && npm run build"
  );
}

app.use(
  express.static(DIST_DIR, {
    index: "index.html"
  })
);

// Send the production index.html for website routes.
app.get("*", (req, res) => {
  const indexFile = path.join(DIST_DIR, "index.html");

  if (!fs.existsSync(indexFile)) {
    return res.status(500).send(
      "Kakoulou AI production build is missing. " +
      "Please check the Render build logs."
    );
  }

  res.sendFile(indexFile);
});

// =====================================
// START SERVER
// =====================================

const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("====================================");
  console.log("KAKOULOU AI SERVER STARTED");
  console.log("Port:", PORT);
  console.log("Engine: Groq");
  console.log("Model:", MODEL);
  console.log(
    "Internet search:",
    TAVILY_API_KEY ? "Enabled" : "Not configured"
  );
  console.log(
    "ElevenLabs:",
    ELEVENLABS_API_KEY ? "Configured" : "Not configured"
  );
  console.log("Avatar: Flexatar V2");
  console.log("Website build directory:", DIST_DIR);
  console.log(
    "Production build:",
    fs.existsSync(path.join(DIST_DIR, "index.html"))
      ? "Found"
      : "MISSING"
  );
  console.log("Website:", SITE_URL);
  console.log("====================================");
});
