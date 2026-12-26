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
      output.push(listType === "ul" ? "</ul>" : "</ol>");
      listType = null;
    }
  }

  while (index < lines.length) {
    const line = lines[index];

    if (/^\s*```/.test(line)) {
      closeList();

      const codeLines = [];
      index++;

      while (index < lines.length && !/^\s*```/.test(lines[index])) {
        codeLines.push(lines[index]);
        index++;
      }

      output.push(
        `<pre><code>${escapeHTML(codeLines.join("\n"))}</code></pre>`
      );

      index++;
      continue;
    }

    if (
      index + 1 < lines.length &&
      isTableRow(line) &&
      isTableDivider(lines[index + 1])
    ) {
      closeList();

      const bodyLines = [];
      index += 2;

      while (
        index < lines.length &&
        isTableRow(lines[index]) &&
        lines[index].trim()
      ) {
        bodyLines.push(lines[index]);
        index++;
      }

      output.push(renderTable(line, bodyLines));
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;

      output.push(
        `<h${level}>${renderInline(heading[2])}</h${level}>`
      );

      index++;
      continue;
    }

    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
      closeList();
      output.push("<hr>");
      index++;
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      closeList();

      output.push(
        `<blockquote>${renderInline(line.replace(/^\s*>\s?/, ""))}</blockquote>`
      );

      index++;
      continue;
    }

    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (unordered || ordered) {
      const type = unordered ? "ul" : "ol";

      if (listType !== type) {
        closeList();
        output.push(type === "ul" ? "<ul>" : "<ol>");
        listType = type;
      }

      output.push(
        `<li>${renderInline((unordered || ordered)[1])}</li>`
      );

      index++;
      continue;
    }

    closeList();

    if (line.trim()) {
      output.push(`<p>${renderInline(line)}</p>`);
    }

    index++;
  }

  closeList();
  return output.join("\n");
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);

    if (!["https:", "http:"].includes(url.protocol)) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function addImageGallery(element, images) {
  if (!Array.isArray(images) || images.length === 0) return;

  const validImages = [];
  const seen = new Set();

  images.forEach(item => {
    const rawUrl = typeof item === "string" ? item : item?.url;
    const url = safeHttpUrl(rawUrl || "");

    if (!url || seen.has(url)) return;

    seen.add(url);

    validImages.push({
      url,
      description: String(item?.description || "").slice(0, 200)
    });
  });

  if (!validImages.length) return;

  const gallery = document.createElement("div");
  gallery.className = "kakoulou-image-gallery";

  const heading = document.createElement("div");
  heading.className = "kakoulou-gallery-title";
  heading.textContent = getText("images");
  gallery.appendChild(heading);

  validImages.slice(0, 8).forEach(item => {
    const link = document.createElement("a");
    link.className = "kakoulou-image-link";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const image = document.createElement("img");
    image.src = item.url;
    image.alt = item.description || "Search result image";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    image.onerror = () => {
      link.remove();

      if (!gallery.querySelector(".kakoulou-image-link")) {
        gallery.remove();
      }
    };

    link.appendChild(image);

    if (item.description) {
      const caption = document.createElement("span");
      caption.className = "kakoulou-image-caption";
      caption.textContent = item.description;
      link.appendChild(caption);
    }

    gallery.appendChild(link);
  });

  if (gallery.querySelector(".kakoulou-image-link")) {
    element.appendChild(gallery);
  }
}

