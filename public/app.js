
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const chat = $("#chat");
  const form = $("#composer");
  const input = $("#message");
  const send = $("#send");
  const status = $("#status");
  const language = $("#language");
  const fileInput = $("#fileInput");
  const selectedFilesEl = $("#selectedFiles");
  const welcome = $("#welcomeCard");
  const portrait = $(".avatar-box");
  const avatarStatus = $("#kakoulouFlexatarStatus");
  const sidebar = $("#sidebar");

  const API_BASE = String(
    window.NICOLA_TESLA_API_BASE || ""
  ).replace(/\/$/, "");

  const MAX_FILES = 4;
  const MAX_FILE_BYTES = 12 * 1024 * 1024;
  const HISTORY_KEY = "nicolaTeslaAI.history.v4";

  const translations = {
    en: {
      ready: "Ready when you are.",
      thinking: "Nicola Tesla AI is thinking…",
      error: "I couldn't complete that request.",
      placeholder: "Ask NICOLA TESLA AI anything…",
      send: "Send ↑",
      listen: "🔊 Listen",
      mic: "🎙️ Speak",
      micStop: "⏹ Stop listening",
      listening: "Listening… speak now.",
      unsupported: "Voice recognition is not supported in this browser.",
      speaking: "Tesla is speaking…",
      avatarReady: "Tesla is ready.",
      welcome: "Hello. I am Nicola Tesla AI. Welcome. How can I help you today?",
      newChat: "New chat",
      guest: "Guest access"
    },
    el: {
      ready: "Έτοιμος να βοηθήσω.",
      thinking: "Ο Nicola Tesla AI σκέφτεται…",
      error: "Δεν ολοκληρώθηκε το αίτημα.",
      placeholder: "Ρωτήστε τον NICOLA TESLA AI…",
      send: "Αποστολή ↑",
      listen: "🔊 Ακρόαση",
      mic: "🎙️ Μιλήστε",
      micStop: "⏹ Διακοπή ακρόασης",
      listening: "Ακούω… μιλήστε τώρα.",
      unsupported: "Η αναγνώριση φωνής δεν υποστηρίζεται.",
      speaking: "Ο Tesla μιλάει…",
      avatarReady: "Ο Tesla είναι έτοιμος.",
      welcome: "Γεια σας. Είμαι ο Nicola Tesla AI. Καλώς ήρθατε. Πώς μπορώ να σας βοηθήσω;",
      newChat: "Νέα συνομιλία",
      guest: "Επισκέπτης"
    }
  };

  const t = (key) =>
    (translations[language?.value] || translations.en)[key];

  const api = (path) => `${API_BASE}${path}`;

  let history = [];
  let conversations = [];
  let selectedFiles = [];
  let recognition = null;
  let listening = false;
  let speaking = false;
  let currentAudio = null;
  let currentObjectUrl = null;
  let currentSpeechToken = 0;

  // -----------------------------
  // SAFE MARKDOWN
  // -----------------------------

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
  }

  function renderMarkdown(value) {
    let output = escapeHtml(value);

    output = output.replace(
      /^### (.+)$/gm,
      "<h3>$1</h3>"
    );

    output = output.replace(
      /^## (.+)$/gm,
      "<h2>$1</h2>"
    );

    output = output.replace(
      /^# (.+)$/gm,
      "<h2>$1</h2>"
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
      /`([^`]+)`/g,
      "<code>$1</code>"
    );

    output = output.replace(
      /\n/g,
      "<br>"
    );

    return output;
  }

  // -----------------------------
  // CHAT HISTORY
  // -----------------------------

  function saveHistory() {
    try {
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history.slice(-30))
      );
    } catch (error) {
      console.warn("History save failed:", error);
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
      const note = document.createElement("div");
      note.className = "file-note";
      note.textContent = "📎 " + options.files.join(", ");
      bubble.appendChild(note);
    }

    chat.appendChild(bubble);
    chat.scrollTop = chat.scrollHeight;

    return bubble;
  }

  function addSpeakButton(bubble, answer) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "speaker";
    button.textContent = t("listen");

    button.addEventListener("click", () => {
      speak(answer);
    });

    bubble.appendChild(button);
  }

  function addSources(bubble, sources) {
    if (!Array.isArray(sources) || !sources.length) return;

    const box = document.createElement("div");
    box.className = "source-list";

    const heading = document.createElement("strong");
    heading.textContent = language.value === "el"
      ? "Πηγές"
      : "Sources";

    box.appendChild(heading);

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
      } catch (_) {}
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

        const image = document.createElement("img");
        image.src = url.href;
        image.alt = item.description || "Research image";
        image.loading = "lazy";
        image.style.maxWidth = "180px";
        image.style.maxHeight = "150px";
        image.style.objectFit = "cover";
        image.style.margin = "5px";
        image.style.borderRadius = "10px";

        wrap.appendChild(image);
      } catch (_) {}
    });

    if (wrap.children.length) {
      bubble.appendChild(wrap);
    }
  }

  // -----------------------------
  // CONVERSATION SIDEBAR
  // -----------------------------

  function saveConversation() {
    if (!history.length) return;

    const firstQuestion = history.find(
      item => item.role === "user"
    );

    if (!firstQuestion) return;

    const existing = conversations.find(
      item => item.id === activeConversationId
    );

    if (existing) {
      existing.messages = history.slice(-30);
      existing.title = firstQuestion.content.slice(0, 45);
    } else {
      activeConversationId = String(Date.now());

      conversations.unshift({
        id: activeConversationId,
        title: firstQuestion.content.slice(0, 45),
        messages: history.slice(-30)
      });
    }

    conversations = conversations.slice(0, 30);

    try {
      localStorage.setItem(
        "nicolaTeslaAI.conversations",
        JSON.stringify(conversations)
      );
    } catch (error) {
      console.warn(error);
    }

    renderConversationList();
  }

  let activeConversationId = null;

  function renderConversationList() {
    const list = $("#historyList");
    if (!list) return;

    list.innerHTML = "";

    conversations.forEach((conversation) => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "history-item";
      button.textContent = conversation.title || "Conversation";

      button.addEventListener("click", () => {
        openConversation(conversation.id);
        closeSidebar();
      });

      list.appendChild(button);
    });
  }

  function openConversation(id) {
    const conversation = conversations.find(
      item => item.id === id
    );

    if (!conversation) return;

    stopSpeaking();

    activeConversationId = id;
    history = conversation.messages.slice();

    chat.innerHTML = "";

    history.forEach((item) => {
      const bubble = addBubble(item.role, item.content);

      if (item.role === "assistant") {
        addSpeakButton(bubble, item.content);
      }
    });

    if (welcome) welcome.style.display = "none";

    chat.scrollTop = chat.scrollHeight;
  }

  function newChat() {
    stopSpeaking();

    history = [];
    activeConversationId = null;

    chat.innerHTML = "";

    if (welcome) {
      welcome.style.display = "";
    }

    input.value = "";
    selectedFiles = [];
    renderFiles();

    status.textContent = t("ready");
    closeSidebar();
  }

  function closeSidebar() {
    document.body.classList.remove("sidebar-open");
  }

  $("#newChat")?.addEventListener("click", newChat);

  $("#clearChat")?.addEventListener("click", () => {
    newChat();

    conversations = [];

    localStorage.removeItem(
      "nicolaTeslaAI.conversations"
    );

    renderConversationList();
  });

  $("#menuToggle")?.addEventListener("click", () => {
    document.body.classList.toggle("sidebar-open");
  });

  // -----------------------------
  // LOGIN FROM LEFT MENU
  // -----------------------------

  function openLogin() {
    closeSidebar();
    $("#openLogin")?.click();
  }

  function openRegister() {
    closeSidebar();
    $("#openRegister")?.click();
  }

  // Add account controls to the left sidebar.
  function setupSidebarAccount() {
    const bottom = $(".side-bottom");

    if (!bottom || $("#sidebarAccountActions")) return;

    const actions = document.createElement("div");
    actions.id = "sidebarAccountActions";

    actions.style.display = "grid";
    actions.style.gap = "8px";
    actions.style.marginBottom = "12px";

    const login = document.createElement("button");
    login.type = "button";
    login.className = "side-button";
    login.textContent = "Log in";
    login.addEventListener("click", openLogin);

    const register = document.createElement("button");
    register.type = "button";
    register.className = "side-button";
    register.textContent = "Create account";
    register.addEventListener("click", openRegister);

    const logout = document.createElement("button");
    logout.type = "button";
    logout.className = "side-button";
    logout.textContent = "Log out";
    logout.hidden = true;

    logout.addEventListener("click", () => {
      $("#logoutButton")?.click();
      closeSidebar();
    });

    actions.append(login, register, logout);

    bottom.insertBefore(actions, bottom.firstChild);

    // Keep sidebar buttons in sync with Firebase auth UI.
    const sync = () => {
      const topLogin = $("#openLogin");
      const topRegister = $("#openRegister");
      const topLogout = $("#logoutButton");

      login.hidden = topLogin?.hidden || false;
      register.hidden = topRegister?.hidden || false;
      logout.hidden = topLogout?.hidden || true;
    };

    sync();

    const observer = new MutationObserver(sync);

    [$("#openLogin"), $("#openRegister"), $("#logoutButton")]
      .filter(Boolean)
      .forEach((element) => {
        observer.observe(element, {
          attributes: true,
          attributeFilter: ["hidden"]
        });
      });
  }

  // -----------------------------
  // TESLA LIGHTNING EFFECT
  // -----------------------------

  function createLightningLayer() {
    if (!portrait) return null;

    const layer = document.createElement("div");
    layer.id = "teslaLightning";

    Object.assign(layer.style, {
      position: "absolute",
      inset: "8px",
      overflow: "hidden",
      pointerEvents: "none",
      borderRadius: "14px",
      zIndex: "3",
      opacity: "0",
      transition: "opacity .2s ease"
    });

    portrait.style.position = "relative";
    portrait.style.overflow = "hidden";

    portrait.appendChild(layer);

    const style = document.createElement("style");

    style.textContent = `
      #teslaLightning .electric-flash {
        position:absolute;
        top:-10%;
        left:var(--x);
        width:3px;
        height:120%;
        opacity:0;
        background:linear-gradient(
          to bottom,
          transparent,
          #55eaff,
          #ffffff,
          #9d7cff,
          transparent
        );
        box-shadow:
          0 0 8px #35dfff,
          0 0 18px #657aff,
          0 0 30px #a855ff;
        transform:rotate(var(--angle));
        animation:teslaElectric .65s infinite;
        animation-delay:var(--delay);
      }

      @keyframes teslaElectric {
        0%,60%,100% { opacity:0; }
        65% { opacity:1; }
        70% { opacity:.15; }
        76% { opacity:.95; }
        82% { opacity:0; }
      }

      .avatar-box.is-speaking {
        box-shadow:
          0 0 16px #25dfff,
          0 0 35px #4e70ff,
          0 0 55px #934dff;
        animation:teslaPulse 1.2s ease-in-out infinite;
      }

      @keyframes teslaPulse {
        0%,100% { filter:brightness(1); }
        50% { filter:brightness(1.25); }
      }

      #teslaLightning .electric-glow {
        position:absolute;
        inset:0;
        background:radial-gradient(
          ellipse at 50% 35%,
          #168fff33,
          transparent 70%
        );
        animation:teslaGlow .7s infinite alternate;
      }

      @keyframes teslaGlow {
        from { opacity:.2; }
        to { opacity:1; }
      }

      #teslaMicrophone {
        padding:9px 13px;
        border:1px solid #35d5d0;
        border-radius:10px;
        background:#12374b;
        color:white;
        font-size:12px;
      }

      #teslaMicrophone.listening {
        background:#a12e49;
        border-color:#ff718f;
      }
    `;

    document.head.appendChild(style);

    layer.innerHTML = `
      <div class="electric-glow"></div>
      <span class="electric-flash" style="--x:12%;--angle:8deg;--delay:0s"></span>
      <span class="electric-flash" style="--x:28%;--angle:-12deg;--delay:.2s"></span>
      <span class="electric-flash" style="--x:50%;--angle:7deg;--delay:.35s"></span>
      <span class="electric-flash" style="--x:72%;--angle:-9deg;--delay:.1s"></span>
      <span class="electric-flash" style="--x:88%;--angle:13deg;--delay:.4s"></span>
    `;

    return layer;
  }

  const lightningLayer = createLightningLayer();

  function setTeslaSpeaking(active) {
    portrait?.classList.toggle("is-speaking", active);

    if (lightningLayer) {
      lightningLayer.style.opacity = active ? "1" : "0";
    }

    if (avatarStatus) {
      avatarStatus.textContent = active
        ? t("speaking")
        : t("avatarReady");
    }
  }

  // -----------------------------
  // VOICE OUTPUT
  // -----------------------------

  function stopSpeaking() {
    currentSpeechToken++;

    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    speaking = false;
    setTeslaSpeaking(false);
  }

  function browserSpeak(value, token) {
    return new Promise((resolve, reject) => {
      if (!("speechSynthesis" in window)) {
        reject(new Error("Speech is not supported."));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(
        String(value).slice(0, 4000)
      );

      utterance.lang = language.value === "el"
        ? "el-GR"
        : "en-GB";

      utterance.rate = 0.94;
      utterance.pitch = 0.92;

      const voices = window.speechSynthesis.getVoices();

      const voice = voices.find((item) =>
        item.lang.toLowerCase().startsWith(
          language.value === "el" ? "el" : "en"
        )
      );

      if (voice) utterance.voice = voice;

      utterance.onend = () => {
        if (token === currentSpeechToken) resolve();
      };

      utterance.onerror = (error) => {
        if (token === currentSpeechToken) reject(error);
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  async function speak(value) {
    const answer = String(value || "").trim();
    if (!answer) return;

    stopSpeaking();

    const token = currentSpeechToken;

    speaking = true;
    setTeslaSpeaking(true);
    status.textContent = t("speaking");

    try {
      // The current server may not provide /api/voice.
      // If it is unavailable, use browser speech automatically.
      const response = await fetch(api("/api/voice"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: answer.slice(0, 4000),
          language: language.value
        })
      });

      if (!response.ok) {
        throw new Error("Server voice endpoint unavailable.");
      }

      const blob = await response.blob();

      if (!blob.size) {
        throw new Error("Empty voice response.");
      }

      currentObjectUrl = URL.createObjectURL(blob);
      currentAudio = new Audio(currentObjectUrl);

      currentAudio.onended = () => {
        if (token !== currentSpeechToken) return;

        stopSpeaking();
        status.textContent = t("ready");
      };

      currentAudio.onerror = async () => {
        if (token !== currentSpeechToken) return;

        try {
          await browserSpeak(answer, token);
        } catch (error) {
          console.error("Speech fallback failed:", error);
        }

        if (token === currentSpeechToken) {
          stopSpeaking();
          status.textContent = t("ready");
        }
      };

      await currentAudio.play();

    } catch (error) {
      console.warn("Using browser speech:", error);

      try {
        await browserSpeak(answer, token);
      } catch (speechError) {
        console.error("Speech error:", speechError);
        status.textContent = "Voice could not be played.";
      }

      if (token === currentSpeechToken) {
        stopSpeaking();
        status.textContent = t("ready");
      }
    }
  }

  // -----------------------------
  // MICROPHONE
  // -----------------------------

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  function setupMicrophone() {
    const microphone = document.createElement("button");

    microphone.type = "button";
    microphone.id = "teslaMicrophone";
    microphone.textContent = t("mic");

    const tools = $(".tool-group");

    if (tools) {
      tools.appendChild(microphone);
    } else {
      form.insertAdjacentElement("afterend", microphone);
    }

    if (!SpeechRecognition) {
      microphone.addEventListener("click", () => {
        status.textContent = t("unsupported");
      });
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    function updateRecognitionLanguage() {
      recognition.lang = language.value === "el"
        ? "el-GR"
        : "en-GB";
    }

    updateRecognitionLanguage();

    recognition.onstart = () => {
      listening = true;
      microphone.textContent = t("micStop");
      microphone.classList.add("listening");
      status.textContent = t("listening");
    };

    recognition.onresult = (event) => {
      const spokenText =
        event.results[0][0].transcript.trim();

      if (spokenText) {
        input.value = spokenText;
        submit(spokenText);
      }
    };

    recognition.onerror = (event) => {
      console.warn("Microphone error:", event.error);

      status.textContent = event.error === "not-allowed"
        ? "Please allow microphone access in Chrome."
        : "Microphone problem. Please try again.";
    };

    recognition.onend = () => {
      listening = false;
      microphone.textContent = t("mic");
      microphone.classList.remove("listening");
    };

    microphone.addEventListener("click", () => {
      if (listening) {
        recognition.stop();
        return;
      }

      stopSpeaking();
      updateRecognitionLanguage();

      try {
        recognition.start();
      } catch (error) {
        console.warn(error);
      }
    });
  }

  // -----------------------------
  // FILE ATTACHMENTS
  // -----------------------------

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

      const duplicate = selectedFiles.some(
        item => item.name === file.name &&
          item.size === file.size &&
          item.lastModified === file.lastModified
      );

      if (!duplicate) selectedFiles.push(file);
    }

    renderFiles();
  }

  fileInput?.addEventListener("change", () => {
    addFiles(fileInput.files);
    fileInput.value = "";
  });

  // -----------------------------
  // AI REQUEST
  // -----------------------------

  async function submit(prefill) {
    const question = String(
      prefill ?? input.value
    ).trim();

    if ((!question && !selectedFiles.length) || send.disabled) {
      return;
    }

    stopSpeaking();

    const files = [...selectedFiles];

    const visibleQuestion = question ||
      "Please examine the attached file(s).";

    if (welcome) welcome.style.display = "none";

    input.value = "";
    selectedFiles = [];
    renderFiles();

    history.push({
      role: "user",
      content: visibleQuestion
    });

    addBubble("user", visibleQuestion, {
      files: files.map(file => file.name)
    });

    send.disabled = true;
    status.textContent = t("thinking");

    const pending = addBubble("assistant", t("thinking"));

    try {
      const payload = new FormData();

      payload.append(
        "messages",
        JSON.stringify(history.slice(-16))
      );

      payload.append("language", language.value);
      payload.append(
        "webSearch",
        String(Boolean($("#webSearch")?.checked))
      );

      files.forEach(file => {
        payload.append("files", file, file.name);
      });

      const response = await fetch(
        api("/api/chat"),
        {
          method: "POST",
          body: payload
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Request failed (${response.status})`
        );
      }

      const answer = String(data.reply || "").trim();

      if (!answer) {
        throw new Error("The AI returned an empty answer.");
      }

      pending.innerHTML = "";

      addImages(pending, data.images);

      const answerText = document.createElement("div");
      answerText.innerHTML = renderMarkdown(answer);
      pending.appendChild(answerText);

      addSources(pending, data.sources);
      addSpeakButton(pending, answer);

      history.push({
        role: "assistant",
        content: answer
      });

      saveHistory();
      saveConversation();

      status.textContent = t("ready");

      // Automatically speak the answer.
      speak(answer);

    } catch (error) {
      console.error("AI request failed:", error);

      pending.textContent =
        `${t("error")} ${error.message}`;

      status.textContent = "Connection problem.";

    } finally {
      send.disabled = false;
      input.focus();
    }
  }

  // -----------------------------
  // FORM AND LANGUAGE
  // -----------------------------

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });

  input?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  });

  language?.addEventListener("change", () => {
    input.placeholder = t("placeholder");
    send.textContent = t("send");

    const microphone = $("#teslaMicrophone");

    if (microphone) {
      microphone.textContent = listening
        ? t("micStop")
        : t("mic");
    }

    if (recognition) {
      recognition.lang = language.value === "el"
        ? "el-GR"
        : "en-GB";
    }

    status.textContent = t("ready");
  });

  // -----------------------------
  // WELCOME SPEECH
  // -----------------------------

  $("#speakWelcome")?.addEventListener("click", () => {
    speak(t("welcome"));
  });

  // -----------------------------
  // SUGGESTED QUESTIONS
  // -----------------------------

  document.querySelectorAll("[data-prompt]").forEach(
    button => {
      button.addEventListener("click", () => {
        submit(button.dataset.prompt);
      });
    }
  );

  // -----------------------------
  // RESTORE LOCAL HISTORY
  // -----------------------------

  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (Array.isArray(saved) && saved.length) {
      history = saved.slice(-30);

      if (welcome) welcome.style.display = "none";

      history.forEach(item => {
        const bubble = addBubble(item.role, item.content);

        if (item.role === "assistant") {
          addSpeakButton(bubble, item.content);
        }
      });
    }

    const savedConversations = JSON.parse(
      localStorage.getItem("nicolaTeslaAI.conversations") || "[]"
    );

    if (Array.isArray(savedConversations)) {
      conversations = savedConversations.slice(0, 30);
    }

  } catch (error) {
    console.warn("Could not restore history:", error);
  }

  // -----------------------------
  // INITIALISE
  // -----------------------------

  setupMicrophone();
  setupSidebarAccount();
  renderConversationList();

  input.placeholder = t("placeholder");
  send.textContent = t("send");

  if (avatarStatus) {
    avatarStatus.textContent = t("avatarReady");
  }

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  console.log(
    "NICOLA TESLA AI: chat, files, web search, sidebar and voice initialised."
  );
})();
