
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const GROQ_API_KEY = process.env.GROQ_API_KEY;
const TAVILY_API_KEY = process.env.TAVILY_API_KEY;
const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `
You are Kakoulou AI, an intelligent assistant.
Reply in the language used by the user.
Support Greek and English.
Be clear, practical, accurate and honest.
Use the web search results provided when relevant.
Never invent sources or pretend you searched if search failed.
Distinguish confirmed facts from disputed claims.
When search sources are provided, include useful source URLs in your answer.
`;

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
    engine: "Groq + Tavily",
    model: MODEL,
    webSearch: Boolean(TAVILY_API_KEY)
  });
});

async function searchWeb(query) {
  if (!TAVILY_API_KEY) {
    return { results: [], available: false };
  }

  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${TAVILY_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query,
      search_depth: "basic",
      max_results: 5,
      include_answer: false
    })
  });

  if (!response.ok) {
    throw new Error("Tavily search failed: " + response.status);
  }

  const data = await response.json();

  return {
    available: true,
    results: (data.results || []).map(item => ({
      title: item.title,
      url: item.url,
      content: item.content
    }))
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

    const lastUserMessage = [...incoming]
      .reverse()
      .find(m => m.role !== "assistant");

    const query = String(lastUserMessage?.content || "").trim();

    let webContext = "";
    let searchStatus = "not_used";

    if (query && TAVILY_API_KEY) {
      try {
        const search = await searchWeb(query);

        if (search.results.length) {
          searchStatus = "success";
          webContext = `
WEB SEARCH RESULTS:
${search.results.map((item, index) =>
  `${index + 1}. ${item.title}
URL: ${item.url}
Information: ${item.content}`
).join("\n\n")}

Use these results where relevant. Include source links in your answer.
`;
        } else {
          searchStatus = "no_results";
          webContext = "Web search returned no results. Do not claim otherwise.";
        }
      } catch (error) {
        console.error("Tavily error:", error);
        searchStatus = "failed";
        webContext = "Web search failed. Do not claim that you searched the internet.";
      }
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...incoming.map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: String(m.content || "")
      })),
      ...(webContext ? [{
        role: "system",
        content: webContext
      }] : [])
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
          max_tokens: 1200,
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
      answer: reply,
      webSearch: searchStatus
    });

  } catch (error) {
    console.error("Chat error:", error);

    return res.status(500).json({
      error: "The AI engine could not be reached."
    });
  }
});

const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Kakoulou AI started on port " + PORT);
  console.log("Engine: Groq + Tavily");
  console.log("Model: " + MODEL);
});
