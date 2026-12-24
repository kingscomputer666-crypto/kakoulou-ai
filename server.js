require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Groq configuration
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `
You are Kakoulou AI, an intelligent assistant.
Reply in the language used by the user.
Support Greek and English.
Be clear, practical, accurate and honest.
Never invent facts or pretend to have performed actions.
`;

// Website files
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/app.js", (req, res) => {
  res.sendFile(path.join(__dirname, "app.js"));
});

app.get("/style.css", (req, res) => {
  res.sendFile(path.join(__dirname, "style.css"));
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    name: "Kakoulou AI",
    status: "online",
    engine: "Groq",
    model: MODEL
  });
});

// AI chat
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

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...incoming.map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "")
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
          max_tokens: 1024,
          temperature: 0.7
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Groq connection failed."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "Groq returned an empty response."
      });
    }

    return res.json({
      reply,
      message: reply,
      answer: reply
    });

  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      error: "The AI engine could not be reached."
    });
  }
});

// Start server
const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Kakoulou AI server started on port " + PORT);
  console.log("Engine: Groq");
  console.log("Model: " + MODEL);
});
