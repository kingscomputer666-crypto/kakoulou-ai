
import {
  SceneRendererSimplified,
  GpuContext
} from "@flexatar/scene-runtime/scene-renderer";

import {
  createAudioTrackPreprocessor,
  createLipSyncWorkerClient
} from "@flexatar/scene-runtime/audio-engine";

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
let flexatarRenderer = null;
let flexatarLipSync = null;
let flexatarPreprocessor = null;
let flexatarAudioContext = null;
let flexatarAudioSource = null;
let flexatarAudioDestination = null;
let flexatarReady = false;
let flexatarInitializing = false;

const translations = {
  el: {
    thinking: "Η Κακουλού σκέφτεται…",
    ready: "Έτοιμη",
    listen: "🔊 Ακούστε",
    placeholder: "Γράψτε την ερώτησή σας…",
    error: "Δεν μπορώ να συνδεθώ με την υπηρεσία AI.",
    images: "Φωτογραφίες και εικόνες",
    sources: "Πηγές και αναφορές"
  },
  en: {
    thinking: "Kakoulou is thinking…",
    ready: "Ready",
    listen: "🔊 Listen",
    placeholder: "Type your question…",
    error: "I can't connect to the AI service.",
    images: "Photos and images",
    sources: "Sources and references"
  },
  zh: {
    thinking: "卡库卢正在思考…",
    ready: "准备就绪",
    listen: "🔊 收听",
    placeholder: "请输入您的问题…",
    error: "无法连接到人工智能服务。",
    images: "照片和图片",
    sources: "来源和参考资料"
  },
  ru: {
    thinking: "Какуло думает…",
    ready: "Готово",
    listen: "🔊 Слушать",
    placeholder: "Введите ваш вопрос…",
    error: "Не удаётся подключиться к ИИ.",
    images: "Фотографии и изображения",
    sources: "Источники и ссылки"
  },
  uk: {
    thinking: "Какуло думає…",
    ready: "Готово",
    listen: "🔊 Слухати",
    placeholder: "Введіть своє запитання…",
    error: "Не вдалося підключитися до ШІ.",
    images: "Фотографії та зображення",
    sources: "Джерела та посилання"
  },
  it: {
    thinking: "Kakoulou sta pensando…",
    ready: "Pronto",
    listen: "🔊 Ascolta",
    placeholder: "Scrivi la tua domanda…",
    error: "Impossibile connettersi al servizio AI.",
    images: "Foto e immagini",
    sources: "Fonti e riferimenti"
  },
  es: {
    thinking: "Kakoulou está pensando…",
    ready: "Listo",
    listen: "🔊 Escuchar",
    placeholder: "Escribe tu pregunta…",
    error: "No se puede conectar al servicio de IA.",
    images: "Fotos e imágenes",
    sources: "Fuentes y referencias"
  }
};

const visualStyles = document.createElement("style");

