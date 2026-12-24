# Kakoulou AI — website-only starter

This project contains only the Kakoulou website and its AI backend. It is designed to work in a browser on phones, tablets and computers.

## Run a private test
1. Install Node.js 20+ and Ollama from https://ollama.com.
2. Run `ollama pull llama3.2:3b` and keep Ollama running.
3. In this folder, run `npm install`.
4. Copy `.env.example` to `.env` and run `npm start`.
5. Open http://localhost:3000.

## Make it public
The website needs a server-side AI engine. To publish it, deploy this Node project to a host and configure `OLLAMA_URL` to point to a secure, reachable Ollama server with the chosen model installed. Do not expose Ollama directly to the internet. Add HTTPS, rate limits and abuse protection before public use.

The source code is free. A genuinely public, always-available AI service may still need server resources. Free hosting or model tiers can have usage limits, sleep, or change; unlimited free public use cannot be guaranteed.

No Android or Windows app is included — the website itself is the product.