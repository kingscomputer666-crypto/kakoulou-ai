
import {
  SceneRendererSimplified,
  GpuContext
} from "@flexatar/scene-runtime/scene-renderer";

import {
  createAudioTrackPreprocessor,
  createLipSyncWorkerClient
} from "@flexatar/scene-runtime/audio-engine";

// =====================================================
// KAKOULOU AI — FLEXATAR V2
// =====================================================

const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const chat = document.querySelector("#chat");
const statusEl = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const send = document.querySelector("#send");
const languageSelect = document.querySelector("#languageSelect");
const welcomeButton = document.querySelector("#speakWelcome");

const canvas = document.querySelector("#kakoulouFlexatarCanvas");
const avatarStatus = document.querySelector("#kakoulouFlexatarStatus");

let history = [];
let currentAudio = null;
let currentAudioUrl = null;

let renderer = null;
let lipSync = null;
let ready = false;
let initializing = false;

const translations = {
  el: {
    thinking: "Η Κακουλού σκέφτεται…",
    ready: "Έτοιμη",
    placeholder: "Γράψτε την ερώτησή σας…",
    send: "Αποστολή",
    images: "Φωτογραφίες και εικόνες",
    sources: "Πηγές και αναφορές",
    speaking: "Η Κακουλού μιλάει…"
  },
  en: {
    thinking: "Kakoulou is thinking…",
    ready: "Ready",
    placeholder: "Type your question…",
    send: "Send",
    images: "Photos and images",
    sources: "Sources and references",
    speaking: "Kakoulou is speaking…"
  },
  zh: {
    thinking: "卡库卢正在思考…",
    ready: "准备就绪",
    placeholder: "请输入您的问题…",
    send: "发送",
    images: "照片和图片",
    sources: "来源和参考资料",
    speaking: "卡库卢正在说话…"
  },
  ru: {
    thinking: "Какуло думает…",
    ready: "Готово",
    placeholder: "Введите ваш вопрос…",
    send: "Отправить",
    images: "Фотографии и изображения",
    sources: "Источники и ссылки",
    speaking: "Какуло говорит…"
  },
  uk: {
    thinking: "Какуло думає…",
    ready: "Готово",
    placeholder: "Введіть своє запитання…",
    send: "Надіслати",
    images: "Фотографії та зображення",
    sources: "Джерела та посилання",
    speaking: "Какуло говорить…"
  },
  it: {
    thinking: "Kakoulou sta pensando…",
    ready: "Pronto",
    placeholder: "Scrivi la tua domanda…",
    send: "Invia",
    images: "Foto e immagini",
    sources: "Fonti e riferimenti",
    speaking: "Kakoulou sta parlando…"
  },
  es: {
    thinking: "Kakoulou está pensando…",
    ready: "Lista",
    placeholder: "Escribe tu pregunta…",
    send: "Enviar",
    images: "Fotos e imágenes",
    sources: "Fuentes y referencias",
    speaking: "Kakoulou está hablando…"
  }
};

function getLanguage() {
  return languageSelect?.value || "el";
}

function getText(key) {
  return translations[getLanguage()]?.[key] ||
    translations.en[key] ||
    key;
}

function setStatus(message) {
  if (statusEl) statusEl.textContent = message;
}

function setAvatarStatus(message) {
  if (avatarStatus) avatarStatus.textContent = message;
}

// =====================================================
// FLEXATAR ASSET LOADING
// =====================================================

async function loadAsset(filename) {
  const url = `/assets/${filename}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Could not load ${filename}: HTTP ${response.status}`
    );
  }

  return new Uint8Array(await response.arrayBuffer());
}

// =====================================================
// FLEXATAR INITIALIZATION
// =====================================================

