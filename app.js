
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
  word-break: normal !important;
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

.bubble.assistant p {
  margin: 0 0 13px !important;
}

.bubble.assistant a {
  color: #1769c2 !important;
}

.bubble.assistant ul,
.bubble.assistant ol {
  padding-left: 24px !important;
  margin: 10px 0 18px !important;
}

.bubble.assistant li {
  margin: 6px 0 !important;
}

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

.bubble.assistant .mobile-cell-label {
  color: #555 !important;
  font-weight: 700 !important;
}

.bubble.assistant .mobile-cell-value {
  color: #202123 !important;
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
  margin: 0 0 3px;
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
  background: #eeeeee;
}

.kakoulou-image-caption {
  display: block;
  padding: 8px;
  color: #444 !important;
  font-size: 12px;
  line-height: 1.4;
}

.kakoulou-sources {
  display: grid;
  gap: 9px;
  margin-top: 22px;
}

.kakoulou-source-card {
  display: block;
  padding: 12px 14px;
  border: 1px solid #dedede;
  border-radius: 10px;
  color: #1769c2 !important;
  text-decoration: none !important;
}

.speaker-button {
  margin-top: 12px;
  padding: 9px 14px;
  border: 1px solid #40cfc6;
  border-radius: 20px;
  background: #0d5264;
  color: white;
  cursor: pointer;
}

#flexatarCanvas {
  display: block;
  width: 100%;
  height: 100%;
}

#flexatarStatus {
  color: #bdefff;
}
`;

document.head.appendChild(visualStyles);

function getLanguage() {
  return languageSelect?.value || "el";
}

function getText(key) {
  return translations[getLanguage()]?.[key] || translations.el[key];
}

function updateLanguageInterface() {
  if (input) input.placeholder = getText("placeholder");
  if (send) send.textContent = getLanguage() === "el" ? "Αποστολή" : "Send";
  if (statusEl) statusEl.textContent = getText("ready");
}

languageSelect?.addEventListener("change", updateLanguageInterface);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function renderMarkdown(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(/```([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code}</code></pre>`
  );

  safe = safe.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  safe = safe.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  safe = safe.replace(/^# (.*)$/gm, "<h1>$1</h1>");
  safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  safe = safe.replace(/\*(.*?)\*/g, "<em>$1</em>");
  safe = safe.replace(/\n/g, "<br>");

  return safe;
}

function addBubble(role, text) {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${role}`;
  bubble.textContent = text;
  document.querySelector("#messages").appendChild(bubble);
  return bubble;
}

function addImageGallery(container, images) {
  if (!Array.isArray(images) || !images.length) return;

  const gallery = document.createElement("div");
  gallery.className = "kakoulou-image-gallery";

  const heading = document.createElement("div");
  heading.className = "kakoulou-gallery-title";
  heading.textContent = getText("images");
  gallery.appendChild(heading);

  images.slice(0, 8).forEach(item => {
    const url = typeof item === "string" ? item : item.url;
    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.className = "kakoulou-image-link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const img = document.createElement("img");
    img.src = url;
    img.alt = typeof item === "object" ? item.title || "Image" : "Image";
    img.loading = "lazy";

    link.appendChild(img);

    if (item.title) {
      const caption = document.createElement("span");
      caption.className = "kakoulou-image-caption";
      caption.textContent = item.title;
      link.appendChild(caption);
    }

    gallery.appendChild(link);
  });

  if (gallery.children.length > 1) container.appendChild(gallery);
}

function addSources(container, sources) {
  if (!Array.isArray(sources) || !sources.length) return;

  const section = document.createElement("div");
  section.className = "kakoulou-sources";

  const heading = document.createElement("div");
  heading.className = "kakoulou-sources-title";
  heading.textContent = getText("sources");
  section.appendChild(heading);

  sources.forEach(source => {
    const url = typeof source === "string" ? source : source.url;
    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.className = "kakoulou-source-card";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = typeof source === "object"
      ? source.title || url
      : url;

    section.appendChild(link);
  });

  if (section.children.length > 1) container.appendChild(section);
}

function stopVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  stopFlexatarLipSync();
  portrait?.classList.remove("is-speaking");
}