visualStyles.textContent = `
.bubble.assistant {
  background: #ffffff !important;
  color: #202123 !important;
  border: 1px solid #e5e5e5 !important;
  border-radius: 17px !important;
  width: 100% !important;
  max-width: 100% !important;
  padding: 22px !important;
  box-shadow: 0 3px 12px rgba(0,0,0,.07) !important;
  line-height: 1.7 !important;
  overflow-wrap: break-word !important;
}
.bubble.assistant h1,
.bubble.assistant h2,
.bubble.assistant h3,
.bubble.assistant h4 {
  color: #171717 !important;
  line-height: 1.35 !important;
  margin: 20px 0 10px !important;
}
.bubble.assistant p,
.bubble.assistant li,
.bubble.assistant strong,
.bubble.assistant b,
.bubble.assistant em {
  color: #202123 !important;
}
.bubble.assistant p { margin: 0 0 13px !important; }
.bubble.assistant a { color: #1769c2 !important; }
.bubble.assistant ul,
.bubble.assistant ol {
  padding-left: 24px !important;
  margin: 10px 0 18px !important;
}
.bubble.assistant li { margin: 6px 0 !important; }
.bubble.assistant .table-scroll {
  width: 100% !important;
  overflow-x: auto !important;
  margin: 14px 0 !important;
}
.bubble.assistant table {
  width: 100% !important;
  border-collapse: collapse !important;
  background: white !important;
}
.bubble.assistant th {
  background: #f2f3f5 !important;
  color: #171717 !important;
  border: 1px solid #dedede !important;
  padding: 10px !important;
  text-align: left !important;
}
.bubble.assistant td {
  background: white !important;
  color: #202123 !important;
  border: 1px solid #dedede !important;
  padding: 10px !important;
  vertical-align: top !important;
}
.kakoulou-image-gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0 0 22px;
}
.kakoulou-gallery-title,
.kakoulou-sources-title {
  grid-column: 1 / -1;
  color: #222 !important;
  font-size: 16px;
  font-weight: 700;
}
.kakoulou-image-link {
  display: block;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #e5e5e5;
  border-radius: 12px;
  background: #f5f5f5;
  text-decoration: none !important;
}
.kakoulou-image-link img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}
.kakoulou-image-caption {
  display: block;
  padding: 8px;
  color: #444 !important;
  font-size: 12px;
}
.kakoulou-sources {
  display: grid;
  gap: 9px;
  margin-top: 22px;
}
.kakoulou-source-card {
  display: block;
  padding: 12px 14px;
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  background: #fafafa;
  color: #202123 !important;
  text-decoration: none !important;
}
.kakoulou-source-card strong {
  display: block;
  color: #1769c2 !important;
}
.kakoulou-avatar-stage {
  width: 100%;
  max-width: 520px;
  margin: 0 auto 18px;
  overflow: hidden;
  border-radius: 18px;
  background: #061b2b;
}
#kakoulouFlexatarCanvas {
  display: block;
  width: 100%;
  height: auto;
}
#kakoulouFlexatarStatus {
  text-align: center;
  color: #a9c5d5;
  font-size: 12px;
  padding: 7px;
}
`;

document.head.appendChild(visualStyles);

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

  text = text.replace(/```([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code}</code></pre>`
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

function addBubble(role, text) {
  const element = document.createElement("div");
  element.className = `bubble ${role}`;

  if (role === "assistant") {
    element.innerHTML = renderMarkdown(text);
  } else {
    element.textContent = text;
  }

  chat?.appendChild(element);

  if (chat) chat.scrollTop = chat.scrollHeight;

  return element;
}

function addExtraContent(element, data) {
  if (!element || !data) return;

  if (Array.isArray(data.images) && data.images.length) {
    const gallery = document.createElement("div");
    gallery.className = "kakoulou-image-gallery";

    const title = document.createElement("div");
    title.className = "kakoulou-gallery-title";
    title.textContent = getText("images");
    gallery.appendChild(title);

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
      image.alt = item.title || "Image";
      image.loading = "lazy";

      link.appendChild(image);

      const caption = document.createElement("span");
      caption.className = "kakoulou-image-caption";
      caption.textContent = item.title || "";

      link.appendChild(caption);
      gallery.appendChild(link);
    });

    element.appendChild(gallery);
  }

  if (Array.isArray(data.sources) && data.sources.length) {
    const sources = document.createElement("div");
    sources.className = "kakoulou-sources";

    const title = document.createElement("div");
    title.className = "kakoulou-sources-title";
    title.textContent = getText("sources");
    sources.appendChild(title);

    data.sources.slice(0, 10).forEach(item => {
      const url = typeof item === "string" ? item : item.url;
      if (!url) return;

      const link = document.createElement("a");
      link.className = "kakoulou-source-card";
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const strong = document.createElement("strong");
      strong.textContent = item.title || url;

      const small = document.createElement("small");
      small.textContent = url;

      link.append(strong, small);
      sources.appendChild(link);
    });

    element.appendChild(sources);
  }
}

