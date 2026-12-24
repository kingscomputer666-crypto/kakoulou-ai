
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// API KEYS — keep these private in Render
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `
You are Kakoulou AI, an intelligent assistant.

Reply in the language used by the user.
Support Greek and English.
Be clear, practical, accurate and honest.

You may receive internet search results.
Use them to answer factual questions.
Do not invent facts or sources.
Distinguish confirmed facts from disputed claims.
Include relevant source links in your answer.
If search results are insufficient, say so.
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
    model: MODEL,
    internetSearch: Boolean(TAVILY_API_KEY)
  });
});

// Internet search
async function searchInternet(query) {
  if (!TAVILY_API_KEY) {
    return {
      results: [],
      available: false
    };
  }

  const response = await fetch(
    "https://api.tavily.com/search",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${TAVILY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        query,
        topic: "general",
        search_depth: "basic",
        max_results: 5,
        include_answer: false
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail || data.message || "Internet search failed."
    );
  }

  return {
    available: true,
    results: (data.results || []).map((item) => ({
      title: item.title,
      url: item.url,
      content: item.content
    }))
  };
}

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

    const lastUserMessage = [...incoming]
      .reverse()
      .find((message) => message.role !== "assistant");

    const userQuestion = String(
      lastUserMessage?.content || ""
    );

    let searchContext = "";
    let searchStatus = "unavailable";

    // Search the internet for each new question
    if (TAVILY_API_KEY && userQuestion) {
      try {
        const searchData = await searchInternet(userQuestion);

        searchStatus = "completed";

        searchContext = `
INTERNET SEARCH RESULTS:

${searchData.results.map((item, index) => `
${index + 1}. ${item.title}
URL: ${item.url}
Information: ${item.content}
`).join("\n")}
`;
      } catch (searchError) {
        console.error("Tavily error:", searchError);
        searchStatus = "failed";
      }
    }

    const messages = [
      {
        role: "system",
        content:
          SYSTEM_PROMPT +
          (searchContext
            ? "\n\n" + searchContext
            : "\n\nInternet search was not successful or is not configured. Do not claim that you searched the internet.")
      },
      ...incoming.map((message) => ({
        role: message.role === "assistant"
          ? "assistant"
          : "user",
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
          max_tokens: 1024,
          temperature: 0.7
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
      searchStatus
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
  console.log("Internet search: " +
    (TAVILY_API_KEY ? "Enabled" : "Not configured"));
});
