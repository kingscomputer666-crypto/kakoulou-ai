
const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const chat = document.querySelector("#messages");
const statusEl = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const send = document.querySelector("#send");
const portrait = document.querySelector(".hero-banner");
const languageSelect = document.querySelector("#languageSelect");
const attachButton = document.querySelector("#attachButton");
const attachmentMenu = document.querySelector("#attachmentMenu");
const photoInput = document.querySelector("#photoInput");
const cameraInput = document.querySelector("#cameraInput");
const documentInput = document.querySelector("#documentInput");
const selectedFilesEl = document.querySelector("#selectedFiles");
let selectedFiles = [];
const MAX_FILES = 4;
const MAX_FILE_BYTES = 12 * 1024 * 1024;


if (!form || !input || !chat || !statusEl || !welcome || !send || !attachButton || !attachmentMenu || !photoInput || !cameraInput || !documentInput || !selectedFilesEl) {
  throw new Error("Kakoulou setup error: one or more required HTML elements are missing.");
}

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
  if (typeof stopFlexatarLipSync === "function") stopFlexatarLipSync();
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
      body: JSON.stringify({ text: String(text).slice(0, 5000), language: getLanguage() })
    });
    if (!response.ok) {
      let message = "Voice generation failed.";
      try { const data = await response.json(); message = data.error || message; } catch (_) {}
      throw new Error(message);
    }

    const audioBlob = await response.blob();
    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);
    currentAudio.preload = "auto";

    currentAudio.onplay = async () => {
      if (portrait) portrait.classList.add("is-speaking");
      statusEl.textContent = "Kakoulou is speaking…";
      try { await startFlexatarLipSync(currentAudio); }
      catch (error) { console.warn("Flexatar lip-sync could not start:", error); }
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
    statusEl.textContent = /play|gesture|interact/i.test(error.message)
      ? "Tap ‘Enable sound / Ακούστε την Κακουλού’ to allow audio playback on this device."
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
    speakText("Η Κακουλού σας καλωσορίζει! Είμαι η προσωπική σας βοηθός τεχνητής νοημοσύνης. Ρωτήστε με ό,τι θέλετε!");
  });
}

// Browsers may block sound until the visitor taps. We attempt the welcome once;
// the visible button remains available as the reliable Android/Chrome fallback.
window.addEventListener("load", () => {
  window.setTimeout(() => {
    if (!sessionStorage.getItem("kakoulouWelcomeAttempted")) {
      sessionStorage.setItem("kakoulouWelcomeAttempted", "1");
      speakText("Η Κακουλού σας καλωσορίζει! Είμαι η προσωπική σας βοηθός τεχνητής νοημοσύνης. Ρωτήστε με ό,τι θέλετε!");
    }
  }, 1100);
});

function closeAttachmentMenu() {
  attachmentMenu.classList.remove("open");
  attachButton.setAttribute("aria-expanded", "false");
}

function renderSelectedFiles() {
  selectedFilesEl.innerHTML = "";
  selectedFiles.forEach((file, index) => {
    const chip = document.createElement("div");
    chip.className = "selected-file";
    const name = document.createElement("span");
    name.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderSelectedFiles();
    });
    chip.append(name, remove);
    selectedFilesEl.appendChild(chip);
  });
}

function addSelectedFiles(fileList) {
  const incoming = Array.from(fileList || []);
  for (const file of incoming) {
    if (selectedFiles.length >= MAX_FILES) {
      statusEl.textContent = "You can attach up to 4 files per message.";
      break;
    }
    if (file.size > MAX_FILE_BYTES) {
      statusEl.textContent = `${file.name} is too large. Maximum size is 12 MB per file.`;
      continue;
    }
    const duplicate = selectedFiles.some(existing =>
      existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified
    );
    if (!duplicate) selectedFiles.push(file);
  }
  renderSelectedFiles();
}

attachButton.addEventListener("click", () => {
  const open = attachmentMenu.classList.toggle("open");
  attachButton.setAttribute("aria-expanded", String(open));
});

