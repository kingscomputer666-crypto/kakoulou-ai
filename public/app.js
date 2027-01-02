
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const chat = $("#chat");
  const form = $("#composer");
  const input = $("#message");
  const send = $("#send");
  const status = $("#status");
  const fileInput = $("#fileInput");
  const selectedFilesEl = $("#selectedFiles");
  const language = $("#language");
  const webSearch = $("#webSearch");
  const welcomeCard = $("#welcomeCard");

  const API_BASE = String(window.NICOLA_TESLA_API_BASE || "").replace(/\/$/, "");
  const MAX_FILES = 4;
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const HISTORY_KEY = "nicolaTeslaAI.history.v2";

  let history = [];
  let selectedFiles = [];
  let speaking = false;
  let currentAudio = null;
  let currentAudioUrl = null;
  let voiceRequestController = null;

  const text = {
    en: {
      ready: "Ready when you are",
      thinking: "Nicola Tesla AI is thinking…",
      error: "I couldn't complete that request.",
      placeholder: "Ask Nicola Tesla AI anything…",
      listen: "🔊 Listen",
      stop: "■ Stop speaking",
      speaking: "NICOLA TESLA AI is speaking…",
      voiceError: "Male voice unavailable. Please try again."
    },
    el: {
      ready: "Έτοιμος να βοηθήσω",
      thinking: "Ο Nicola Tesla AI σκέφτεται…",
      error: "Δεν ολοκληρώθηκε το αίτημα.",
      placeholder: "Ρωτήστε τον Nicola Tesla AI…",
      listen: "🔊 Ακρόαση",
      stop: "■ Διακοπή ομιλίας",
      speaking: "Το NICOLA TESLA AI μιλά…",
      voiceError: "Η ανδρική φωνή δεν είναι διαθέσιμη. Δοκιμάστε ξανά."
    }
  };

  const t = (key) => (text[language.value] || text.en)[key];
  const api = (path) => `${API_BASE}${path}`;

  if ($("#year")) {
    $("#year").textContent = new Date().getFullYear();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function inlineMarkdown(value) {
    let output = escapeHtml(value);

    output = output.replace(/`([^`]+)`/g, "<code>$1</code>");
    output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/\*(.+?)\*/g, "<em>$1</em>");

    output = output.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (_, label, url) =>
        `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
    );

    return output;
  }

  function renderMarkdown(markdown) {
    const lines = String(markdown).replace(/\r/g, "").split("\n");
    const output = [];

    let list = null;
    let code = false;
    let codeLines = [];

    const closeList = () => {
      if (list) {
        output.push(`</${list}>`);
        list = null;
      }
    };

    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        closeList();

        if (code) {
          output.push(
            `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
          );
          codeLines = [];
          code = false;
        } else {
          code = true;
        }

        continue;
      }

      if (code) {
        codeLines.push(line);
        continue;
      }

      const heading = line.match(/^(#{1,3})\s+(.+)/);

      if (heading) {
        closeList();
        const level = heading[1].length;

        output.push(
          `<h${level}>${inlineMarkdown(heading[2])}</h${level}>`
        );

        continue;
      }

      const item = line.match(/^\s*([-*]|\d+[.)])\s+(.+)/);

      if (item) {
        const kind = /^\d/.test(item[1]) ? "ol" : "ul";

        if (list !== kind) {
          closeList();
          list = kind;
          output.push(`<${kind}>`);
        }

        output.push(`<li>${inlineMarkdown(item[2])}</li>`);
        continue;
      }

      closeList();

      if (/^\s*---+\s*$/.test(line)) {
        output.push("<hr>");
      } else if (line.trim()) {
        output.push(`<p>${inlineMarkdown(line)}</p>`);
      }
    }

    closeList();

    if (code) {
      output.push(
        `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
      );
    }

    return output.join("");
  }

  function saveHistory() {
    try {
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history.slice(-30))
      );
    } catch (error) {
      console.warn("Could not save chat history:", error);
    }
  }

  function addBubble(role, content, options = {}) {
    const bubble = document.createElement("article");
    bubble.className = `bubble ${role}`;

    if (role === "assistant") {
      bubble.innerHTML = renderMarkdown(content);
    } else {
      bubble.textContent = content;
    }

    if (options.files?.length) {
      const names = document.createElement("div");
      names.className = "file-note";
      names.textContent = `📎 ${options.files.join(", ")}`;
      bubble.appendChild(names);
    }

    chat.appendChild(bubble);
    chat.scrollTop = chat.scrollHeight;

    return bubble;
  }

  function addSources(bubble, sources) {
    if (!Array.isArray(sources) || !sources.length) return;

    const box = document.createElement("div");
    box.className = "source-list";

    const title = document.createElement("strong");
    title.textContent = language.value === "el" ? "Πηγές" : "Sources";
    box.appendChild(title);

    sources.slice(0, 6).forEach((source) => {
      try {
        const url = new URL(source.url);

        if (!["http:", "https:"].includes(url.protocol)) return;

        const link = document.createElement("a");
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || url.hostname;

        box.appendChild(link);
      } catch (_) {
        // Ignore invalid source URLs.
      }
    });

    bubble.appendChild(box);
  }

  function addImages(bubble, images) {
    if (!Array.isArray(images) || !images.length) return;

    const wrap = document.createElement("div");
    wrap.className = "result-images";

    images.slice(0, 6).forEach((item) => {
      try {
        const url = new URL(item.url);

        if (!["http:", "https:"].includes(url.protocol)) return;

        const img = document.createElement("img");
        img.src = url.href;
        img.alt = item.description || "Research image";
        img.loading = "lazy";

        wrap.appendChild(img);
      } catch (_) {
        // Ignore invalid image URLs.
      }
    });

    if (wrap.children.length) {
      bubble.appendChild(wrap);
    }
  }

  // Stop ElevenLabs playback or browser speech.
  function stopSpeaking() {
    if (voiceRequestController) {
      voiceRequestController.abort();
      voiceRequestController = null;
    }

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

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    speaking = false;
    status.textContent = t("ready");

    document.querySelectorAll(".speaker").forEach((button) => {
      button.textContent = t("listen");
    });
  }

  // Main voice: ElevenLabs through the Render server.
  async function speak(value, button = null) {
    const spokenText = String(value || "").trim().slice(0, 4500);

    if (!spokenText) return;

    if (speaking) {
      stopSpeaking();
      return;
    }

    speaking = true;

    if (button) {
      button.textContent = t("stop");
    }

    status.textContent = t("speaking");

    voiceRequestController = new AbortController();

    try {
      const response = await fetch(api("/api/voice"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: spokenText,
          language: language.value
        }),
        signal: voiceRequestController.signal
      });

      if (!response.ok) {
        let message = "Voice generation failed.";

        try {
          const error = await response.json();
          if (error.error) message = error.error;
        } catch (_) {
          // Keep the default error.
        }

        throw new Error(message);
      }

      const audioBlob = await response.blob();

      if (!audioBlob.size) {
        throw new Error("The voice provider returned empty audio.");
      }

      currentAudioUrl = URL.createObjectURL(audioBlob);
      currentAudio = new Audio(currentAudioUrl);

      currentAudio.onended = () => {
        stopSpeaking();
      };

      currentAudio.onerror = () => {
        console.error("Audio playback failed.");
        stopSpeaking();
        status.textContent = t("voiceError");
      };

      await currentAudio.play();

      voiceRequestController = null;

    } catch (error) {
      if (error.name === "AbortError") {
        return;
      }

      console.error("ElevenLabs voice error:", error);

      // Browser speech is a fallback if the server voice is unavailable.
      if ("speechSynthesis" in window) {
        try {
          if (currentAudioUrl) {
            URL.revokeObjectURL(currentAudioUrl);
            currentAudioUrl = null;
          }

          currentAudio = null;

          const utterance = new SpeechSynthesisUtterance(spokenText);
          utterance.lang =
            language.value === "el" ? "el-GR" : "en-GB";
          utterance.rate = 0.94;
          utterance.pitch = 0.85;

          utterance.onend = () => {
            stopSpeaking();
          };

          utterance.onerror = () => {
            stopSpeaking();
            status.textContent = t("voiceError");
          };

          window.speechSynthesis.speak(utterance);
          voiceRequestController = null;
          return;

        } catch (fallbackError) {
          console.error("Browser speech fallback failed:", fallbackError);
        }
      }

      stopSpeaking();
      status.textContent = t("voiceError");
    }
  }

  function addSpeakButton(bubble, answer) {
    const button = document.createElement("button");

    button.className = "speaker";
    button.type = "button";
    button.textContent = t("listen");

    button.addEventListener("click", () => {
      speak(answer, button);
    });

    bubble.appendChild(button);
  }

  function renderFiles() {
    selectedFilesEl.innerHTML = "";

    selectedFiles.forEach((file, index) => {
      const chip = document.createElement("span");
      chip.className = "file-chip";

      const label = document.createElement("span");
      label.textContent =
        `${file.name} · ${(file.size / 1048576).toFixed(1)} MB`;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Remove ${file.name}`);

      remove.addEventListener("click", () => {
        selectedFiles.splice(index, 1);
        renderFiles();
      });

      chip.append(label, remove);
      selectedFilesEl.appendChild(chip);
    });
  }

  function addFiles(fileList) {
    for (const file of Array.from(fileList || [])) {
      if (selectedFiles.length >= MAX_FILES) {
        status.textContent = "Maximum four attachments per message.";
        break;
      }

      if (file.size > MAX_FILE_BYTES) {
        status.textContent = `${file.name} is larger than 12 MB.`;
        continue;
      }

      const alreadyAdded = selectedFiles.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );

      if (!alreadyAdded) {
        selectedFiles.push(file);
      }
    }

    renderFiles();
  }

  async function submit(prefill) {
    const question = String(prefill ?? input.value).trim();

    if (!question && !selectedFiles.length) return;

    if (speaking) {
      stopSpeaking();
    }

    const files = [...selectedFiles];
    const visibleQuestion =
      question || "Please inspect the attached file(s).";

    welcomeCard?.remove();
    input.value = "";
    selectedFiles = [];
    renderFiles();

    history.push({
      role: "user",
      content: visibleQuestion
    });

    addBubble("user", visibleQuestion, {
      files: files.map((file) => file.name)
    });

    send.disabled = true;
    status.textContent = t("thinking");

    const pending = addBubble("assistant", t("thinking"));

    try {
      const payload = new FormData();

      payload.append("messages", JSON.stringify(history.slice(-16)));
      payload.append("language", language.value);
      payload.append("webSearch", String(webSearch.checked));

      files.forEach((file) => {
        payload.append("files", file, file.name);
      });

      const response = await fetch(api("/api/chat"), {
        method: "POST",
        body: payload
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Request failed (${response.status})`
        );
      }

      pending.innerHTML = "";

      addImages(pending, data.images);

      const answer = document.createElement("div");
      answer.innerHTML = renderMarkdown(
        data.reply || "No answer returned."
      );

      pending.appendChild(answer);
      addSources(pending, data.sources);
      addSpeakButton(pending, data.reply || "");

      history.push({
        role: "assistant",
        content: data.reply || ""
      });

      saveHistory();
      status.textContent = t("ready");

    } catch (error) {
      pending.textContent = `${t("error")} ${error.message}`;
      status.textContent = "Connection problem";

    } finally {
      send.disabled = false;
      input.focus();
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  });

  fileInput.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      submit(button.dataset.prompt);
    });
  });

  $("#speakWelcome").addEventListener("click", () => {
    speak(
      language.value === "el"
        ? "Γεια σας. Είμαι το NICOLA TESLA AI. Καλώς ήρθατε. Πώς μπορώ να σας βοηθήσω σήμερα;"
        : "Hello. I am Nicola Tesla AI. Welcome. How can I help you today?"
    );
  });

  $("#newChat").addEventListener("click", () => {
    stopSpeaking();
    history = [];
    localStorage.removeItem(HISTORY_KEY);
    chat.innerHTML = "";
    chat.appendChild(welcomeCardTemplate());
    status.textContent = t("ready");
  });

  $("#clearChat").addEventListener("click", () => {
    stopSpeaking();
    history = [];
    localStorage.removeItem(HISTORY_KEY);
    chat.innerHTML = "";
    chat.appendChild(welcomeCardTemplate());
    status.textContent = t("ready");
  });

  function welcomeCardTemplate() {
    const div = document.createElement("div");
    div.className = "welcome-card";

    div.innerHTML =
      '<div class="mini-orbit">✧</div>' +
      '<h2>Hello. I\'m Nicola Tesla AI.</h2>' +
      '<p>Ask a question, explore an idea, or attach a file. Let\'s think it through together.</p>' +
      '<div class="starter-prompts">' +
      '<button data-prompt="What can you help me with?">What can you do?</button>' +
      '<button data-prompt="Give me an interesting scientific discovery and explain why it matters.">Surprise me</button>' +
      "</div>";

    div.querySelectorAll("[data-prompt]").forEach((button) => {
      button.addEventListener("click", () => {
        submit(button.dataset.prompt);
      });
    });

    return div;
  }

  language.addEventListener("change", () => {
    if (speaking) {
      stopSpeaking();
    }

    input.placeholder = t("placeholder");
    status.textContent = t("ready");

    document.querySelectorAll(".speaker").forEach((button) => {
      button.textContent = t("listen");
    });
  });

  // Restore previous chat history.
  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (Array.isArray(saved) && saved.length) {
      history = saved.slice(-30);
      welcomeCard?.remove();

      history.forEach((message) => {
        addBubble(
          message.role === "assistant" ? "assistant" : "user",
          message.content
        );
      });
    }
  } catch (error) {
    console.warn("Could not restore chat history:", error);
    localStorage.removeItem(HISTORY_KEY);
  }

})();