function ensureFlexatarPanel() {
  if (document.querySelector("#kakoulouFlexatarPanel")) return;

  const panel = document.createElement("section");
  panel.id = "kakoulouFlexatarPanel";
  panel.className = "kakoulou-avatar-stage";

  panel.innerHTML = `
    <canvas id="kakoulouFlexatarCanvas"
      aria-label="Kakoulou animated avatar"></canvas>
    <div id="kakoulouFlexatarStatus" role="status">
      Loading Kakoulou…
    </div>
  `;

  if (portrait?.parentNode) {
    portrait.parentNode.insertBefore(panel, portrait.nextSibling);
  } else {
    document.body.prepend(panel);
  }
}

function setFlexatarStatus(message) {
  const element = document.querySelector("#kakoulouFlexatarStatus");
  if (element) element.textContent = message;
}

async function fetchFlexatarAsset(name) {
  const response = await fetch(`/assets/${name}`);

  if (!response.ok) {
    throw new Error(`Could not load ${name}: HTTP ${response.status}`);
  }

  return new Uint8Array(await response.arrayBuffer());
}

async function initializeFlexatar() {
  if (flexatarReady || flexatarInitializing) return;

  flexatarInitializing = true;
  ensureFlexatarPanel();

  try {
    setFlexatarStatus("Loading Kakoulou's avatar…");

    const canvas = document.querySelector("#kakoulouFlexatarCanvas");
    if (!canvas) throw new Error("Avatar canvas is missing.");

    const gpuContext = new GpuContext();

    flexatarRenderer = new SceneRendererSimplified({ gpuContext });
    flexatarRenderer.renderTo(canvas);

    await flexatarRenderer.setScene(
      await fetchFlexatarAsset("scene.bundle.bin")
    );

    for (const pattern of ["calm", "lively", "silent"]) {
      flexatarRenderer.addAnimationPattern(
        pattern,
        await fetchFlexatarAsset(`${pattern}_pattern.bin`)
      );
    }

    flexatarRenderer.setAvatarAnimationPattern("silent");

    await flexatarRenderer.setAvatar(
      await fetchFlexatarAsset("kakoulou.p")
    );

    await flexatarRenderer.setInsertion(
      await fetchFlexatarAsset("animation-insertions.bundle.bin"),
      "2.00",
      {
        minIntervalMs: 7000,
        maxIntervalMs: 12000,
        baseHeadTiltWeight: 0
      }
    );

    canvas.width = flexatarRenderer.sceneResource.scene.width;
    canvas.height = flexatarRenderer.sceneResource.scene.height;

    flexatarRenderer.renderTo(canvas);

    flexatarRenderer.animationLoop(
      timeMs => flexatarRenderer.render(timeMs),
      { fps: 30 }
    ).start();

    flexatarReady = true;
    setFlexatarStatus("Kakoulou is ready.");

    await initializeFlexatarLipSync();
  } catch (error) {
    console.error("Flexatar initialization failed:", error);
    setFlexatarStatus(`Avatar error: ${error.message}`);
  } finally {
    flexatarInitializing = false;
  }
}

async function initializeFlexatarLipSync() {
  if (!flexatarReady || flexatarLipSync) return;

  try {
    flexatarLipSync = createLipSyncWorkerClient({
      nnPath: new URL("/models", window.location.origin).href,
      onSpeechState: state => {
        if (!flexatarRenderer) return;

        flexatarRenderer.driveAvatar({
          speechState: state.slice(0, 5)
        });

        const speaking = Number(state[5] ?? 0) >= 0.5;

        flexatarRenderer.setAvatarAnimationPattern(
          speaking ? "silent" : "lively"
        );
      },
      onError: error => {
        console.error("Flexatar lip-sync error:", error);
      }
    });

    await flexatarLipSync.ready;

    flexatarPreprocessor = createAudioTrackPreprocessor({
      onChunk: chunk => flexatarLipSync?.send(chunk),
      onError: error => console.error("Audio preprocessing error:", error)
    });

    setFlexatarStatus("Kakoulou is ready to speak.");
  } catch (error) {
    console.error("Lip-sync initialization failed:", error);
    setFlexatarStatus("Kakoulou is ready; lip-sync could not initialize.");
  }
}

