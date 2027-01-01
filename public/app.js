
"use strict";

/* =========================================
   NICOLA TESLA AI - FRONTEND APPLICATION
   Chat, language selection, voice and avatar
========================================= */

const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const messages = document.querySelector("#messages");
const statusEl = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const send = document.querySelector("#send");
const portrait = document.querySelector("#kakoulouPortrait");
const languageSelect = document.querySelector("#languageSelect");
const welcomeButton = document.querySelector("#speakWelcome");

const AVATAR_URL = "/assets/nicola-tesla-avatar.png";

let history = [];
let currentAudio = null;
let currentAudioUrl = null;
let requestInProgress = false;

const translations = {
  el: {
    thinking: "Ο NICOLA TESLA AI σκέφτεται…",
    ready: "Έτοιμος να σας βοηθήσω.",
    listen: "🔊 Ακούστε",
    placeholder: "Γράψτε την ερώτησή σας…",
    error: "Δεν μπορώ να συνδεθώ με την υπηρεσία AI.",
    welcome: "Ο NICOLA TESLA AI σας καλωσορίζει! Πώς μπορώ να σας βοηθήσω;",
    speaking: "Ο NICOLA TESLA AI μιλάει…",
    send: "Αποστολή"
  },
  en: {
    thinking: "NICOLA TESLA AI is thinking…",
    ready: "Ready to help you.",
    listen: "🔊 Listen",
    placeholder: "Ask NICOLA TESLA AI...",
    error: "I can't connect to the AI service.",
    welcome: "NICOLA TESLA AI welcomes you! How can I help you?",
    speaking: "NICOLA TESLA AI is speaking…",
    send: "Send"
  },
  zh: {
    thinking: "NICOLA TESLA AI 正在思考…",
    ready: "准备为您提供帮助。",
    listen: "🔊 收听",
    placeholder: "请输入您的问题…",
    error: "无法连接到人工智能服务。",
    welcome: "NICOLA TESLA AI 欢迎您！我能为您做些什么？",
    speaking: "NICOLA TESLA AI 正在说话…",
    send: "发送"
  },
  ru: {
    thinking: "NICOLA TESLA AI думает…",
    ready: "Готов помочь вам.",
    listen: "🔊 Слушать",
    placeholder: "Введите ваш вопрос…",
    error: "Не удаётся подключиться к ИИ.",
    welcome: "NICOLA TESLA AI приветствует вас! Чем я могу помочь?",
    speaking: "NICOLA TESLA AI говорит…",
    send: "Отправить"
  },
  uk: {
    thinking: "NICOLA TESLA AI думає…",
    ready: "Готовий допомогти вам.",
    listen: "🔊 Слухати",
    placeholder: "Введіть своє запитання…",
    error: "Не вдалося підключитися до ШІ.",
    welcome: "NICOLA TESLA AI вітає вас! Чим я можу допомогти?",
    speaking: "NICOLA TESLA AI говорить…",
    send: "Надіслати"
  },
  it: {
    thinking: "NICOLA TESLA AI sta pensando…",
    ready: "Pronto ad aiutarti.",
    listen: "🔊 Ascolta",
    placeholder: "Scrivi la tua domanda…",
    error: "Impossibile connettersi al servizio AI.",
    welcome: "NICOLA TESLA AI ti dà il benvenuto! Come posso aiutarti?",
    speaking: "NICOLA TESLA AI sta parlando…",
    send: "Invia"
  },
  es: {
    thinking: "NICOLA TESLA AI está pensando…",
    ready: "Listo para ayudarte.",
    listen: "🔊 Escuchar",
    placeholder: "Escribe tu pregunta…",
    error: "No se puede conectar al servicio de IA.",
    welcome: "¡NICOLA TESLA AI te da la bienvenida! ¿Cómo puedo ayudarte?",
    speaking: "NICOLA TESLA AI está hablando…",
    send: "Enviar"
  },
  fr: {
    thinking: "NICOLA TESLA AI réfléchit…",
    ready: "Prêt à vous aider.",
    listen: "🔊 Écouter",
    placeholder: "Écrivez votre question…",
    error: "Impossible de se connecter au service IA.",
    welcome: "NICOLA TESLA AI vous souhaite la bienvenue ! Comment puis-je vous aider ?",
    speaking: "NICOLA TESLA AI parle…",
    send: "Envoyer"
  },
  de: {
    thinking: "NICOLA TESLA AI denkt nach…",
    ready: "Bereit, Ihnen zu helfen.",
    listen: "🔊 Anhören",
    placeholder: "Schreiben Sie Ihre Frage…",
    error: "Verbindung zum KI-Dienst nicht möglich.",
    welcome: "NICOLA TESLA AI begrüßt Sie! Wie kann ich Ihnen helfen?",
    speaking: "NICOLA TESLA AI spricht…",
    send: "Senden"
  },
  pt: {
    thinking: "NICOLA TESLA AI está a pensar…",
    ready: "Pronto para ajudar.",
    listen: "🔊 Ouvir",
    placeholder: "Escreva a sua pergunta…",
    error: "Não foi possível ligar ao serviço de IA.",
    welcome: "NICOLA TESLA AI dá-lhe as boas-vindas! Como posso ajudar?",
    speaking: "NICOLA TESLA AI está a falar…",
    send: "Enviar"
  },
  ar: {
    thinking: "يفكر NICOLA TESLA AI…",
    ready: "مستعد لمساعدتك.",
    listen: "🔊 استمع",
    placeholder: "اكتب سؤالك…",
    error: "تعذر الاتصال بخدمة الذكاء الاصطناعي.",
    welcome: "يرحب بك NICOLA TESLA AI! كيف يمكنني مساعدتك؟",
    speaking: "يتحدث NICOLA TESLA AI…",
    send: "إرسال"
  }
};