async function speakText(text) {
  stopVoice();

  try {
    const response = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language: getLanguage()
      })
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(error || "Voice service unavailable");
    }

    const audioBlob = await response.blob();
    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);
    currentAudio.preload = "auto";

    currentAudio.onplay = async () => {
      portrait?.classList.add("is-speaking");
      statusEl.textContent = "Kakoulou is speaking…";

      try {
        await startFlexatarLipSync(currentAudio);
      } catch (error) {
        console.warn("Flexatar lip-sync could not start:", error);
      }
    };

    currentAudio.onended = () => {
      stopFlexatarLipSync();
      stopVoice();
      statusEl.textContent = getText("ready");
    };

    currentAudio.onerror = () => {
      stopFlexatarLipSync();
      stopVoice();
      statusEl.textContent = "Voice playback failed.";
    };

    await currentAudio.play();

  } catch (error) {
    stopFlexatarLipSync();
    stopVoice();
    console.error("Voice error:", error);

    statusEl.textContent =
      /play|gesture|interact/i.test(error.message)
        ? "Tap the sound button to allow audio playback."
        : error.message;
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

const welcomeButton = document.querySelector("#speakWelcome");

if (welcomeButton) {
  welcomeButton.addEventListener("click", () => {
    speakText(
      "Η Ιωάννα Κακουλλου σας καλωσορίζει. " +
      "Πως μπορώ να σας βοηθήσω;"
    );
  });
}

window.addEventListener("load", () => {
  window.setTimeout(() => {
    if (!sessionStorage.getItem("kakoulouWelcomeAttempted")) {
      sessionStorage.setItem("kakoulouWelcomeAttempted", "1");
      speakText(
        "Η Ιωάννα Κακουλλου σας καλωσορίζει. " +
        "Πως μπορώ να σας βοηθήσω;"
      );
    }
  }, 1100);
});

async function submit(text = input.value) {
  text = text.trim();
  if (!text) return;

  stopVoice();

  if (welcome) welcome.hidden = true;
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

    pending.innerHTML = "";

    addImageGallery(pending, data.images);

    const answer = document.createElement("div");
    answer.className = "kakoulou-answer-text";
    answer.innerHTML = renderMarkdown(data.reply);
    pending.appendChild(answer);

    addSources(pending, data.sources);

    history.push({
      role: "assistant",
      content: data.reply
    });

    addSpeakerButton(pending, data.reply);
    statusEl.textContent = getText("ready");

    speakText(data.reply);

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

/* ================ FLEXATAR V2 ================= */

let flexatarRenderer = null;
let flexatarLipSync = null;
let flexatarPreprocessor = null;
let flexatarAudioContext = null;
let flexatarMediaSource = null;
let flexatarAudioDestination = null;
let flexatarReady = false;
let flexatarStarting = null;

async function fetchFlexatarAsset(file) {
  const response = await fetch(`/assets/${file}`);

  if (!response.ok) {
    throw new Error(
      `Could not load Flexatar asset ${file} (${response.status}).`
    );
  }

  return new Uint8Array(await response.arrayBuffer());
}

async function initFlexatar() {
  if (flexatarReady) return;
  if (flexatarStarting) return flexatarStarting;

  flexatarStarting = (async () => {
    const stage = document.querySelector("#flexatarCanvas");
    const status = document.querySelector("#flexatarStatus");

    if (!stage) {
      throw new Error("Flexatar canvas is missing from the page.");
    }

    if (status) {
      status.textContent = "Φορτώνεται η ζωντανή Κακουλού…";
    }

    const rendererModule = await import(
      "https://esm.sh/@flexatar/scene-runtime@0.3.1/scene-renderer"
    );

    const audioModule = await import(
      "https://esm.sh/@flexatar/scene-runtime@0.3.1/audio-engine"
    );

    const {
      SceneRendererSimplified,
      GpuContext
    } = rendererModule;

    const {
      createAudioTrackPreprocessor,
      createLipSyncWorkerClient
    } = audioModule;

    if (!SceneRendererSimplified || !GpuContext) {
      throw new Error("Flexatar renderer module is missing required exports.");
    }

    flexatarRenderer = new SceneRendererSimplified({
      gpuContext: new GpuContext()
    });

    flexatarRenderer.renderTo(stage);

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

    // Set the initial facial state before loading animation insertions.
    await flexatarRenderer.setAvatarEmotion(0);

    await flexatarRenderer.setInsertion(
      await fetchFlexatarAsset("animation-insertions.bundle.bin"),
      "2.00",
      {
        minIntervalMs: 7000,
        maxIntervalMs: 12000,
        baseHeadTiltWeight: 0
      }
    );

    const scene = flexatarRenderer.sceneResource?.scene;

    if (scene?.width && scene?.height) {
      stage.width = scene.width;
      stage.height = scene.height;
    }

    flexatarRenderer.renderTo(stage);

    flexatarRenderer.animationLoop(
      timeMs => flexatarRenderer.render(timeMs),
      { fps: 30 }
    ).start();

    flexatarLipSync = createLipSyncWorkerClient({
      nnPath: new URL("/models", window.location.origin).href,

      onSpeechState: state => {
        flexatarRenderer.driveAvatar({
          speechState: state.slice(0, 5)
        });

        const speaking = Number(state[5] ?? 0) >= 0.5;

        flexatarRenderer.setAvatarAnimationPattern(
          speaking ? "silent" : "lively"
        );
      },

      onError: error => {
        console.error("Flexatar lip-sync:", error);
      }
    });

    await flexatarLipSync.ready;

    flexatarPreprocessor = createAudioTrackPreprocessor({
      onChunk: chunk => flexatarLipSync.send(chunk),

      onError: error => {
        console.error("Flexatar audio preprocessor:", error);
      }
    });

    flexatarReady = true;

    if (status) {
      status.textContent = "Η Κακουλού είναι έτοιμη.";
    }
  })();

  try {
    await flexatarStarting;
  } finally {
    flexatarStarting = null;
  }
}

async function startFlexatarLipSync(audioElement) {
  await initFlexatar();

  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("Web Audio is not supported in this browser.");
  }

  if (!flexatarAudioContext) {
    flexatarAudioContext = new AudioContextClass();
  }

  if (flexatarAudioContext.state === "suspended") {
    await flexatarAudioContext.resume();
  }

  if (flexatarMediaSource) {
    try {
      flexatarMediaSource.disconnect();
    } catch (_) {}
  }

  flexatarMediaSource =
    flexatarAudioContext.createMediaElementSource(audioElement);

  flexatarAudioDestination =
    flexatarAudioContext.createMediaStreamDestination();

  flexatarMediaSource.connect(flexatarAudioContext.destination);
  flexatarMediaSource.connect(flexatarAudioDestination);

  await flexatarPreprocessor.start(
    flexatarAudioDestination.stream.getAudioTracks()[0]
  );

  const status = document.querySelector("#flexatarStatus");

  if (status) {
    status.textContent = "Η Κακουλού μιλάει…";
  }
}

async function stopFlexatarLipSync() {
  if (flexatarPreprocessor) {
    try {
      await flexatarPreprocessor.stop();
    } catch (_) {}
  }

  if (flexatarMediaSource) {
    try {
      flexatarMediaSource.disconnect();
    } catch (_) {}

    flexatarMediaSource = null;
  }

  if (flexatarAudioDestination) {
    flexatarAudioDestination.stream
      .getTracks()
      .forEach(track => track.stop());

    flexatarAudioDestination = null;
  }

  if (flexatarRenderer) {
    flexatarRenderer.setAvatarAnimationPattern("silent");
  }

  const status = document.querySelector("#flexatarStatus");

  if (status && flexatarReady) {
    status.textContent = "Η Κακουλού είναι έτοιμη.";
  }
}

window.addEventListener("DOMContentLoaded", () => {
  initFlexatar().catch(error => {
    console.error("Flexatar initialization failed:", error);

    const status = document.querySelector("#flexatarStatus");

    if (status) {
      status.textContent =
        `Η Κακουλού δεν φορτώθηκε: ${error.message}`;
    }
  });
});

updateLanguageInterface();
