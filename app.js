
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

/* Force the AI answer area to use a ChatGPT-style appearance. */
const answerStyles = document.createElement("style");

answerStyles.textContent = `
  .bubble.assistant {
    background: #ffffff !important;
    color: #202123 !important;
    border: 1px solid #e5e5e5 !important;
    border-radius: 17px !important;
    width: 100% !important;
    max-width: 100% !important;
    padding: 22px !important;
    box-shadow: 0 3px 12px rgba(0,0,0,0.08) !important;
    line-height: 1.75 !important;
    overflow-wrap: break-word !important;
    word-break: normal !important;
  }

  .bubble.assistant p,
  .bubble.assistant li,
  .bubble.assistant h1,
  .bubble.assistant h2,
  .bubble.assistant h3,
  .bubble.assistant h4,
  .bubble.assistant strong,
  .bubble.assistant b,
  .bubble.assistant em,
  .bubble.assistant blockquote {
    color: #202123 !important;
  }

  .bubble.assistant h1,
  .bubble.assistant h2,
  .bubble.assistant h3 {
    font-weight: 700 !important;
    line-height: 1.4 !important;
    margin: 20px 0 12px !important;
  }

  .bubble.assistant p {
    margin: 0 0 15px !important;
  }

  .bubble.assistant a {
    color: #1769c2 !important;
  }

  .bubble.assistant table,
  .bubble.assistant .responsive-table {
    width: 100% !important;
    background: #ffffff !important;
    color: #202123 !important;
    border-collapse: collapse !important;
  }

  .bubble.assistant th {
    background: #f1f3f5 !important;
    color: #111111 !important;
    border: 1px solid #dddddd !important;
    padding: 12px !important;
    text-align: left !important;
  }

  .bubble.assistant td {
    background: #ffffff !important;
    color: #202123 !important;
    border: 1px solid #dddddd !important;
    padding: 12px !important;
    vertical-align: top !important;
    word-break: normal !important;
  }

  .bubble.assistant tr:nth-child(even) td {
    background: #f8f9fa !important;
  }

  .bubble.assistant .table-scroll {
    width: 100% !important;
    max-width: 100% !important;
    overflow-x: auto !important;
    margin: 18px 0 !important;
    background: #ffffff !important;
    border-radius: 10px !important;
    -webkit-overflow-scrolling: touch !important;
  }

  .bubble.assistant .mobile-cell-label {
    color: #555555 !important;
    font-weight: 700 !important;
  }

  .bubble.assistant .mobile-cell-value {
    color: #202123 !important;
  }

  .bubble.assistant pre {
    overflow-x: auto !important;
    padding: 15px !important;
    background: #f3f3f3 !important;
    color: #111111 !important;
    border-radius: 9px !important;
  }

  .bubble.assistant code {
    background: #eeeeee !important;
    color: #222222 !important;
    border-radius: 4px !important;
    padding: 2px 5px !important;
  }

  .bubble.assistant button,
  .bubble.assistant .speaker-button {
    background: #f1f3f5 !important;
    color: #222222 !important;
    border: 1px solid #dddddd !important;
  }

  @media (max-width: 650px) {
    .bubble.assistant {
      padding: 16px !important;
      font-size: 15px !important;
    }

    .bubble.assistant .table-scroll {
      overflow: visible !important;
      border: 0 !important;
    }

    .bubble.assistant table,
    .bubble.assistant .responsive-table,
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
      margin-bottom: 14px !important;
      padding: 8px 12px !important;
      border: 1px solid #dddddd !important;
      border-radius: 10px !important;
      background: #ffffff !important;
    }

    .bubble.assistant td {
      display: grid !important;
      grid-template-columns: minmax(85px, 32%) minmax(0, 1fr) !important;
      gap: 10px !important;
      border: 0 !important;
      border-bottom: 1px solid #eeeeee !important;
      padding: 10px 0 !important;
      background: transparent !important;
    }

    .bubble.assistant td:last-child {
      border-bottom: 0 !important;
    }

    .bubble.assistant .mobile-cell-label {
      display: block !important;
    }

    .bubble.assistant .mobile-cell-value {
      display: block !important;
      min-width: 0 !important;
    }
  }

  @media (max-width: 380px) {
    .bubble.assistant td {
      grid-template-columns: 1fr !important;
      gap: 3px !important;
    }
  }
`;

document.head.appendChild(answerStyles);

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

updateLanguageInterface();