document.querySelector("#choosePhotos").addEventListener("click", () => {
  closeAttachmentMenu();
  photoInput.click();
});
document.querySelector("#takePhoto").addEventListener("click", () => {
  closeAttachmentMenu();
  cameraInput.click();
});
document.querySelector("#chooseDocuments").addEventListener("click", () => {
  closeAttachmentMenu();
  documentInput.click();
});
photoInput.addEventListener("change", () => {
  addSelectedFiles(photoInput.files);
  photoInput.value = "";
});
cameraInput.addEventListener("change", () => {
  addSelectedFiles(cameraInput.files);
  cameraInput.value = "";
});
documentInput.addEventListener("change", () => {
  addSelectedFiles(documentInput.files);
  documentInput.value = "";
});

document.addEventListener("click", event => {
  if (!attachmentMenu.contains(event.target) && event.target !== attachButton) closeAttachmentMenu();
});

async function submit(text = input.value) {
  text = text.trim();
  if (!text && selectedFiles.length === 0) return;

  const filesForRequest = [...selectedFiles];
  const userText = text || (getLanguage() === "el" ? "Παρακαλώ εξέτασε τα συνημμένα αρχεία." : "Please examine the attached files.");

  stopVoice();
  welcome.hidden = true;
  input.value = "";
  selectedFiles = [];
  renderSelectedFiles();

  history.push({ role: "user", content: userText });
  const userBubble = addBubble("user", userText);
  if (filesForRequest.length) {
    const attachmentLabel = document.createElement("span");
    attachmentLabel.className = "attachment-label";
    attachmentLabel.textContent = "📎 " + filesForRequest.map(file => file.name).join(", ");
    userBubble.appendChild(attachmentLabel);
  }

  send.disabled = true;
  attachButton.disabled = true;
  statusEl.textContent = getText("thinking");
  const pending = addBubble("assistant", getText("thinking"));

  try {
    const payload = new FormData();
    payload.append("messages", JSON.stringify(history));
    payload.append("language", getLanguage());
    filesForRequest.forEach(file => payload.append("files", file, file.name));

    const response = await fetch("/api/chat", { method: "POST", body: payload });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "AI service unavailable");

    pending.innerHTML = "";
    addImageGallery(pending, data.images);
    const answer = document.createElement("div");
    answer.className = "kakoulou-answer-text";
    answer.innerHTML = renderMarkdown(data.reply);
    pending.appendChild(answer);
    addSources(pending, data.sources);
    history.push({ role: "assistant", content: data.reply });
    addSpeakerButton(pending, data.reply);
    statusEl.textContent = getText("ready");
  } catch (error) {
    pending.textContent = getText("error") + "\n\n" + error.message;
    statusEl.textContent = "Connection needed";
  } finally {
    send.disabled = false;
    attachButton.disabled = false;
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


/* ================= FLEXATAR V2 LOCAL AVATAR =================
   The avatar, rendering and lip-sync inference run in the visitor's browser.
   ElevenLabs audio is routed locally into Flexatar so the lips follow Kakoulou.
=============================================================== */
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
  if (!response.ok) throw new Error(`Could not load Flexatar asset ${file} (${response.status}).`);
  return new Uint8Array(await response.arrayBuffer());
}

