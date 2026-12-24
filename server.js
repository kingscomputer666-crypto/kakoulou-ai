
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;

const ELEVENLABS_VOICE_ID = "htpnPWdm8xHtoN1CNqo7";
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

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
You are Kakoulou AI, an intelligent research assistant.

Write clear, useful, well-organized answers.
Use headings, short paragraphs and bullet points.
Avoid unnecessary repetition and excessive tables.
Use the supplied search results for factual questions.
Do not invent facts, sources, image descriptions or citations.
Distinguish confirmed facts from disputed claims.
Include relevant source links in your answer.
If evidence is insufficient, say so.
`;

app.get("/2bf95625-2354-47c7-96b2-e009fb3e43a1.png", (req, res) => {
  res.sendFile(
    path.join(__dirname, "2bf95625-2354-47c7-96b2-e009fb3e43a1.png")
  );
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

app.get("/api/health", (req, res) => {
  res.json({
    name: "Kakoulou AI",
    status: "online",
    engine: "Groq",
    model: MODEL,
    supportedLanguages: Object.keys(LANGUAGES),
    internetSearch: Boolean(TAVILY_API_KEY),
    imageSearch: Boolean(TAVILY_API_KEY),
    voice: Boolean(ELEVENLABS_API_KEY)
  });
});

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

async function searchInternet(query) {
  if (!TAVILY_API_KEY) {
    return {
      available: false,
      results: [],
      images: []
    };
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${TAVILY_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query,
      topic: "general",
      search_depth: "advanced",
      max_results: 6,
      include_answer: false,
      include_images: true,
      include_image_descriptions: true
    })
  });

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
    images: Array.isArray(item.images) ? item.images : []
  }));

  // Combine Tavily's main images and source-specific images.
  const allImages = [
    ...(Array.isArray(data.images) ? data.images : []),
    ...results.flatMap(result =>
      result.images.map(image => ({
        ...(
          typeof image === "string"
            ? { url: image }
            : image
        ),
        sourceTitle: result.title,
        sourceUrl: result.url
      }))
    )
  ];

  const seen = new Set();

  const images = allImages
    .map(item => {
      const rawUrl =
        typeof item === "string"
          ? item
          : item?.url || item?.image_url || "";

      const url = safeImageUrl(rawUrl);

      if (!url || seen.has(url)) return null;

      seen.add(url);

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
    .slice(0, 8);

  const sources = results.map(item => ({
    title: item.title,
    url: item.url
  })).filter(item => {
    try {
      return ["https:", "http:"].includes(new URL(item.url).protocol);
    } catch {
      return false;
    }
  });

  return {
    available: true,
    results,
    images,
    sources
  };
}

app.post("/api/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: "GROQ_API_KEY is missing from Render."
      });
    }

    const incoming = Array.isArray(req.body.messages)
      ? req.body.messages.slice(-16)
      : req.body.message
        ? [{ role: "user", content: req.body.message }]
        : [];

    if (!incoming.length) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    const requestedLanguage = String(req.body.language || "el");

    const language = LANGUAGES[requestedLanguage]
      ? LANGUAGES[requestedLanguage]
      : "Greek";

    const lastUserMessage = [...incoming]
      .reverse()
      .find(message => message.role !== "assistant");

    const userQuestion = String(lastUserMessage?.content || "");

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
INTERNET SEARCH RESULTS:
${searchData.results.map((item, index) => `
${index + 1}. ${item.title}
URL: ${item.url}
Information: ${item.content}
`).join("\n")}
`
      : "No successful internet search results are available.";

    const languageInstruction = `
IMPORTANT:
The visitor selected ${language}.
Write the complete answer in ${language}.
Use clear headings, concise paragraphs and bullet points.
Avoid unnecessarily wide tables.
Do not invent information or sources.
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
      ...incoming.map(message => ({
        role: message.role === "assistant" ? "assistant" : "user",
        content: String(message.content || "")
      }))
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          max_tokens: 1400,
          temperature: 0.6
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
      sources: searchData.sources
    });

  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      error: "The AI engine could not be reached."
    });
  }
});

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
          "Accept": "audio/mpeg"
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
});
