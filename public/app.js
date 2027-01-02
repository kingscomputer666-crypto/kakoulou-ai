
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
  const avatarPanel = $("#teslaAvatarPanel");
  const avatarImage = $("#teslaAvatarImage");
  const avatarCanvas = $("#teslaAvatarCanvas");
  const avatarStatus = $("#teslaAvatarStatus");

  const API_BASE = String(
    window.NICOLA_TESLA_API_BASE || ""
  ).replace(/\/$/, "");

  const MAX_FILES = 4;
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const HISTORY_KEY = "nicolaTeslaAI.history.v3";

  let history = [];
  let selectedFiles = [];
  let speaking = false;
  let recognition = null;
  let activeMode = "chat";

  const translations = {
    en: {
      ready: "Ready. How can I help you?",
      thinking: "NICOLA TESLA AI is thinking…",
      error: "I couldn't complete that request.",
      placeholder: "Ask NICOLA TESLA AI anything…",
      listen: "🔊 Listen",
      avatar: "Tesla portrait ready. Voice playback is available.",
      micUnavailable: "Voice input is not supported by this browser.",
      listening: "Listening… speak now.",
      stopped: "Voice input stopped."
    },
    el: {
      ready: "Έτοιμος. Πώς μπορώ να βοηθήσω;",
      thinking: "Το NICOLA TESLA AI σκέφτεται…",
      error: "Δεν ολοκληρώθηκε το αίτημα.",
      placeholder: "Ρωτήστε το NICOLA TESLA AI…",
      listen: "🔊 Ακρόαση",
      avatar: "Το πορτρέτο Tesla είναι έτοιμο. Η αναπαραγωγή φωνής είναι διαθέσιμη.",
      micUnavailable: "Η φωνητική εισαγωγή δεν υποστηρίζεται από αυτόν τον browser.",
      listening: "Ακούω… μιλήστε τώρα.",
      stopped: "Η φωνητική εισαγωγή σταμάτησε."
    }
  };

  const t = (key) =>
    (translations[language.value] || translations.en)[key] ||
    translations.en[key];

  const api = (path) => `${API_BASE}${path}`;

  function setStatus(message) {
    if (status) status.textContent = message;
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

  function safeLink(label, rawUrl) {
    try {
      const url = new URL(rawUrl);

      if (url.protocol !== "https:" && url.protocol !== "http:") {
        return escapeHtml(label);
      }

      return `<a href="${escapeHtml(url.href)}"
        target="_blank"
        rel="noopener noreferrer">${escapeHtml(label)}</a>`;
    } catch (_) {
      return escapeHtml(label);
    }
  }

  function inlineMarkdown(value) {
    let output = escapeHtml(value);

    output = output.replace(
      /`([^`]+)`/g,
      "<code>$1</code>"
    );

    output = output.replace(
      /\*\*(.+?)\*\*/g,
      "<strong>$1</strong>"
    );

    output = output.replace(
      /\*(.+?)\*/g,
      "<em>$1</em>"
    );

    output = output.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      (_, label, url) => safeLink(label, url)
    );

    return output;
  }

  function renderMarkdown(markdown) {
    const lines = String(markdown || "")
      .replace(/\r/g, "")
      .split("\n");

    const output = [];

    let listType = null;
    let inCode = false;
    let codeLines = [];

    const closeList = () => {
      if (listType) {
        output.push(`</${listType}>`);
        listType = null;
      }
    };

    for (const line of lines) {
      if (/^\s*```/.test(line)) {
        closeList();

        if (inCode) {
          output.push(
            `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`
          );

          codeLines = [];
          inCode = false;
        } else {
          inCode = true;
        }

        continue;
      }

      if (inCode) {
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

      const item = line.match(
        /^\s*([-*]|\d+[.)])\s+(.+)/
      );

      if (item) {
        const nextType = /^\d/.test(item[1]) ? "ol" : "ul";

        if (listType !== nextType) {
          closeList();
          listType = nextType;
          output.push(`<${listType}>`);
        }

        output.push(
          `<li>${inlineMarkdown(item[2])}</li>`
        );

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

    if (inCode) {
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
    } catch (_) {
      // Storage restrictions should not stop chat.
    }
  }

  function addBubble(role, content, options = {}) {
    const bubble = document.createElement("article");

    bubble.className = `bubble ${role}`;

    if (role === "assistant") {
      bubble.innerHTML = renderMarkdown(content);
    } else {
      bubble.textContent = String(content || "");
    }

    if (options.files && options.files.length) {
      const note = document.createElement("div");

      note.className = "file-note";
      note.textContent = `📎 ${options.files.join(", ")}`;

      bubble.appendChild(note);
    }

    chat.appendChild(bubble);

    bubble.scrollIntoView({
      block: "nearest",
      behavior: "smooth"
    });

    return bubble;
  }

  function addSources(bubble, sources) {
    if (!Array.isArray(sources) || !sources.length) return;

    const box = document.createElement("div");
    box.className = "source-list";

    const title = document.createElement("strong");

    title.textContent =
      language.value === "el" ? "Πηγές" : "Sources";

    box.appendChild(title);

    sources.slice(0, 8).forEach((source) => {
      if (!source || !source.url) return;

      const item = document.createElement("div");

      item.innerHTML = safeLink(
        source.title || source.url,
        source.url
      );

      box.appendChild(item);
    });

    if (box.children.length > 1) {
      bubble.appendChild(box);
    }
  }

  function addImages(bubble, images) {
    if (!Array.isArray(images) || !images.length) return;

    const wrap = document.createElement("div");
    wrap.className = "result-images";

    images.slice(0, 6).forEach((item) => {
      try {
        const url = new URL(item.url);

        if (
          url.protocol !== "https:" &&
          url.protocol !== "http:"
        ) return;

        const image = document.createElement("img");

        image.src = url.href;
        image.alt = item.description || "Research image";
        image.loading = "lazy";

        wrap.appendChild(image);
      } catch (_) {}
    });

    if (wrap.children.length) {
      bubble.appendChild(wrap);
    }
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    speaking = false;
  }

  function speak(value) {
    if (!("speechSynthesis" in window)) {
      setStatus(
        language.value === "el"
          ? "Η ομιλία δεν υποστηρίζεται σε αυτόν τον browser."
          : "Speech is not supported by this browser."
      );

      return;
    }

    if (speaking) {
      stopSpeaking();
      setStatus(t("ready"));
      return;
    }

    const utterance = new SpeechSynthesisUtterance(
      String(value || "").slice(0, 4500)
    );

    const speechLanguages = {
      en: "en-GB",
      el: "el-GR",
      it: "it-IT",
      es: "es-ES",
      ru: "ru-RU",
      uk: "uk-UA",
      zh: "zh-CN"
    };

    utterance.lang =
      speechLanguages[language.value] || "en-GB";

    utterance.rate = 0.94;
    utterance.pitch = 0.9;

    const prefix = utterance.lang.slice(0, 2).toLowerCase();

    const voice = window.speechSynthesis
      .getVoices()
      .find((candidate) =>
        candidate.lang.toLowerCase().startsWith(prefix)
      );

    if (voice) utterance.voice = voice;

    speaking = true;

    setStatus(
      language.value === "el"
        ? "Το NICOLA TESLA AI μιλά…"
        : "NICOLA TESLA AI is speaking…"
    );

    utterance.onend = utterance.onerror = () => {
      speaking = false;
      setStatus(t("ready"));
    };

    window.speechSynthesis.speak(utterance);
  }

  function addSpeakButton(bubble, answer) {
    const button = document.createElement("button");

    button.className = "speaker";
    button.type = "button";
    button.textContent = t("listen");

    button.addEventListener("click", () => speak(answer));

    bubble.appendChild(button);
  }

  function renderFiles() {
    selectedFilesEl.replaceChildren();

    if (!selectedFiles.length) {
      selectedFilesEl.textContent =
        language.value === "el"
          ? "Δεν έχουν επιλεγεί αρχεία."
          : "No files selected.";

      return;
    }

    selectedFiles.forEach((file, index) => {
      const chip = document.createElement("span");
      chip.className = "file-chip";

      const label = document.createElement("span");

      label.textContent =
        `${file.name} · ${(file.size / 1048576).toFixed(1)} MB `;

      const remove = document.createElement("button");

      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute(
        "aria-label",
        `Remove ${file.name}`
      );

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
        setStatus("Maximum four attachments per message.");
        break;
      }

      if (file.size > MAX_FILE_BYTES) {
        setStatus(`${file.name} is larger than 12 MB.`);
        continue;
      }

      const duplicate = selectedFiles.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );

      if (!duplicate) {
        selectedFiles.push(file);
      }
    }

    renderFiles();
  }

  function setMode(mode) {
    activeMode = mode;

    document.querySelectorAll("[data-mode]").forEach((button) => {
      const active = button.dataset.mode === activeMode;

      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    const prompts = {
      chat: "Ask NICOLA TESLA AI anything…",
      research: "What would you like me to research?",
      coding: "Describe what you want to build or debug…",
      image: "Describe the image you want…"
    };

    input.placeholder = prompts[activeMode] || prompts.chat;
  }

  async function submit(prefill) {
    const question = String(
      prefill ?? input.value
    ).trim();

    if (!question && !selectedFiles.length) return;

    const files = [...selectedFiles];

    const visibleQuestion =
      question || "Please inspect the attached file(s).";

    stopSpeaking();

    input.value = "";
    selectedFiles = [];

    renderFiles();

    welcomeCard?.setAttribute("hidden", "");

    history.push({
      role: "user",
      content: visibleQuestion
    });

    addBubble("user", visibleQuestion, {
      files: files.map((file) => file.name)
    });

    send.disabled = true;

    setStatus(t("thinking"));

    const pending = addBubble(
      "assistant",
      t("thinking")
    );

    try {
      const token =
        await window.NicolaTeslaAuth
          ?.getIdToken?.()
          .catch(() => null);

      const headers = token
        ? { Authorization: `Bearer ${token}` }
        : {};

      let response;
      let data;

      // IMAGE CREATION
      if (activeMode === "image") {
        if (files.length) {
          throw new Error(
            "Image creation currently accepts a text prompt. Remove attachments and try again."
          );
        }

        response = await fetch(api("/api/image"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...headers
          },
          body: JSON.stringify({
            prompt: visibleQuestion,
            language: language.value
          })
        });

        data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.error || `Image request failed (${response.status})`
          );
        }

        pending.replaceChildren();

        const image = document.createElement("img");

        image.src = data.image;
        image.alt = data.prompt || visibleQuestion;
        image.loading = "lazy";

        image.style.cssText =
          "display:block;width:100%;max-width:720px;border-radius:14px;margin:8px 0";

        pending.appendChild(image);

        const caption = document.createElement("p");

        caption.textContent = "Image generated.";

        pending.appendChild(caption);

        history.push({
          role: "assistant",
          content: "Image generated."
        });
      }

      // DEEP RESEARCH
      else if (activeMode === "research") {
        if (files.length) {
          throw new Error(
            "Deep Research currently accepts a question without attachments. Use Chat mode to analyse attached files."
          );
        }

        response = await fetch(api("/api/research"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...headers
          },
          body: JSON.stringify({
            question: visibleQuestion,
            language: language.value
          })
        });

        data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.error || `Research request failed (${response.status})`
          );
        }

        pending.replaceChildren();

        const answer = document.createElement("div");

        answer.innerHTML = renderMarkdown(
          data.answer || "No research answer returned."
        );

        pending.appendChild(answer);

        addSources(pending, data.sources);

        addSpeakButton(
          pending,
          data.answer || ""
        );

        history.push({
          role: "assistant",
          content: data.answer || ""
        });
      }

      // NORMAL CHAT AND CODING
      else {
        const payload = new FormData();

        const messagesForApi = history
          .slice(-18)
          .map((message) => ({ ...message }));

        if (
          activeMode === "coding" &&
          messagesForApi.length
        ) {
          const last =
            messagesForApi[messagesForApi.length - 1];

          if (last.role === "user") {
            last.content =
              "Please answer in advanced coding mode. " +
              "Provide complete, runnable code, exact file paths, " +
              "setup commands, security considerations and testing steps.\n\n" +
              last.content;
          }
        }

        payload.append(
          "messages",
          JSON.stringify(messagesForApi)
        );

        payload.append("language", language.value);

        payload.append(
          "webSearch",
          String(webSearch.checked)
        );

        files.forEach((file) => {
          payload.append("files", file, file.name);
        });

        response = await fetch(api("/api/chat"), {
          method: "POST",
          headers,
          body: payload
        });

        data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.error || `Request failed (${response.status})`
          );
        }

        pending.replaceChildren();

        addImages(pending, data.images);

        const answer = document.createElement("div");

        answer.innerHTML = renderMarkdown(
          data.reply || "No answer returned."
        );

        pending.appendChild(answer);

        addSources(pending, data.sources);

        addSpeakButton(
          pending,
          data.reply || ""
        );

        history.push({
          role: "assistant",
          content: data.reply || ""
        });
      }

      saveHistory();

      setStatus(t("ready"));

    } catch (error) {
      pending.textContent =
        `${t("error")} ${error.message}`;

      setStatus("Connection problem.");

    } finally {
      send.disabled = false;
      input.focus();
    }
  }

  // MICROPHONE INPUT
  function startVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setStatus(t("micUnavailable"));
      return;
    }

    if (recognition) {
      recognition.stop();
      recognition = null;
      return;
    }

    recognition = new SpeechRecognition();

    const speechLanguages = {
      en: "en-GB",
      el: "el-GR",
      it: "it-IT",
      es: "es-ES",
      ru: "ru-RU",
      uk: "uk-UA",
      zh: "zh-CN"
    };

    recognition.lang =
      speechLanguages[language.value] || "en-GB";

    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => {
      setStatus(t("listening"));
    };

    recognition.onresult = (event) => {
      let transcript = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i += 1
      ) {
        transcript += event.results[i][0].transcript;
      }

      input.value = transcript;
    };

    recognition.onerror = (event) => {
      setStatus(`Microphone: ${event.error}`);
      recognition = null;
    };

    recognition.onend = () => {
      recognition = null;

      if (status.textContent === t("listening")) {
        setStatus(t("stopped"));
      }
    };

    recognition.start();
  }

  function stopVoiceInput() {
    if (recognition) {
      recognition.stop();
      recognition = null;
    }
  }

  // CONVERSATION CONTROLS
  function resetConversation() {
    history = [];

    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (_) {}

    chat.replaceChildren();

    welcomeCard?.removeAttribute("hidden");

    setStatus(t("ready"));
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

  document.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      setMode(button.dataset.mode);
    });
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      submit(button.dataset.prompt);
    });
  });

  $("#speakWelcome")?.addEventListener("click", () => {
    speak(
      language.value === "el"
        ? "Γεια σας. Είμαι το NICOLA TESLA AI. Καλώς ήρθατε. Πώς μπορώ να βοηθήσω;"
        : "Hello. I am Nicola Tesla AI. Welcome. How can I help you today?"
    );
  });

  $("#micButton")?.addEventListener(
    "click",
    startVoiceInput
  );

  $("#avatarStartMic")?.addEventListener(
    "click",
    startVoiceInput
  );

  $("#avatarStopMic")?.addEventListener(
    "click",
    stopVoiceInput
  );

  $("#newChat")?.addEventListener(
    "click",
    resetConversation
  );

  $("#clearChat")?.addEventListener(
    "click",
    resetConversation
  );

  // SIDEBAR AUTHENTICATION BUTTONS
  $("#openLoginSide")?.addEventListener("click", () => {
    $("#openLogin")?.click();
  });

  $("#openRegisterSide")?.addEventListener("click", () => {
    $("#openRegister")?.click();
  });

  $("#logoutSide")?.addEventListener("click", () => {
    $("#logoutButton")?.click();
  });

  // LANGUAGE
  language.addEventListener("change", () => {
    setMode(activeMode);

    setStatus(t("ready"));

    document.querySelectorAll(".speaker").forEach((button) => {
      button.textContent = t("listen");
    });

    if (avatarStatus) {
      avatarStatus.textContent = t("avatar");
    }
  });

  // TESLA PORTRAIT FALLBACK
  // The .p package is avatar data, not a browser renderer.
  // Keep the original portrait visible until the official
  // Flexatar renderer and required model assets are installed.
  if (avatarImage) {
    avatarImage.addEventListener("error", () => {
      if (avatarStatus) {
        avatarStatus.textContent =
          "Tesla portrait could not be loaded. Check /assets/tesla-avatar.png.";
      }
    });
  }

  if (avatarCanvas && avatarPanel) {
    avatarCanvas.hidden = true;
    avatarPanel.classList.remove("avatar-live");
  }

  if (avatarStatus) {
    avatarStatus.textContent = t("avatar");
  }

  // RESTORE CHAT HISTORY
  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (Array.isArray(saved)) {
      history = saved
        .filter(
          (item) =>
            item &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string"
        )
        .slice(-30);

      history.forEach((item) => {
        addBubble(item.role, item.content);
      });

      if (history.length) {
        welcomeCard?.setAttribute("hidden", "");
      }
    }
  } catch (_) {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (_) {}
  }

  renderFiles();
  setMode("chat");
  setStatus(t("ready"));

})();