function addSources(element, sources) {
  if (!Array.isArray(sources) || !sources.length) return;

  const validSources = sources
    .map(source => ({
      title: String(source.title || source.url || "Source"),
      url: safeHttpUrl(source.url || "")
    }))
    .filter(source => source.url)
    .filter((source, index, array) =>
      array.findIndex(other => other.url === source.url) === index
    )
    .slice(0, 6);

  if (!validSources.length) return;

  const container = document.createElement("div");
  container.className = "kakoulou-sources";

  const heading = document.createElement("div");
  heading.className = "kakoulou-sources-title";
  heading.textContent = getText("sources");
  container.appendChild(heading);

  validSources.forEach(source => {
    const link = document.createElement("a");
    link.className = "kakoulou-source-card";
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    const title = document.createElement("strong");
    title.textContent = source.title;

    const url = document.createElement("small");
    url.textContent = new URL(source.url).hostname;

    link.appendChild(title);
    link.appendChild(url);
    container.appendChild(link);
  });

  element.appendChild(container);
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


/* ================= LIVEAVATAR LITE VIDEO =================
   Connects the browser to the LiveKit video room returned by
   /api/liveavatar/session.
   The backend must separately send PCM 24 kHz audio to the
   LiveAvatar WebSocket for lip-sync.
=========================================================== */

let liveAvatarRoom = null;
let liveAvatarVideo = null;
let liveAvatarConnectButton = null;
let liveAvatarStatus = null;
let liveAvatarConnected = false;

function createLiveAvatarPanel() {
  if (document.querySelector("#kakoulouLiveAvatarPanel")) return;

  const panel = document.createElement("section");
  panel.id = "kakoulouLiveAvatarPanel";

  panel.innerHTML = `
    <div class="kakoulou-avatar-heading">
      <div>
        <strong>Kakoulou Live Avatar</strong>
        <div id="kakoulouLiveAvatarStatus" role="status">
          Video avatar is disconnected
        </div>
      </div>
      <button type="button" id="kakoulouLiveAvatarConnect">
        Connect avatar
      </button>
    </div>

    <div class="kakoulou-avatar-screen" id="kakoulouAvatarScreen">
      <div class="kakoulou-avatar-placeholder">
        Your live Kakoulou avatar will appear here.
      </div>
    </div>
  `;

  const styles = document.createElement("style");

  styles.textContent = `
    #kakoulouLiveAvatarPanel {
      width: 100%;
      margin: 16px 0;
      padding: 14px;
      background: #071e2d;
      border: 1px solid #17435a;
      border-radius: 16px;
      color: #fff;
      box-sizing: border-box;
    }

    .kakoulou-avatar-heading {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 12px;
    }

    .kakoulou-avatar-heading strong {
      font-size: 16px;
      color: #fff;
    }

    #kakoulouLiveAvatarStatus {
      font-size: 12px;
      color: #b8d0dc;
      margin-top: 4px;
    }

    #kakoulouLiveAvatarConnect {
      border: 0;
      border-radius: 9px;
      padding: 10px 14px;
      background: #12a6a6;
      color: #fff;
      font-weight: 700;
      cursor: pointer;
    }

    #kakoulouLiveAvatarConnect:disabled {
      opacity: .6;
      cursor: wait;
    }

    .kakoulou-avatar-screen {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      min-height: 180px;
      max-height: 520px;
      overflow: hidden;
      border-radius: 12px;
      background: #03111b;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .kakoulou-avatar-screen video {
      width: 100%;
      height: 100%;
      object-fit: contain;
      background: #03111b;
    }

    .kakoulou-avatar-placeholder {
      padding: 20px;
      text-align: center;
      color: #a9c2ce;
      font-size: 14px;
    }

    @media (max-width: 480px) {
      .kakoulou-avatar-heading {
        align-items: flex-start;
        flex-direction: column;
      }

      .kakoulou-avatar-heading button {
        width: 100%;
      }
    }
  `;

  document.head.appendChild(styles);

  if (portrait?.parentElement) {
    portrait.insertAdjacentElement("afterend", panel);
  } else if (chat?.parentElement) {
    chat.parentElement.insertBefore(panel, chat);
  } else {
    document.body.prepend(panel);
  }

  liveAvatarConnectButton =
    panel.querySelector("#kakoulouLiveAvatarConnect");

  liveAvatarStatus =
    panel.querySelector("#kakoulouLiveAvatarStatus");

  liveAvatarConnectButton.addEventListener(
    "click",
    toggleLiveAvatar
  );
}

function setLiveAvatarStatus(message) {
  if (liveAvatarStatus) {
    liveAvatarStatus.textContent = message;
  }
}

function getLiveAvatarPayload(data) {
  return data?.data && typeof data.data === "object"
    ? data.data
    : data;
}

async function connectLiveAvatar() {
  if (liveAvatarConnected) return;

  liveAvatarConnectButton.disabled = true;
  liveAvatarConnectButton.textContent = "Connecting…";

  setLiveAvatarStatus(
    "Creating your secure LiveAvatar session…"
  );

  try {
    const response = await fetch("/api/liveavatar/session", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({})
    });

    let result;

    try {
      result = await response.json();
    } catch (_) {
      throw new Error(
        "The server returned an invalid response."
      );
    }

    if (!response.ok) {
      throw new Error(
        result.error ||
        result.message ||
        `LiveAvatar session failed (${response.status}).`
      );
    }

    const session = getLiveAvatarPayload(result);

    const livekitUrl =
      session.livekit_url ||
      session.livekitUrl;

    const clientToken =
      session.livekit_client_token ||
      session.livekitClientToken;

    if (!livekitUrl || !clientToken) {
      throw new Error(
        "The server did not return livekit_url and livekit_client_token. Check /api/liveavatar/session in server.js."
      );
    }

    setLiveAvatarStatus(
      "Loading the LiveKit video connection…"
    );

    // Load the browser-compatible LiveKit SDK.
    const livekit = await import(
      "https://esm.sh/livekit-client@2.15.6"
    );

    const Room = livekit.Room;
    const RoomEvent = livekit.RoomEvent;

    if (!Room) {
      throw new Error(
        "Could not load the LiveKit browser SDK."
      );
    }

    liveAvatarRoom = new Room({
      adaptiveStream: true,
      dynacast: true
    });

    liveAvatarRoom.on(
      RoomEvent.TrackSubscribed,
      track => {
        if (track.kind === "video") {
          const screen = document.querySelector(
            "#kakoulouAvatarScreen"
          );

          screen.innerHTML = "";

          liveAvatarVideo = track.attach();
          liveAvatarVideo.autoplay = true;
          liveAvatarVideo.playsInline = true;
          liveAvatarVideo.muted = true;

          screen.appendChild(liveAvatarVideo);

          liveAvatarVideo.play().catch(() => {});

        } else if (track.kind === "audio") {
          const audioElement = track.attach();

          audioElement.autoplay = true;
          audioElement.style.display = "none";

          document.body.appendChild(audioElement);
        }
      }
    );

    liveAvatarRoom.on(
      RoomEvent.TrackUnsubscribed,
      track => {
        track.detach().forEach(element => element.remove());
      }
    );

    liveAvatarRoom.on(
      RoomEvent.Disconnected,
      () => {
        liveAvatarConnected = false;

        liveAvatarConnectButton.textContent =
          "Connect avatar";

        setLiveAvatarStatus(
          "Avatar video disconnected."
        );
      }
    );

    await liveAvatarRoom.connect(
      livekitUrl,
      clientToken
    );

    liveAvatarConnected = true;

    liveAvatarConnectButton.textContent =
      "Disconnect video";

    setLiveAvatarStatus(
      "Connected. Waiting for Kakoulou's video stream…"
    );

  } catch (error) {
    console.error(
      "LiveAvatar connection error:",
      error
    );

    setLiveAvatarStatus(
      error.message ||
      "Could not connect to LiveAvatar."
    );

    liveAvatarConnectButton.textContent =
      "Try again";

    if (liveAvatarRoom) {
      try {
        await liveAvatarRoom.disconnect();
      } catch (_) {}

      liveAvatarRoom = null;
    }

    liveAvatarConnected = false;

  } finally {
    liveAvatarConnectButton.disabled = false;
  }
}

async function disconnectLiveAvatar() {
  if (liveAvatarRoom) {
    try {
      await liveAvatarRoom.disconnect();
    } catch (error) {
      console.warn(
        "LiveAvatar disconnect:",
        error
      );
    }
  }

  liveAvatarRoom = null;
  liveAvatarConnected = false;
  liveAvatarVideo = null;

  const screen = document.querySelector(
    "#kakoulouAvatarScreen"
  );

  if (screen) {
    screen.innerHTML = `
      <div class="kakoulou-avatar-placeholder">
        Your live Kakoulou avatar will appear here.
      </div>
    `;
  }

  liveAvatarConnectButton.textContent =
    "Connect avatar";

  setLiveAvatarStatus(
    "Video avatar disconnected. The server session may remain active until it expires."
  );
}

async function toggleLiveAvatar() {
  if (liveAvatarConnected) {
    await disconnectLiveAvatar();
  } else {
    await connectLiveAvatar();
  }
}

createLiveAvatarPanel();

updateLanguageInterface();
