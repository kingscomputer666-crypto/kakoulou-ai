require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/app.js", (_req, res) => res.sendFile(path.join(__dirname, "app.js")));
app.get("/style.css", (_req, res) => res.sendFile(path.join(__dirname, "style.css")));

const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL || "llama3.2:3b";
const SYSTEM_PROMPT = `You are Kakoulou AI, an original, helpful personal assistant.
Reply in the language the user uses, including Greek or English.
Be clear, practical, accurate, and honest when you are uncertain.
Do not claim to be ChatGPT or invent facts, sources, or actions.`;

app.post("/api/chat", async (req, res) => {
  try {
    const incoming = Array.isArray(req.body.messages) ? req.body.messages.slice(-16) : [];
    if (!incoming.length) return res.status(400).json({ error: "Please enter a message." });
    const messages = incoming.map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 8000)
    }));
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages]
      })
    });
    if (!response.ok) return res.status(502).json({ error: "The AI engine is unavailable. Check the model server." });
    const data = await response.json();
    res.json({ reply: data.message?.content || "I couldn't create a reply." });
  } catch {
    res.status(503).json({ error: "Kakoulou cannot reach its AI engine right now." });
  }
});

app.get("/api/health", (_req, res) => res.json({ name: "Kakoulou AI", status: "online" }));
app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log("Kakoulou AI website running on port " + (process.env.PORT || 3000))
);