/* =========================================
   LANGUAGE
========================================= */

function getLanguage() {
  return languageSelect?.value || "en";
}

function getText(key) {
  const language = getLanguage();
  return translations[language]?.[key] ||
    translations.en[key] ||
    key;
}

function updateLanguageInterface() {
  input.placeholder = getText("placeholder");
  send.textContent = getText("send");
  statusEl.textContent = getText("ready");

  document.querySelectorAll(".speaker-button").forEach(button => {
    button.textContent = getText("listen");
  });
}

languageSelect.addEventListener("change", updateLanguageInterface);

/* =========================================
   SAFE TEXT AND MARKDOWN RENDERING
========================================= */

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function safeLink(url) {
  try {
    const parsed = new URL(url, window.location.origin);

    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch (_) {}

  return null;
}

function renderMarkdown(value) {
  const lines = String(value || "").split("\n");
  let html = "";
  let inCode = false;
  let code = [];
  let inList = false;

  function closeList() {
    if (inList) {
      html += "</ul>";
      inList = false;
    }
  }

  for (const originalLine of lines) {
    const line = originalLine;

    if (line.trim().startsWith("```")) {
      closeList();

      if (!inCode) {
        inCode = true;
        code = [];
      } else {
        html += "<pre><code>" +
          escapeHTML(code.join("\n")) +
          "</code></pre>";
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      code.push(line);
      continue;
    }

    if (!line.trim()) {
      closeList();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;
      html += `<h${level}>${escapeHTML(heading[2])}</h${level}>`;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }

      html += `<li>${formatInline(line.replace(/^\s*[-*]\s+/, ""))}</li>`;
      continue;
    }

    closeList();

    if (/^\s*---+\s*$/.test(line)) {
      html += "<hr>";
      continue;
    }

    html += `<p>${formatInline(line)}</p>`;
  }

  closeList();

  if (inCode) {
    html += "<pre><code>" + escapeHTML(code.join("\n")) + "</code></pre>";
  }

  return html;
}

function formatInline(value) {
  let safe = escapeHTML(value);

  safe = safe.replace(
    /\*\*(.+?)\*\*/g,
    "<strong>$1</strong>"
  );

  safe = safe.replace(
    /\*(.+?)\*/g,
    "<em>$1</em>"
  );

  safe = safe.replace(
    /`(.+?)`/g,
    "<code>$1</code>"
  );

  safe = safe.replace(
    /(https?:\/\/[^\s<]+)/g,
    match => {
      const url = safeLink(match);
      if (!url) return match;

      return `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${match}</a>`;
    }
  );

  return safe;
}

/* =========================================
   CHAT MESSAGE DISPLAY
========================================= */

function scrollToBottom() {
  messages.scrollTop = messages.scrollHeight;
  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: "smooth"
  });
}

function addBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${role}`;

  if (role === "assistant") {
    const avatar = document.createElement("img");
    avatar.src = AVATAR_URL;
    avatar.alt = "NICOLA TESLA AI";
    avatar.className = "chat-avatar";
    avatar.onerror = () => avatar.remove();

    const answer = document.createElement("div");
    answer.className = "tesla-answer";
    answer.innerHTML = renderMarkdown(text);

    bubble.appendChild(avatar);
    bubble.appendChild(answer);
  } else {
    bubble.textContent = text;
  }

  messages.appendChild(bubble);
  scrollToBottom();

  return bubble;
}

function setAssistantAnswer(bubble, text) {
  const answer = bubble.querySelector(".tesla-answer");

  if (answer) {
    answer.innerHTML = renderMarkdown(text);
  }
}

/* =========================================
   IMAGE RESULTS
========================================= */

function addImageGallery(element, images) {
  if (!Array.isArray(images) || images.length === 0) return;

  const gallery = document.createElement("div");
  gallery.className = "tesla-image-gallery";

  images.slice(0, 8).forEach(item => {
    const rawUrl = typeof item === "string" ? item : item?.url;
    const url = safeLink(rawUrl);

    if (!url) return;

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const image = document.createElement("img");
    image.src = url;
    image.alt = item?.title || "Search result image";
    image.loading = "lazy";

    link.appendChild(image);
    gallery.appendChild(link);
  });

  if (gallery.children.length) {
    const answer = element.querySelector(".tesla-answer");

    if (answer) {
      element.insertBefore(gallery, answer);
    } else {
      element.appendChild(gallery);
    }
  }
}

/* =========================================
   SOURCES
========================================= */

function addSources(element, sources) {
  if (!Array.isArray(sources) || sources.length === 0) return;

  const container = document.createElement("div");
  container.className = "tesla-sources";

  const heading = document.createElement("strong");
  heading.textContent = "Sources and references";
  container.appendChild(heading);

  sources.slice(0, 12).forEach(source => {
    if (!source || !source.url) return;

    const url = safeLink(source.url);
    if (!url) return;

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const title = document.createElement("span");
    title.textContent = source.title || url;

    const domain = document.createElement("small");

    try {
      domain.textContent = new URL(url).hostname;
    } catch (_) {
      domain.textContent = "";
    }

    link.appendChild(title);
    link.appendChild(domain);
    container.appendChild(link);
  });

  if (container.children.length > 1) {
    element.appendChild(container);
  }
}

/* =========================================
   VOICE
========================================= */

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.onplay = null;
    currentAudio.onended = null;
    currentAudio.onerror = null;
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
      headers: {
        "Content-Type": "application/json"
      },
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
    currentAudio.preload = "auto";

    currentAudio.onplay = () => {
      portrait?.classList.add("is-speaking");
      statusEl.textContent = getText("speaking");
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

  button.addEventListener("click", () => {
    speakText(text);
  });

  element.appendChild(button);
}

/* =========================================
   WELCOME VOICE
========================================= */

welcomeButton.addEventListener("click", () => {
  speakText(getText("welcome"));
});

/* =========================================
   CHAT REQUEST
========================================= */

async function submit(text = input.value) {
  text = String(text || "").trim();

  if (!text || requestInProgress) return;

  stopVoice();

  welcome.hidden = true;
  input.value = "";

  history.push({
    role: "user",
    content: text
  });

  addBubble("user", text);

  requestInProgress = true;
  send.disabled = true;
  statusEl.textContent = getText("thinking");

  const pending = addBubble("assistant", getText("thinking"));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: history,
        language: getLanguage()
      })
    });

    let data;

    try {
      data = await response.json();
    } catch (_) {
      throw new Error("The AI server returned an invalid response.");
    }

    if (!response.ok) {
      throw new Error(data.error || "AI service unavailable.");
    }

    if (!data.reply || typeof data.reply !== "string") {
      throw new Error("The AI returned an empty answer.");
    }

    setAssistantAnswer(pending, data.reply);

    addImageGallery(pending, data.images);
    addSources(pending, data.sources);
    addSpeakerButton(pending, data.reply);

    history.push({
      role: "assistant",
      content: data.reply
    });

    statusEl.textContent = getText("ready");

  } catch (error) {
    console.error("Chat error:", error);

    pending.textContent =
      getText("error") + "\n\n" + error.message;

    statusEl.textContent = "Connection needed.";

    // Remove the failed user request from conversational history.
    history.pop();

  } finally {
    requestInProgress = false;
    send.disabled = false;
    input.focus();
    scrollToBottom();
  }
}

/* =========================================
   EVENT LISTENERS
========================================= */

form.addEventListener("submit", event => {
  event.preventDefault();
  submit();
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    submit(button.dataset.prompt);
  });
});

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

/* =========================================
   INITIALISE
========================================= */

function initialiseTeslaAI() {
  updateLanguageInterface();

  const avatar = document.querySelector("#teslaAvatar");

  if (avatar) {
    avatar.addEventListener("error", () => {
      console.error("Tesla avatar image could not be loaded:", AVATAR_URL);
      statusEl.textContent =
        "Avatar image could not be loaded. Please check the image path.";
    });
  }

  console.log("NICOLA TESLA AI frontend loaded.");
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialiseTeslaAI);
} else {
  initialiseTeslaAI();
}
