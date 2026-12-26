
const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const chat = document.querySelector("#messages");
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
  border: 1px solid #e5e5e5;
  border-radius: 10px;
  background: #fafafa;
  color: #202123 !important;
  text-decoration: none !important;
}

.kakoulou-source-card strong {
  display: block;
  color: #1769c2 !important;
  font-size: 14px;
}

.kakoulou-source-card small {
  display: block;
  margin-top: 4px;
  color: #666 !important;
  overflow-wrap: anywhere;
}

.bubble.assistant pre {
  overflow-x: auto !important;
  padding: 14px !important;
  border-radius: 9px !important;
  background: #f2f2f2 !important;
  color: #111 !important;
}

.bubble.assistant code {
  background: #eeeeee !important;
  color: #222 !important;
  padding: 2px 5px !important;
}

.bubble.assistant .speaker-button {
  background: #f1f3f5 !important;
  color: #222 !important;
  border: 1px solid #ddd !important;
}

@media (max-width: 650px) {
  .bubble.assistant {
    padding: 16px !important;
  }

  .bubble.assistant .table-scroll {
    overflow: visible !important;
  }

  .bubble.assistant table,
  .bubble.assistant thead,
  .bubble.assistant tbody,
  .bubble.assistant tr,
  .bubble.assistant th,
  .bubble.assistant td {
    display: block !important;
    width: 100% !important;
    min-width: 0 !important;
  }

  .bubble.assistant thead {
    display: none !important;
  }

  .bubble.assistant tr {
    margin-bottom: 12px !important;
    padding: 8px 11px !important;
    border: 1px solid #ddd !important;
    border-radius: 10px !important;
    background: white !important;
  }

  .bubble.assistant td {
    display: grid !important;
    grid-template-columns: minmax(85px, 32%) minmax(0, 1fr) !important;
    gap: 9px !important;
    padding: 9px 0 !important;
    border: 0 !important;
    border-bottom: 1px solid #eee !important;
    background: transparent !important;
  }

  .bubble.assistant td:last-child {
    border-bottom: 0 !important;
  }

  .bubble.assistant .mobile-cell-label,
  .bubble.assistant .mobile-cell-value {
    display: block !important;
    min-width: 0 !important;
  }

  .kakoulou-image-gallery {
    gap: 7px;
  }

  .kakoulou-image-caption {
    font-size: 11px;
  }
}

@media (max-width: 380px) {
  .bubble.assistant td {
    grid-template-columns: 1fr !important;
    gap: 3px !important;
  }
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
  input.placeholder = getText("placeholder");
  statusEl.textContent = getText("ready");

  document.querySelectorAll(".speaker-button").forEach(button => {
    button.textContent = getText("listen");
  });
}

languageSelect?.addEventListener("change", updateLanguageInterface);

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function renderInline(value) {
  let text = escapeHTML(value);

  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");

  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_, label, url) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
  );

  text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__(.+?)__/g, "<strong>$1</strong>");
  text = text.replace(/\*(.+?)\*/g, "<em>$1</em>");
  text = text.replace(/_(.+?)_/g, "<em>$1</em>");

  return text;
}

function getTableCells(line) {
  let value = line.trim();

  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);

  return value.split("|").map(cell => cell.trim());
}

function isTableDivider(line) {
  return getTableCells(line).every(cell =>
    /^:?-{3,}:?$/.test(cell.replace(/\s/g, ""))
  );
}

function isTableRow(line) {
  return line.includes("|") && getTableCells(line).length >= 2;
}

function renderTable(headerLine, bodyLines) {
  const headers = getTableCells(headerLine);
  const rows = bodyLines.map(getTableCells);

  let html = '<div class="table-scroll"><table class="responsive-table">';
  html += "<thead><tr>";

  headers.forEach(header => {
    html += `<th>${renderInline(header)}</th>`;
  });

  html += "</tr></thead><tbody>";

  rows.forEach(row => {
    html += "<tr>";

    headers.forEach((header, cellIndex) => {
      const value = row[cellIndex] || "";

      html += `
        <td data-label="${escapeHTML(header)}">
          <span class="mobile-cell-label">${renderInline(header)}</span>
          <span class="mobile-cell-value">${renderInline(value)}</span>
        </td>`;
    });

    html += "</tr>";
  });

  html += "</tbody></table></div>";

  return html;
}