async function initializeFlexatar() {
  if (ready || initializing) return;

  initializing = true;

  try {
    if (!canvas) {
      throw new Error("Flexatar canvas was not found in index.html.");
    }

    setAvatarStatus("Loading Kakoulou's scene…");

    const gpuContext = new GpuContext();

    renderer = new SceneRendererSimplified({
      gpuContext
    });

    renderer.renderTo(canvas);

    // Load scene
    await renderer.setScene(
      await loadAsset("scene.bundle.bin")
    );

    // Load animation patterns
    setAvatarStatus("Loading animations…");

    for (const pattern of ["calm", "lively", "silent"]) {
      renderer.addAnimationPattern(
        pattern,
        await loadAsset(`${pattern}_pattern.bin`)
      );
    }

    renderer.setAvatarAnimationPattern("silent");

    // Load custom Kakoulou avatar
    setAvatarStatus("Loading Kakoulou's avatar…");

    await renderer.setAvatar(
      await loadAsset("kakoulou.p")
    );

    // Load V2 animation insertions
    setAvatarStatus("Preparing facial animations…");

    await renderer.setInsertion(
      await loadAsset("animation-insertions.bundle.bin"),
      "2.00",
      {
        minIntervalMs: 7000,
        maxIntervalMs: 12000,
        baseHeadTiltWeight: 0
      }
    );

    // Match canvas dimensions to the scene
    const scene = renderer.sceneResource?.scene;

    if (scene?.width && scene?.height) {
      canvas.width = scene.width;
      canvas.height = scene.height;
    }

    renderer.renderTo(canvas);

    // Start animation loop
    renderer.animationLoop(
      timeMs => renderer.render(timeMs),
      { fps: 30 }
    ).start();

    ready = true;

    setAvatarStatus("Kakoulou is ready.");

    console.log("Flexatar initialized successfully.");

    // Start lip-sync separately so a lip-sync issue
    // does not prevent the avatar from being displayed.
    initializeLipSync().catch(error => {
      console.error("Lip-sync initialization failed:", error);
      setAvatarStatus("Kakoulou is ready. Lip-sync unavailable.");
    });

  } catch (error) {
    console.error("Flexatar initialization failed:", error);

    setAvatarStatus(
      `Avatar error: ${error.message}`
    );

  } finally {
    initializing = false;
  }
}

// =====================================================
// FLEXATAR LIP SYNC
// =====================================================

async function initializeLipSync() {
  if (!ready || lipSync) return;

  lipSync = createLipSyncWorkerClient({
    nnPath: `${window.location.origin}/models`,

    onSpeechState: state => {
      if (!renderer) return;

      // First five values are viseme weights.
      renderer.driveAvatar({
        speechState: state.slice(0, 5)
      });

      const speaking = Number(state[5] ?? 0) >= 0.5;

      renderer.setAvatarAnimationPattern(
        speaking ? "silent" : "lively"
      );
    }
  });

  await lipSync.ready;

  console.log("Flexatar lip-sync is ready.");
}

// =====================================================
// AUDIO PLAYBACK AND AVATAR LIP SYNC
// =====================================================

async function playAudioWithAvatar(audioElement) {
  if (!ready || !lipSync || !audioElement) return;

  let audioContext;
  let audioSource;
  let destination;
  let preprocessor;

  try {
    audioContext = new AudioContext();

    await audioContext.resume();

    audioSource =
      audioContext.createMediaElementSource(audioElement);

    destination =
      audioContext.createMediaStreamDestination();

    audioSource.connect(destination);
    audioSource.connect(audioContext.destination);

    preprocessor = createAudioTrackPreprocessor({
      onChunk: chunk => {
        lipSync?.send(chunk);
      }
    });

    await preprocessor.start(
      destination.stream.getAudioTracks()[0]
    );

    const cleanup = async () => {
      try {
        await preprocessor?.stop();
      } catch (_) {}

      try {
        audioSource?.disconnect();
      } catch (_) {}

      try {
        await audioContext?.close();
      } catch (_) {}
    };

    audioElement.addEventListener("ended", cleanup, {
      once: true
    });

    audioElement.addEventListener("error", cleanup, {
      once: true
    });

  } catch (error) {
    console.warn("Avatar lip-sync connection failed:", error);

    try {
      await audioContext?.close();
    } catch (_) {}
  }
}

// =====================================================
// VOICE
// =====================================================

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.removeAttribute("src");
    currentAudio.load();
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  if (renderer && ready) {
    renderer.setAvatarAnimationPattern("silent");
  }
}

async function speakText(text) {
  try {
    stopVoice();

    setStatus(getText("speaking"));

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

    currentAudio.onplay = () => {
      setStatus(getText("speaking"));

      if (ready) {
        playAudioWithAvatar(currentAudio);
      }
    };

    currentAudio.onended = () => {
      if (renderer && ready) {
        renderer.setAvatarAnimationPattern("silent");
      }

      setStatus(getText("ready"));

      if (currentAudioUrl) {
        URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
      }

      currentAudio = null;
    };

    currentAudio.onerror = () => {
      setStatus("Voice playback failed.");
    };

    await currentAudio.play();

  } catch (error) {
    console.error("Voice error:", error);

    setStatus(error.message || "Voice playback failed.");
  }
}

