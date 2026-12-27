
import {
  SceneRendererSimplified,
  GpuContext,
  readCollageContainer,
  writeCollageContainer
} from "@flexatar/scene-runtime/scene-renderer";

import {
  createAudioTrackPreprocessor,
  createLipSyncWorkerClient
} from "@flexatar/scene-runtime/audio-engine";

/* =====================================================
   KAKOULOU AI — APPLICATION
===================================================== */

const $ = selector => document.querySelector(selector);

const form = $("#composer");
const input = $("#message");
const send = $("#send");
const statusEl = $("#status");
const welcome = $("#welcome");
const languageSelect = $("#languageSelect");
const welcomeButton = $("#speakWelcome");

const messagesEl = $("#messages");
const canvas = $("#flexatarCanvas");
const avatarStatus = $("#flexatarStatus");

let history = [];
let currentAudio = null;
let currentAudioUrl = null;

const translations = {
  el: {
    thinking: "Η Κακουλού σκέφτεται…",
    ready: "Έτοιμη να σας βοηθήσω.",
    placeholder: "Ρωτήστε την Κακουλού...",
    error: "Δεν μπορώ να συνδεθώ με την υπηρεσία AI.",
    send: "Αποστολή",
    listen: "🔊 Ακούστε"
  },
  en: {
    thinking: "Kakoulou is thinking…",
    ready: "Ready to help you.",
    placeholder: "Ask Kakoulou...",
    error: "I cannot connect to the AI service.",
    send: "Send",
    listen: "🔊 Listen"
  },
  zh: {
    thinking: "卡库卢正在思考…",
    ready: "准备好帮助您。",
    placeholder: "向卡库卢提问...",
    error: "无法连接到人工智能服务。",
    send: "发送",
    listen: "🔊 收听"
  },
  ru: {
    thinking: "Какуло думает…",
    ready: "Готова помочь.",
    placeholder: "Спросите Какуло...",
    error: "Не удаётся подключиться к ИИ.",
    send: "Отправить",
    listen: "🔊 Слушать"
  },
  uk: {
    thinking: "Какуло думає…",
    ready: "Готова допомогти.",
    placeholder: "Запитайте Какуло...",
    error: "Не вдалося підключитися до ШІ.",
    send: "Надіслати",
    listen: "🔊 Слухати"
  },
  it: {
    thinking: "Kakoulou sta pensando…",
    ready: "Pronta ad aiutarti.",
    placeholder: "Chiedi a Kakoulou...",
    error: "Impossibile connettersi al servizio AI.",
    send: "Invia",
    listen: "🔊 Ascolta"
  },
  es: {
    thinking: "Kakoulou está pensando…",
    ready: "Lista para ayudarte.",
    placeholder: "Pregunta a Kakoulou...",
    error: "No se puede conectar al servicio de IA.",
    send: "Enviar",
    listen: "🔊 Escuchar"
  }
};

function language() {
  return languageSelect?.value || "el";
}

function tr(key) {
  return translations[language()]?.[key] || translations.el[key];
}

function updateLanguage() {
  if (input) input.placeholder = tr("placeholder");
  if (send) send.textContent = tr("send");
  if (statusEl) statusEl.textContent = tr("ready");
}

languageSelect?.addEventListener("change", updateLanguage);

/* =====================================================
   CHAT DISPLAY
===================================================== */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function markdown(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(/```([\s\S]*?)```/g,
    "<pre><code>$1</code></pre>");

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
  messagesEl.appendChild(bubble);
  return bubble;
}

function addSources(container, sources) {
  if (!Array.isArray(sources) || !sources.length) return;

  const section = document.createElement("div");
  section.style.marginTop = "18px";

  const heading = document.createElement("strong");
  heading.textContent = language() === "el"
    ? "Πηγές και αναφορές"
    : "Sources and references";

  section.appendChild(heading);

  sources.forEach(source => {
    const url = typeof source === "string" ? source : source.url;
    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.style.display = "block";
    link.style.marginTop = "9px";
    link.textContent =
      typeof source === "object" ? source.title || url : url;

    section.appendChild(link);
  });

  container.appendChild(section);
}

function addImages(container, images) {
  if (!Array.isArray(images) || !images.length) return;

  const gallery = document.createElement("div");
  gallery.style.display = "grid";
  gallery.style.gridTemplateColumns =
    "repeat(auto-fit,minmax(130px,1fr))";
  gallery.style.gap = "10px";
  gallery.style.marginBottom = "15px";

  images.slice(0, 8).forEach(item => {
    const url = typeof item === "string" ? item : item.url;
    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const img = document.createElement("img");
    img.src = url;
    img.alt = typeof item === "object" ? item.title || "Image" : "Image";
    img.loading = "lazy";
    img.style.width = "100%";
    img.style.aspectRatio = "4 / 3";
    img.style.objectFit = "cover";
    img.style.borderRadius = "10px";

    link.appendChild(img);
    gallery.appendChild(link);
  });

  if (gallery.children.length) container.appendChild(gallery);
}

