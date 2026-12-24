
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

// Safely escape HTML.
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// Format inline Markdown safely.
function renderInline(value) {
  let text = escapeHTML(value);

  text = text.replace(/`([^`\n]+)`/g, "<code>$1</code>");

  text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_, label, url) => {
      const safeUrl = url.replace(/&amp;/g, "&");
      return `<a href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    }
  );

  text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__(.+?)__/g, "<strong>$1</strong>");
  text = text.replace(/\*(.+?)\*/g, "<em>$1</em>");
  text = text.replace(/_(.+?)_/g, "<em>$1</em>");

  return text;
}

// Split a Markdown table row into cells.
function getTableCells(line) {
  let value = line.trim();

  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);

  return value.split("|").map(cell => cell.trim());
}

function isTableDivider(line) {
  const cells = getTableCells(line);

  return cells.length > 0 && cells.every(cell =>
    /^:?-{3,}:?$/.test(cell.replace(/\s/g, ""))
  );
}

function isTableRow(line) {
  return line.includes("|") && getTableCells(line).length >= 2;
}

// Full Markdown renderer.
function renderMarkdown(value) {
  const lines = String(value).replace(/\r\n/g, "\n").split("\n");
  const output = [];
  const codeBlocks = [];

  let index = 0;
  let listType = null;

  function closeList() {
    if (listType) {
      output.push(listType === "ul" ? "</ul>" : "</ol>");
      listType = null;
    }
  }

  function renderTable(headerLine, bodyLines) {
    const headers = getTableCells(headerLine);
    const rows = bodyLines.map(getTableCells);

    let html = "<div class=\"table-scroll\"><table><thead><tr>";

    headers.forEach(header => {
      html += `<th>${renderInline(header)}</th>`;
    });

    html += "</tr></thead><tbody>";

    rows.forEach(row => {
      html += "<tr>";

      headers.forEach((_, cellIndex) => {
        html += `<td>${renderInline(row[cellIndex] || "")}</td>`;
      });

      html += "</tr>";
    });

    html += "</tbody></table></div>";

    return html;
  }

  while (index < lines.length) {
    const line = lines[index];

    // Fenced code blocks.
    if (/^\s*```/.test(line)) {
      closeList();

      const language = line.trim().slice(3).trim();
      const codeLines = [];
      index++;

      while (index < lines.length && !/^\s*```/.test(lines[index])) {
        codeLines.push(lines[index]);
        index++;
      }

      const code = escapeHTML(codeLines.join("\n"));

      codeBlocks.push(
        `<pre><code>${code}</code></pre>`
      );

      output.push(codeBlocks[codeBlocks.length - 1]);
      index++;
      continue;
    }

    // Markdown tables.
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

    // Headings.
    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;
      output.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      index++;
      continue;
    }

    // Horizontal rule.
    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
      closeList();
      output.push("<hr>");
      index++;
      continue;
    }

    // Blockquote.
    if (/^\s*&gt;/.test(escapeHTML(line))) {
      closeList();
      output.push(`<blockquote>${renderInline(line.replace(/^\s*>\s?/, ""))}</blockquote>`);
      index++;
      continue;
    }

    // Unordered and ordered lists.
    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

    if (unordered || ordered) {
      const type = unordered ? "ul" : "ol";

      if (listType !== type) {
        closeList();
        output.push(type === "ul" ? "<ul>" : "<ol>");
        listType = type;
      }

      output.push(`<li>${renderInline((unordered || ordered)[1])}</li>`);
      index++;
      continue;
    }

    closeList();

    // Blank lines.
    if (!line.trim()) {
      index++;
      continue;
    }

    // Ordinary paragraph.
    output.push(`<p>${renderInline(line)}</p>`);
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

// Original Greek welcome speech — unchanged.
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

    // Voice playback only happens when the visitor presses Listen.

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

updateLanguageInterface();
