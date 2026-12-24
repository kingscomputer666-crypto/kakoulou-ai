
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Website files
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  res.sendFile(path.join(__dirname, "index.html"))
);

app.get("/app.js", (_req, res) =>
  res.sendFile(path.join(__dirname, "app.js"))
);

app.get("/style.css", (_req, res) =>
  res.sendFile(path.join(__dirname, "style.css"))
);

// GROQ AI SETTINGS
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL =
  process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

const SYSTEM_PROMPT = `You are Kakoulou AI, an original, helpful personal assistant.

Reply in the language the user uses, including Greek or English.

Be clear, practical, accurate, and honest when uncertain.

Do not claim to be ChatGPT or invent facts, sources, or actions.

Help users with technology, general knowledge, writing, research and everyday questions.`;

// AI CHAT
app.post("/api/chat", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.status(500).json({
        error: "GROQ_API_KEY is missing from server settings."
      });
    }

    const incoming = Array.isArray(req.body.messages)
      ? req.body.messages.slice(-16)
      : [];

    if (!incoming.length) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    const messages = incoming
      .filter(m => m && (m.role === "user" || m.role === "assistant"))
      .map(m => ({
        role: m.role,
        content: String(m.content || "").slice(0, 8000)
      }));

    if (!messages.length) {
      return res.status(400).json({
        error: "No valid messages received."
      });
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            {
              role: "system",
              content: SYSTEM_PROMPT
            },
            ...messages
          ],
          temperature: 0.7,
          max_tokens: 2048
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", response.status, data.error?.message);

      return res.status(502).json({
        error: data.error?.message ||
          "Groq AI could not process the request."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "Groq returned an empty response."
      });
    }

    return res.json({ reply });

  } catch (error) {
    console.error("Chat error:", error.message);

    return res.status(503).json({
      error: "Kakoulou AI cannot connect to Groq right now."
    });
  }
});

// HEALTH CHECK
app.get("/api/health", (_req, res) => {
  res.json({
    name: "Kakoulou AI",
    status: "online",
    engine: "Groq",
    model: GROQ_MODEL
  });
});

// START SERVER
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Kakoulou AI running on port " + PORT);
  console.log("AI engine: Groq");
});