async function initFlexatar() {
  if (flexatarReady) return;
  if (flexatarStarting) return flexatarStarting;
  flexatarStarting = (async () => {
    const stage = document.querySelector("#flexatarCanvas");
    const status = document.querySelector("#flexatarStatus");
    if (!stage) throw new Error("Flexatar canvas is missing from the page.");
    status.textContent = "Loading Kakoulou's live avatar…";

    // esm.sh serves the browser-compatible ESM build of the official runtime.
    const rendererModule = await import("https://esm.sh/@flexatar/scene-runtime@0.3.1/scene-renderer");
    const audioModule = await import("https://esm.sh/@flexatar/scene-runtime@0.3.1/audio-engine");
    const { SceneRendererSimplified, GpuContext } = rendererModule;
    const { createAudioTrackPreprocessor, createLipSyncWorkerClient } = audioModule;

    flexatarRenderer = new SceneRendererSimplified({ gpuContext: new GpuContext() });
    flexatarRenderer.renderTo(stage);
    await flexatarRenderer.setScene(await fetchFlexatarAsset("scene.bundle.bin"));
    for (const pattern of ["calm", "lively", "silent"]) {
      flexatarRenderer.addAnimationPattern(pattern, await fetchFlexatarAsset(`${pattern}_pattern.bin`));
    }
    flexatarRenderer.setAvatarAnimationPattern("silent");
    await flexatarRenderer.setAvatar(await fetchFlexatarAsset("kakoulou.p"));

    // Initialise the V2 avatar's default facial state before adding motion.
    await flexatarRenderer.setAvatarEmotion(0);

    await flexatarRenderer.setInsertion(await fetchFlexatarAsset("animation-insertions.bundle.bin"), "2.00", {
      minIntervalMs: 7000,
      maxIntervalMs: 12000,
      baseHeadTiltWeight: 0
    });

    // Match the canvas to the scene and attach the renderer after sizing,
    // as in the official Flexatar V2 demo.
    stage.width = flexatarRenderer.sceneResource.scene.width;
    stage.height = flexatarRenderer.sceneResource.scene.height;
    flexatarRenderer.renderTo(stage);
    flexatarRenderer.animationLoop(timeMs => flexatarRenderer.render(timeMs), { fps: 30 }).start();

    flexatarLipSync = createLipSyncWorkerClient({
      nnPath: new URL("/models", window.location.origin).href,
      onSpeechState: state => {
        flexatarRenderer.driveAvatar({ speechState: state.slice(0, 5) });
        const speaking = Number(state[5] ?? 0) >= 0.5;
        flexatarRenderer.setAvatarAnimationPattern(speaking ? "silent" : "lively");
      },
      onError: error => console.error("Flexatar lip-sync:", error)
    });
    await flexatarLipSync.ready;
    flexatarPreprocessor = createAudioTrackPreprocessor({
      onChunk: chunk => flexatarLipSync.send(chunk),
      onError: error => console.error("Flexatar audio preprocessor:", error)
    });
    flexatarReady = true;
    status.textContent = "Kakoulou's live avatar is ready.";
  })();
  try { await flexatarStarting; }
  finally { flexatarStarting = null; }
}

async function startFlexatarLipSync(audioElement) {
  await initFlexatar();
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("Web Audio is not supported in this browser.");
  if (!flexatarAudioContext) flexatarAudioContext = new AudioContextClass();
  if (flexatarAudioContext.state === "suspended") await flexatarAudioContext.resume();

  // Each HTMLAudioElement can be connected to the Web Audio graph only once.
  if (flexatarMediaSource) {
    try { flexatarMediaSource.disconnect(); } catch (_) {}
  }
  flexatarMediaSource = flexatarAudioContext.createMediaElementSource(audioElement);
  flexatarAudioDestination = flexatarAudioContext.createMediaStreamDestination();
  flexatarMediaSource.connect(flexatarAudioContext.destination);
  flexatarMediaSource.connect(flexatarAudioDestination);
  await flexatarPreprocessor.start(flexatarAudioDestination.stream.getAudioTracks()[0]);
  document.querySelector("#flexatarStatus").textContent = "Kakoulou is speaking — live lip-sync active.";
}

async function stopFlexatarLipSync() {
  if (flexatarPreprocessor) {
    try { await flexatarPreprocessor.stop(); } catch (_) {}
  }
  if (flexatarMediaSource) {
    try { flexatarMediaSource.disconnect(); } catch (_) {}
    flexatarMediaSource = null;
  }
  if (flexatarAudioDestination) {
    flexatarAudioDestination.stream.getTracks().forEach(track => track.stop());
    flexatarAudioDestination = null;
  }
  if (flexatarRenderer) flexatarRenderer.setAvatarAnimationPattern("silent");
  const status = document.querySelector("#flexatarStatus");
  if (status && flexatarReady) status.textContent = "Kakoulou is ready.";
}

window.addEventListener("DOMContentLoaded", () => {
  initFlexatar().catch(error => {
    console.error("Flexatar initialization failed:", error);
    const status = document.querySelector("#flexatarStatus");
    if (status) status.textContent = `Kakoulou could not load: ${error.message}`;
  });
});

updateLanguageInterface();