function renderMarkdown(value) {
  const lines = String(value).replace(/\r\n/g, "\n").split("\n");
  const output = [];

  let index = 0;
  let listType = null;

  function closeList() {
    if (listType) {
      output.push(`</${listType}>`);
      listType = null;
    }
  }

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      closeList();
      index++;
      continue;
    }

    if (
      index + 1 < lines.length &&
      isTableRow(line) &&
      isTableDivider(lines[index + 1])
    ) {
      closeList();

      const header = line;
      index += 2;

      const body = [];

      while (index < lines.length && isTableRow(lines[index])) {
        body.push(lines[index]);
        index++;
      }

      output.push(renderTable(header, body));
      continue;
    }

    if (/^```/.test(line.trim())) {
      closeList();

      index++;
      const codeLines = [];

      while (
        index < lines.length &&
        !/^```/.test(lines[index].trim())
      ) {
        codeLines.push(lines[index]);
        index++;
      }

      if (index < lines.length) index++;

      output.push(
        `<pre><code>${escapeHTML(codeLines.join("\n"))}</code></pre>`
      );
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;
      output.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      index++;
      continue;
    }

    if (/^[-*_]{3,}\s*$/.test(line.trim())) {
      closeList();
      output.push("<hr>");
      index++;
      continue;
    }

    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (unordered || ordered) {
      const nextType = unordered ? "ul" : "ol";

      if (listType !== nextType) {
        closeList();
        listType = nextType;
        output.push(`<${listType}>`);
      }

      output.push(`<li>${renderInline((unordered || ordered)[1])}</li>`);
      index++;
      continue;
    }

    closeList();

    const paragraphLines = [line.trim()];
    index++;

    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(#{1,4})\s+/.test(lines[index]) &&
      !/^```/.test(lines[index].trim()) &&
      !/^\s*[-*+]\s+/.test(lines[index]) &&
      !/^\s*\d+[.)]\s+/.test(lines[index]) &&
      !/^[-*_]{3,}\s*$/.test(lines[index].trim())
    ) {
      paragraphLines.push(lines[index].trim());
      index++;
    }

    output.push(`<p>${paragraphLines.map(renderInline).join("<br>")}</p>`);
  }

  closeList();

  return output.join("");
}

function addMessage(role, content) {
  const bubble = document.createElement("div");
  bubble.className = `bubble ${role}`;

  if (role === "assistant") {
    bubble.innerHTML = renderMarkdown(content);
  } else {
    bubble.textContent = content;
  }

  chat.appendChild(bubble);
  chat.scrollTop = chat.scrollHeight;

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

  images.forEach(item => {
    const url = typeof item === "string" ? item : item.url;
    const caption = typeof item === "string" ? "" : item.title || "";

    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.className = "kakoulou-image-link";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const img = document.createElement("img");
    img.src = url;
    img.alt = caption || "Kakoulou AI image";
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";

    img.onerror = () => {
      link.remove();
    };

    link.appendChild(img);

    if (caption) {
      const label = document.createElement("span");
      label.className = "kakoulou-image-caption";
      label.textContent = caption;
      link.appendChild(label);
    }

    gallery.appendChild(link);
  });

  if (gallery.querySelector("a")) {
    container.appendChild(gallery);
  }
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
    const title = typeof source === "string"
      ? source
      : source.title || source.url;

    if (!url || !/^https?:\/\//i.test(url)) return;

    const link = document.createElement("a");
    link.className = "kakoulou-source-card";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const strong = document.createElement("strong");
    strong.textContent = title;

    const small = document.createElement("small");
    small.textContent = url;

    link.append(strong, small);
    section.appendChild(link);
  });

  if (section.querySelector("a")) {
    container.appendChild(section);
  }
}

function stopCurrentAudio() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.src = "";
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  stopFlexatarLipSync().catch(console.error);

  portrait?.classList.remove("is-speaking");
}

async function speakText(text, button = null) {
  if (!text) return;

  stopCurrentAudio();

  const originalLabel = button?.textContent;

  try {
    if (button) button.disabled = true;

    const response = await fetch("/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        language: getLanguage()
      })
    });

    if (!response.ok) {
      throw new Error(`Voice request failed: ${response.status}`);
    }

    const audioBlob = await response.blob();

    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);

    currentAudio.addEventListener("play", async () => {
      portrait?.classList.add("is-speaking");

      try {
        await startFlexatarLipSync(currentAudio);
      } catch (error) {
        console.warn("Lip-sync unavailable:", error);
        const avatarStatus = document.querySelector("#flexatarStatus");
        if (avatarStatus) {
          avatarStatus.textContent = "Audio is playing; lip-sync is unavailable.";
        }
      }
    });

    currentAudio.addEventListener("ended", () => {
      portrait?.classList.remove("is-speaking");
      stopFlexatarLipSync().catch(console.error);

      if (button) {
        button.disabled = false;
        button.textContent = originalLabel || getText("listen");
      }
    });

    currentAudio.addEventListener("error", () => {
      portrait?.classList.remove("is-speaking");
      stopFlexatarLipSync().catch(console.error);

      if (button) {
        button.disabled = false;
        button.textContent = originalLabel || getText("listen");
      }
    });

    await currentAudio.play();

  } catch (error) {
    console.error("Speech error:", error);
    statusEl.textContent = "Voice playback failed. Tap to try again.";

    if (button) {
      button.disabled = false;
      button.textContent = originalLabel || getText("listen");
    }
  }
}

function addSpeechButton(container, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "speaker-button";
  button.textContent = getText("listen");

  button.addEventListener("click", () => {
    speakText(text, button);
  });

  container.appendChild(button);
}

async function sendMessage(message) {
  const cleanMessage = message.trim();

  if (!cleanMessage) return;

  addMessage("user", cleanMessage);

  input.value = "";
  send.disabled = true;
  statusEl.textContent = getText("thinking");

  const thinkingBubble = addMessage("assistant", "…");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: cleanMessage,
        history,
        language: getLanguage()
      })
    });

    if (!response.ok) {
      throw new Error(`Chat request failed: ${response.status}`);
    }

    const data = await response.json();

    thinkingBubble.remove();

    const answer = data.answer || data.response || data.text ||
      getText("error");

    const assistantBubble = addMessage("assistant", answer);

    addImageGallery(assistantBubble, data.images);
    addSources(assistantBubble, data.sources);

    addSpeechButton(assistantBubble, answer);

    history.push(
      { role: "user", content: cleanMessage },
      { role: "assistant", content: answer }
    );

    if (history.length > 20) {
      history = history.slice(-20);
    }

    statusEl.textContent = getText("ready");

  } catch (error) {
    console.error(error);
    thinkingBubble.remove();
    addMessage("assistant", getText("error"));
    statusEl.textContent = "Connection error. Please try again.";
  } finally {
    send.disabled = false;
    input.focus();
  }
}

form?.addEventListener("submit", event => {
  event.preventDefault();
  sendMessage(input.value);
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || "";
    input.focus();
    form.requestSubmit();
  });
});

document.querySelector("#speakWelcome")?.addEventListener("click", async () => {
  const language = getLanguage();

  const greetings = {
    el: "Γεια σας! Είμαι η Κακουλού. Καλώς ήρθατε! Πώς μπορώ να σας βοηθήσω σήμερα;",
    en: "Hello! I am Kakoulou. Welcome! How can I help you today?",
    zh: "你好！我是卡库卢。欢迎！今天我能为您做些什么？",
    ru: "Здравствуйте! Я Какуло. Добро пожаловать! Чем я могу вам помочь сегодня?",
    uk: "Вітаю! Я Какулу. Ласкаво просимо! Чим я можу вам допомогти сьогодні?",
    it: "Ciao! Sono Kakoulou. Benvenuti! Come posso aiutarvi oggi?",
    es: "¡Hola! Soy Kakoulou. ¡Bienvenidos! ¿Cómo puedo ayudarte hoy?"
  };

  await speakText(greetings[language] || greetings.el);
});


// ------------------------------------------------------
// FLEXATAR V2 LIVE AVATAR AND LIP-SYNC
// ------------------------------------------------------

let flexatarRenderer = null;
let flexatarLipSync = null;
let flexatarPreprocessor = null;
let flexatarAudioContext = null;
let flexatarMediaSource = null;
let flexatarAudioDestination = null;
let flexatarReady = false;
let flexatarStarting = null;

const stage = document.querySelector("#flexatarCanvas");

async function fetchFlexatarAsset(filename) {
  const response = await fetch(`/assets/${filename}`);

  if (!response.ok) {
    throw new Error(`Could not load Flexatar asset: ${filename}`);
  }

  return response.arrayBuffer();
}

async function initFlexatar() {
  if (flexatarReady) return;
  if (flexatarStarting) return flexatarStarting;

  flexatarStarting = (async () => {
    const status = document.querySelector("#flexatarStatus");

    if (!stage) {
      throw new Error("Flexatar canvas was not found.");
    }

    status.textContent = "Loading Kakoulou's live avatar…";

    const [
      rendererModule,
      audioModule
    ] = await Promise.all([
      import("https://esm.sh/@flexatar/scene-runtime@0.2.0/scene-renderer"),
      import("https://esm.sh/@flexatar/scene-runtime@0.2.0/audio-engine")
    ]);

    const {
      SceneRendererSimplified,
      GpuContext
    } = rendererModule;

    const {
      createAudioTrackPreprocessor,
      createLipSyncWorkerClient
    } = audioModule;

    const gpuContext = new GpuContext(stage);

    flexatarRenderer = new SceneRendererSimplified(gpuContext);

    await flexatarRenderer.loadScene(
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

    stage.width = flexatarRenderer.sceneResource.scene.width;
    stage.height = flexatarRenderer.sceneResource.scene.height;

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
      onError: error => console.error("Flexatar audio preprocessor:", error)
    });

    flexatarReady = true;
    status.textContent = "Kakoulou's live avatar is ready.";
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

  document.querySelector("#flexatarStatus").textContent =
    "Kakoulou is speaking — live lip-sync active.";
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
    status.textContent = "Kakoulou is ready.";
  }
}

window.addEventListener("DOMContentLoaded", () => {
  initFlexatar().catch(error => {
    console.error("Flexatar initialization failed:", error);

    const status = document.querySelector("#flexatarStatus");

    if (status) {
      status.textContent =
        "Live avatar could not load. Check the Flexatar assets and refresh the page.";
    }
  });
});

updateLanguageInterface();