/* =====================================================
   FLEXATAR SCENE CLEANUP

   Remove promotional scene elements while preserving
   the avatar slot and its animation system.
===================================================== */

let renderer = null;
let lipSync = null;
let preprocessor = null;
let audioContext = null;
let mediaSource = null;
let audioDestination = null;

let avatarReady = false;
let avatarInitialising = null;

const assetCache = new Map();

async function loadAsset(filename) {
  if (!assetCache.has(filename)) {
    const promise = fetch(`/assets/${filename}`)
      .then(async response => {
        if (!response.ok) {
          throw new Error(
            `Cannot load ${filename}: HTTP ${response.status}`
          );
        }

        return new Uint8Array(await response.arrayBuffer());
      })
      .catch(error => {
        assetCache.delete(filename);
        throw error;
      });

    assetCache.set(filename, promise);
  }

  return assetCache.get(filename);
}

function createCleanScene(sceneBytes) {
  const { manifest, files } =
    readCollageContainer(sceneBytes);

  if (!manifest?.scene) {
    throw new Error("The Flexatar scene manifest is missing.");
  }

  if (!Array.isArray(manifest.scene.avatars) ||
      manifest.scene.avatars.length !== 1) {
    throw new Error(
      "Expected exactly one animated avatar slot in the scene."
    );
  }

  /*
    The demo artwork consists of separate image elements.
    Remove those image elements, not the avatar slot.
  */
  manifest.scene.elements = [];

  /*
    Use a simple dark background behind Kakoulou.
  */
  manifest.scene.background = "#080808";

  /*
    Position and enlarge the existing avatar slot.
    Coordinates are relative to the scene dimensions.
  */
  for (const keyframe of manifest.scene.avatars[0].keyframes || []) {
    if (!keyframe.placement) {
      keyframe.placement = {};
    }

    keyframe.placement.center = {
      x: 0.50,
      y: 0.52
    };

    keyframe.placement.scale = 1.08;
  }

  /*
    Preserve the binary assets contained in the bundle.
    Only the scene manifest is changed.
  */
  const preservedFiles = Object.fromEntries(files);

  return writeCollageContainer(manifest, preservedFiles);
}

/* =====================================================
   FLEXATAR INITIALISATION
===================================================== */