async function connectAudioToAvatar(audioElement) {
  if (!flexatarReady || !flexatarPreprocessor || !audioElement) return;

  try {
    if (!flexatarAudioContext) {
      flexatarAudioContext = new AudioContext();
      flexatarAudioDestination =
        flexatarAudioContext.createMediaStreamDestination();

      flexatarAudioSource =
        flexatarAudioContext.createMediaElementSource(audioElement);

      flexatarAudioSource.connect(flexatarAudioDestination);
      flexatarAudioSource.connect(flexatarAudioContext.destination);

      await flexatarPreprocessor.start(
        flexatarAudioDestination.stream.getAudioTracks()[0]
      );
    } else {
      const source = flexatarAudioContext.createMediaElementSource(audioElement);
      source.connect(flexatarAudioDestination);
      source.connect(flexatarAudioContext.destination);
    }

    if (flexatarAudioContext.state === "suspended") {
      await flexatarAudioContext.resume();
    }
  } catch (error) {
    console.warn("Could not connect audio to avatar:", error);
  }
}

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  if (portrait) portrait.classList.remove("is-speaking");

  if (flexatarRenderer) {
    flexatarRenderer.setAvatarAnimationPattern("silent");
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
    currentAudio.crossOrigin = "anonymous";

    currentAudio.onplay = async () => {
      if (portrait) portrait.classList.add("is-speaking");
      setStatus("Kakoulou is speaking…");

      if (flexatarReady) {
        await connectAudioToAvatar(currentAudio);
      }
    };

    currentAudio.onended = () => {
      stopVoice();
      setStatus(getText("ready"));
    };

    currentAudio.onerror = () => {
      stopVoice();
      setStatus("Voice playback failed.");
    };

    await currentAudio.play();
  } catch (error) {
    console.error("Voice error:", error);
    setStatus(error.message || "Voice playback failed.");
  }
}

function stopFlexatar() {
  try {
    flexatarPreprocessor?.stop();
    flexatarLipSync?.destroy();
    flexatarAudioContext?.close();
  } catch (error) {
    console.warn(error);
  }
}

function updateLanguageInterface() {
  if (input) input.placeholder = getText("placeholder");
  if (send) send.textContent = getText("listen");
}

async function sendMessage(message) {
  const question = String(message || "").trim();
  if (!question) return;

  addBubble("user", question);
  history.push({ role: "user", content: question });

  input.value = "";
  send.disabled = true;
  setStatus(getText("thinking"));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: question,
        history,
        language: getLanguage()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || getText("error"));
    }

    const answer =
      data.reply ||
      data.answer ||
      data.response ||
      data.message ||
      data.text ||
      "I couldn't produce an answer.";

    history.push({ role: "assistant", content: answer });

    const bubble = addBubble("assistant", answer);
    addExtraContent(bubble, data);

    setStatus(getText("ready"));

    if (data.speak !== false) {
      await speakText(answer);
    }
  } catch (error) {
    console.error("Chat error:", error);
    addBubble("assistant", error.message || getText("error"));
    setStatus(getText("ready"));
  } finally {
    send.disabled = false;
    input?.focus();
  }
}

form?.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input?.value);
});

languageSelect?.addEventListener("change", updateLanguageInterface);

document.querySelector("#speakWelcome")?.addEventListener("click", () => {
  const greeting =
    welcome?.textContent?.trim() ||
    "Kakoulou welcomes you.";

  speakText(greeting);
});

window.addEventListener("beforeunload", () => {
  stopVoice();
  stopFlexatar();
});

updateLanguageInterface();
ensureFlexatarPanel();

initializeFlexatar().catch(error => {
  console.error(error);
  setFlexatarStatus("Kakoulou avatar could not start.");
});
