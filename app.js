
const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const chat = document.querySelector("#chat");
const statusEl = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const send = document.querySelector("#send");
const portrait = document.querySelector(".hero-banner");
const languageSelect = document.querySelector("#languageSelect");

let history = [];
let currentAudio = null;
let currentAudioUrl = null;

const translations = {
  el: {
    thinking: "Η Κακουλού σκέφτεται…",
    ready: "Έτοιμη",
    listen: "🔊 Ακούστε",
    placeholder: "Γράψτε την ερώτησή σας…",
    error: "Δεν μπορώ να συνδεθώ με την υπηρεσία AI."
  },
  en: {
    thinking: "Kakoulou is thinking…",
    ready: "Ready",
    listen: "🔊 Listen",
    placeholder: "Type your question…",
    error: "I can't connect to the AI service."
  },
  zh: {
    thinking: "卡库卢正在思考…",
    ready: "准备就绪",
    listen: "🔊 收听",
    placeholder: "请输入您的问题…",
    error: "无法连接到人工智能服务。"
  },
  ru: {
    thinking: "Какуло думает…",
    ready: "Готово",
    listen: "🔊 Слушать",
    placeholder: "Введите ваш вопрос…",
    error: "Не удаётся подключиться к ИИ."
  },
  uk: {
    thinking: "Какуло думає…",
    ready: "Готово",
    listen: "🔊 Слухати",
    placeholder: "Введіть своє запитання…",
    error: "Не вдалося підключитися до ШІ."
  },
  it: {
    thinking: "Kakoulou sta pensando…",
    ready: "Pronto",
    listen: "🔊 Ascolta",
    placeholder: "Scrivi la tua domanda…",
    error: "Impossibile connettersi al servizio AI."
  },
  es: {
    thinking: "Kakoulou está pensando…",
    ready: "Listo",
    listen: "🔊 Escuchar",
    placeholder: "Escribe tu pregunta…",
    error: "No se puede conectar al servicio de IA."
  }
};

function getLanguage() {
  return languageSelect?.value || "el";
}

function getText(key) {
  return translations[getLanguage()]?.[key] || translations.el[key];
}

function updateLanguageInterface() {
  input.placeholder = getText("placeholder");
  statusEl.textContent = getText("ready");

  document.querySelectorAll(".speaker-button").forEach(button => {
    button.textContent = getText("listen");
  });
}

languageSelect?.addEventListener("change", updateLanguageInterface);

// Escape HTML before formatting AI text.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// Format Markdown without allowing raw HTML or unsafe links.
function renderMarkdown(value) {
  let source = escapeHTML(value);
  const codeBlocks = [];

  source = source.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_, language, code) => {
    const index = codeBlocks.length;
    codeBlocks.push(
      `<pre><code>${code.trimEnd()}</code></pre>`
    );
    return `@@CODEBLOCK${index}@@`;
  });

  source = source.replace(/`([^`\n]+)`/g, "<code>$1</code>");

  source = source.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  source = source.replace(/^### (.+)$/gm, "<h3>$1</h3>");
  source = source.replace(/^## (.+)$/gm, "<h2>$1</h2>");
  source = source.replace(/^# (.+)$/gm, "<h1>$1</h1>");

  source = source.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  source = source.replace(/__(.+?)__/g, "<strong>$1</strong>");
  source = source.replace(/\*(.+?)\*/g, "<em>$1</em>");
  source = source.replace(/_(.+?)_/g, "<em>$1</em>");

  source = source.replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>");

  const lines = source.split("\n");
  const output = [];
  let listType = null;

  function closeList() {
    if (listType) {
      output.push(listType === "ul" ? "</ul>" : "</ol>");
      listType = null;
    }
  }

  for (const line of lines) {
    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (unordered || ordered) {
      const type = unordered ? "ul" : "ol";

      if (listType !== type) {
        closeList();
        output.push(type === "ul" ? "<ul>" : "<ol>");
        listType = type;
      }

      output.push(`<li>${(unordered || ordered)[1]}</li>`);
      continue;
    }

    closeList();

    if (!line.trim()) {
      output.push("");
    } else if (/^@@CODEBLOCK\d+@@$/.test(line.trim())) {
      output.push(line.trim());
    } else if (/^<h[1-3]>/.test(line) ||
               /^<blockquote>/.test(line) ||
               /^<hr/.test(line)) {
      output.push(line);
    } else {
      output.push(`<p>${line}</p>`);
    }
  }

  closeList();

  let html = output.join("\n");

  html = html.replace(/@@CODEBLOCK(\d+)@@/g, (_, index) => {
    return codeBlocks[Number(index)] || "";
  });

  return html;
}

function addBubble(role, text) {
  const el = document.createElement("div");
  el.className = `bubble ${role}`;

  if (role === "assistant") {
    el.innerHTML = renderMarkdown(text);
  } else {
    el.textContent = text;
  }

  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;
  return el;
}

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  if (portrait) {
    portrait.classList.remove("is-speaking");
  }
}

async function speakText(text) {
  try {
    stopVoice();

    const response = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: String(text).slice(0, 5000),
        language: getLanguage()
      })
    });

    if (!response.ok) {
      let message = "Voice generation failed.";

      try {
        const data = await response.json();
        message = data.error || message;
      } catch (_) {}

      throw new Error(message);
    }

    const audioBlob = await response.blob();
    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);

    currentAudio.onplay = () => {
      if (portrait) portrait.classList.add("is-speaking");
      statusEl.textContent = "Kakoulou is speaking…";
    };

    currentAudio.onended = () => {
      stopVoice();
      statusEl.textContent = getText("ready");
    };

    currentAudio.onerror = () => {
      stopVoice();
      statusEl.textContent = "Voice playback failed.";
    };

    await currentAudio.play();

  } catch (error) {
    stopVoice();
    console.error("Voice error:", error);
    statusEl.textContent = error.message;
  }
}

function addSpeakerButton(element, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = getText("listen");
  button.className = "speaker-button";

  button.addEventListener("click", () => speakText(text));

  element.appendChild(button);
}

const welcomeButton =
  document.querySelector("#speakWelcome") ||
  [...document.querySelectorAll("button")].find(button =>
    button.textContent.includes("Ακούστε")
  );

if (welcomeButton) {
  welcomeButton.addEventListener("click", () => {
    speakText(
      "Η Κακουλού σας καλωσορίζει! " +
      "Είμαι η προσωπική σας βοηθός τεχνητής νοημοσύνης. " +
      "Ρωτήστε με ό,τι θέλετε!"
    );
  });
}

async function submit(text = input.value) {
  text = text.trim();
  if (!text) return;

  stopVoice();
  welcome.hidden = true;
  input.value = "";

  history.push({ role: "user", content: text });
  addBubble("user", text);

  send.disabled = true;
  statusEl.textContent = getText("thinking");

  const pending = addBubble("assistant", getText("thinking"));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: history,
        language: getLanguage()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI service unavailable");
    }

    pending.innerHTML = renderMarkdown(data.reply);
    history.push({ role: "assistant", content: data.reply });

    addSpeakerButton(pending, data.reply);

    statusEl.textContent = getText("ready");

    // No automatic playback.
    // Visitors press Listen when they want audio.

  } catch (error) {
    pending.textContent = getText("error") + "\n\n" + error.message;
    statusEl.textContent = "Connection needed";

  } finally {
    send.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  submit();
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => submit(button.dataset.prompt));
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

updateLanguageInterface();