async function initializeFlexatar() {
  if (avatarReady) return;
  if (avatarInitialising) return avatarInitialising;

  avatarInitialising = (async () => {
    if (!canvas) {
      throw new Error("Flexatar canvas not found in index.html.");
    }

    if (avatarStatus) {
      avatarStatus.textContent = "Preparing Kakoulou...";
    }

    const [sceneBytes, avatarBytes, calm, lively, silent, insertions] =
      await Promise.all([
        loadAsset("scene.bundle.bin"),
        loadAsset("kakoulou.p"),
        loadAsset("calm_pattern.bin"),
        loadAsset("lively_pattern.bin"),
        loadAsset("silent_pattern.bin"),
        loadAsset("animation-insertions.bundle.bin")
      ]);

    if (avatarStatus) {
      avatarStatus.textContent = "Creating Kakoulou's portrait...";
    }

    const cleanScene = createCleanScene(sceneBytes);

    renderer = new SceneRendererSimplified({
      gpuContext: new GpuContext()
    });

    renderer.renderTo(canvas);

    await renderer.setScene(cleanScene);

    renderer.addAnimationPattern("calm", calm);
    renderer.addAnimationPattern("lively", lively);
    renderer.addAnimationPattern("silent", silent);

    renderer.setAvatarAnimationPattern("silent");

    await renderer.setAvatar(avatarBytes);
    await renderer.setAvatarEmotion(0);

    await renderer.setInsertion(
      insertions,
      "2.00",
      {
        minIntervalMs: 7000,
        maxIntervalMs: 12000,
        baseHeadTiltWeight: 0
      }
    );

    const scene = renderer.sceneResource.scene;

    canvas.width = scene.width;
    canvas.height = scene.height;

    renderer.renderTo(canvas);

    renderer.animationLoop(
      timeMs => renderer.render(timeMs),
      { fps: 30 }
    ).start();

    /*
      Start the lip-sync worker.
    */
    lipSync = createLipSyncWorkerClient({
      nnPath: new URL("/models", window.location.origin).href,

      onSpeechState: state => {
        if (!renderer) return;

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

    preprocessor = createAudioTrackPreprocessor({
      onChunk: chunk => lipSync.send(chunk)
    });

    avatarReady = true;

    if (avatarStatus) {
      avatarStatus.textContent = "Η Κακουλού είναι έτοιμη.";
    }

    console.log("Kakoulou Flexatar is ready.");
  })();

  try {
    await avatarInitialising;
  } finally {
    avatarInitialising = null;
  }
}

/* =====================================================
   ELEVENLABS AUDIO AND LIP SYNC
===================================================== */

async function startLipSync(audioElement) {
  await initializeFlexatar();

  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("Web Audio is not supported.");
  }

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  if (mediaSource) {
    try {
      mediaSource.disconnect();
    } catch (_) {}
  }

  mediaSource =
    audioContext.createMediaElementSource(audioElement);

  audioDestination = audioContext.createMediaStreamDestination();

  mediaSource.connect(audioContext.destination);
  mediaSource.connect(audioDestination);

  await preprocessor.start(
    audioDestination.stream.getAudioTracks()[0]
  );
}

async function stopLipSync() {
  if (preprocessor) {
    try {
      await preprocessor.stop();
    } catch (_) {}
  }

  if (mediaSource) {
    try {
      mediaSource.disconnect();
    } catch (_) {}

    mediaSource = null;
  }

  if (audioDestination) {
    audioDestination.stream.getTracks().forEach(track => {
      track.stop();
    });

    audioDestination = null;
  }

  if (renderer && avatarReady) {
    renderer.setAvatarAnimationPattern("silent");
  }

  if (avatarStatus && avatarReady) {
    avatarStatus.textContent = "Η Κακουλού είναι έτοιμη.";
  }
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

  stopLipSync();
}

async function speakText(text) {
  stopVoice();

  try {
    const response = await fetch("/api/voice", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text,
        language: language()
      })
    });

    if (!response.ok) {
      throw new Error(
        `Voice service returned HTTP ${response.status}`
      );
    }

    const blob = await response.blob();

    currentAudioUrl = URL.createObjectURL(blob);
    currentAudio = new Audio(currentAudioUrl);
    currentAudio.preload = "auto";

    currentAudio.onplay = async () => {
      if (avatarStatus) {
        avatarStatus.textContent = "Η Κακουλού μιλάει…";
      }

      try {
        await startLipSync(currentAudio);
      } catch (error) {
        console.error("Lip-sync error:", error);
      }
    };

    currentAudio.onended = () => {
      stopLipSync();
      currentAudio = null;

      if (avatarStatus && avatarReady) {
        avatarStatus.textContent = "Η Κακουλού είναι έτοιμη.";
      }
    };

    currentAudio.onerror = () => {
      stopLipSync();
      currentAudio = null;
    };

    await currentAudio.play();

  } catch (error) {
    console.error("Voice error:", error);

    if (statusEl) {
      statusEl.textContent =
        "Tap the speaker button to enable audio, or check the voice service.";
    }
  }
}

/* =====================================================
   WELCOME MESSAGE
===================================================== */

welcomeButton?.addEventListener("click", () => {
  speakText(
    "Η Ιωάννα Κακουλλου σας καλωσορίζει. " +
    "Πως μπορώ να σας βοηθήσω;"
  );
});

/* =====================================================
   AI CHAT
===================================================== */

async function submitMessage(text) {
  text = String(text || "").trim();
  if (!text) return;

  stopVoice();

  if (welcome) welcome.hidden = true;

  input.value = "";

  history.push({
    role: "user",
    content: text
  });

  addBubble("user", text);

  send.disabled = true;
  statusEl.textContent = tr("thinking");

  const pending = addBubble("assistant", tr("thinking"));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: history,
        language: language()
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    const answerText =
      data.reply || data.message || data.answer || "";

    if (!answerText) {
      throw new Error("The AI returned an empty answer.");
    }

    pending.replaceChildren();

    addImages(pending, data.images);

    const answer = document.createElement("div");
    answer.innerHTML = markdown(answerText);
    pending.appendChild(answer);

    addSources(pending, data.sources);

    const speaker = document.createElement("button");
    speaker.type = "button";
    speaker.className = "speaker-button";
    speaker.textContent = tr("listen");
    speaker.addEventListener("click", () => {
      speakText(answerText);
    });

    pending.appendChild(speaker);

    history.push({
      role: "assistant",
      content: answerText
    });

    statusEl.textContent = tr("ready");

    speakText(answerText);

  } catch (error) {
    console.error("Chat error:", error);

    pending.textContent =
      `${tr("error")} ${error.message}`;

    statusEl.textContent = "Connection error.";

  } finally {
    send.disabled = false;
    input.focus();
  }
}

form?.addEventListener("submit", event => {
  event.preventDefault();
  submitMessage(input.value);
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    submitMessage(button.dataset.prompt);
  });
});

input?.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

/* =====================================================
   START APPLICATION
===================================================== */

updateLanguage();

initializeFlexatar().catch(error => {
  console.error("Kakoulou initialisation failed:", error);

  if (avatarStatus) {
    avatarStatus.textContent =
      `Σφάλμα φόρτωσης: ${error.message}`;
  }
});