// =====================================================
// SAFE HTML AND MARKDOWN
// =====================================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function renderMarkdown(value) {
  let text = escapeHTML(value);

  text = text.replace(
    /```([\s\S]*?)```/g,
    (_, code) => `<pre><code>${code}</code></pre>`
  );

  text = text.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  text = text.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  text = text.replace(/^# (.*)$/gm, "<h1>$1</h1>");

  text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");
  text = text.replace(/`([^`]+)`/g, "<code>$1</code>");

  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );

  text = text.replace(/^\s*[-*] (.*)$/gm, "<li>$1</li>");
  text = text.replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>");

  text = text.replace(/\n{2,}/g, "</p><p>");
  text = text.replace(/\n/g, "<br>");

  return `<p>${text}</p>`;
}

// =====================================================
// CHAT DISPLAY
// =====================================================

function addBubble(role, text) {
  const element = document.createElement("div");

  element.className = `bubble ${role}`;

  if (role === "assistant") {
    element.innerHTML = renderMarkdown(text);
  } else {
    element.textContent = text;
  }

  chat?.appendChild(element);

  if (chat) {
    chat.scrollTop = chat.scrollHeight;
  }

  return element;
}

// =====================================================
// SEARCH IMAGES AND SOURCES
// =====================================================

function addExtraContent(element, data) {
  if (!element || !data) return;

  if (Array.isArray(data.images) && data.images.length) {
    const gallery = document.createElement("div");

    gallery.className = "kakoulou-image-gallery";

    const heading = document.createElement("div");

    heading.className = "kakoulou-gallery-title";
    heading.textContent = getText("images");

    gallery.appendChild(heading);

    data.images.slice(0, 8).forEach(item => {
      const url = typeof item === "string" ? item : item.url;

      if (!url) return;

      const link = document.createElement("a");

      link.className = "kakoulou-image-link";
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const image = document.createElement("img");

      image.src = url;
      image.alt = typeof item === "string"
        ? "Image"
        : (item.title || "Image");

      image.loading = "lazy";

      link.appendChild(image);

      const caption = document.createElement("span");

      caption.className = "kakoulou-image-caption";
      caption.textContent = typeof item === "string"
        ? ""
        : (item.title || "");

      link.appendChild(caption);
      gallery.appendChild(link);
    });

    element.appendChild(gallery);
  }

  if (Array.isArray(data.sources) && data.sources.length) {
    const sources = document.createElement("div");

    sources.className = "kakoulou-sources";

    const heading = document.createElement("div");

    heading.className = "kakoulou-sources-title";
    heading.textContent = getText("sources");

    sources.appendChild(heading);

    data.sources.slice(0, 10).forEach(item => {
      const url = typeof item === "string" ? item : item.url;

      if (!url) return;

      const link = document.createElement("a");

      link.className = "kakoulou-source-card";
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const strong = document.createElement("strong");

      strong.textContent = typeof item === "string"
        ? url
        : (item.title || url);

      const small = document.createElement("small");

      small.textContent = url;

      link.append(strong, small);

      sources.appendChild(link);
    });

    element.appendChild(sources);
  }
}

// =====================================================
// CHAT REQUEST
// =====================================================

async function sendMessage(message) {
  const question = String(message || "").trim();

  if (!question || !input || !send) return;

  stopVoice();

  addBubble("user", question);

  history.push({
    role: "user",
    content: question
  });

  input.value = "";
  send.disabled = true;

  setStatus(getText("thinking"));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: question,
        history,
        language: getLanguage()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "Could not connect to Kakoulou AI."
      );
    }

    const answer =
      data.reply ||
      data.answer ||
      data.response ||
      data.message ||
      data.text ||
      "I couldn't produce an answer.";

    history.push({
      role: "assistant",
      content: answer
    });

    const bubble = addBubble("assistant", answer);

    addExtraContent(bubble, data);

    setStatus(getText("ready"));

    if (data.speak !== false) {
      await speakText(answer);
    }

  } catch (error) {
    console.error("Chat error:", error);

    addBubble(
      "assistant",
      error.message || "I can't connect to the AI service."
    );

    setStatus(getText("ready"));

  } finally {
    send.disabled = false;
    input?.focus();
  }
}

// =====================================================
// LANGUAGE INTERFACE
// =====================================================

function updateLanguageInterface() {
  if (input) {
    input.placeholder = getText("placeholder");
  }

  if (send) {
    send.textContent = getText("send");
  }

  if (statusEl) {
    statusEl.textContent = getText("ready");
  }
}

// =====================================================
// EVENT LISTENERS
// =====================================================

form?.addEventListener("submit", event => {
  event.preventDefault();

  sendMessage(input?.value);
});

languageSelect?.addEventListener("change", () => {
  updateLanguageInterface();
});

welcomeButton?.addEventListener("click", () => {
  const greeting =
    welcome?.textContent?.trim() ||
    "Kakoulou welcomes you.";

  speakText(greeting);
});

// =====================================================
// START APPLICATION
// =====================================================

updateLanguageInterface();

initializeFlexatar().catch(error => {
  console.error("Kakoulou startup error:", error);

  setAvatarStatus(
    `Kakoulou could not start: ${error.message}`
  );
});

window.addEventListener("beforeunload", () => {
  stopVoice();

  try {
    lipSync?.destroy();
  } catch (_) {}
});
