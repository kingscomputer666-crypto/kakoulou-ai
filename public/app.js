
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  // Correct selectors matching the current index.html
  const chat = $("#chat");
  const form = $("#composer");
  const input = $("#message");
  const send = $("#send");
  const status = $("#status");
  const language = $("#language");
  const welcome = $("#welcomeCard");
  const avatarBox = $(".avatar-box");
  const avatarStatus = $("#kakoulouFlexatarStatus");
  const fileInput = $("#fileInput");
  const selectedFilesBox = $("#selectedFiles");
  const webSearch = $("#webSearch");

  const API_BASE = String(window.NICOLA_TESLA_API_BASE || "").replace(/\/$/, "");
  const HISTORY_KEY = "nicolaTeslaAI.history.v4";

  const translations = {
    en: {
      ready: "Ready when you are.",
      thinking: "Nicola Tesla AI is thinking…",
      error: "I couldn't complete that request.",
      placeholder: "Ask Nicola Tesla AI anything…",
      send: "Send ↑",
      listen: "🔊 Listen",
      mic: "🎙️ Speak",
      micStop: "⏹ Stop listening",
      listening: "Listening… speak now.",
      notSupported: "Voice recognition is not supported in this browser.",
      welcome: "Hello. I am Nicola Tesla AI. Welcome. How can I help you today?",
      avatarReady: "Tesla is ready.",
      speaking: "Tesla is speaking…"
    },
    el: {
      ready: "Έτοιμος να βοηθήσω.",
      thinking: "Ο Nicola Tesla AI σκέφτεται…",
      error: "Δεν ολοκληρώθηκε το αίτημα.",
      placeholder: "Ρωτήστε τον Nicola Tesla AI…",
      send: "Αποστολή ↑",
      listen: "🔊 Ακρόαση",
      mic: "🎙️ Μιλήστε",
      micStop: "⏹ Διακοπή ακρόασης",
      listening: "Ακούω… μιλήστε τώρα.",
      notSupported: "Η αναγνώριση φωνής δεν υποστηρίζεται σε αυτόν τον browser.",
      welcome: "Γεια σας. Είμαι ο Nicola Tesla AI. Καλώς ήρθατε. Πώς μπορώ να σας βοηθήσω;",
      avatarReady: "Ο Tesla είναι έτοιμος.",
      speaking: "Ο Tesla μιλάει…"
    }
  };

  const t = key => (translations[language?.value] || translations.en)[key];
  const api = path => `${API_BASE}${path}`;

  let history = [];
  let recognition = null;
  let listening = false;
  let currentAudio = null;
  let selectedFiles = [];
  let isSending = false;

  // --------------------------------------------------
  // SIDEBAR AND FIREBASE BUTTONS
  // --------------------------------------------------

  function closeSidebar() {
    document.body.classList.remove("sidebar-open");

    const button = $("#menuToggle");
    if (button) button.setAttribute("aria-expanded", "false");
  }

  function toggleSidebar() {
    const opened = document.body.classList.toggle("sidebar-open");

    const button = $("#menuToggle");
    if (button) button.setAttribute("aria-expanded", String(opened));
  }

  function setupSidebar() {
    const sidebar = $("#sidebar");
    const menuButton = $("#menuToggle");
    const backdrop = $("#sidebarBackdrop");

    if (!sidebar || !menuButton) {
      console.error("Sidebar or menu button is missing.");
      return;
    }

    // Remove any inline menu handler before installing one handler.
    menuButton.removeAttribute("onclick");

    menuButton.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      toggleSidebar();
    });

    backdrop?.addEventListener("click", closeSidebar);

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeSidebar();
    });

    // Move the existing Firebase buttons into the sidebar.
    // Their IDs remain unchanged, so firebase-auth.js continues working.
    let accountArea = $("#sidebarAccountControls");

    if (!accountArea) {
      accountArea = document.createElement("div");
      accountArea.id = "sidebarAccountControls";
      accountArea.style.cssText =
        "display:flex;flex-direction:column;gap:8px;margin-top:12px;";

      const accountInfo = $("#accountInfo");

      if (accountInfo) {
        accountInfo.insertAdjacentElement("afterend", accountArea);
      } else {
        sidebar.appendChild(accountArea);
      }
    }

    const login = $("#openLogin");
    const register = $("#openRegister");
    const logout = $("#logoutButton");

    [login, register, logout].forEach(button => {
      if (!button) return;

      button.classList.add("side-button");
      button.style.width = "100%";
      button.style.textAlign = "left";
      button.style.display = button.hidden ? "none" : "block";
      accountArea.appendChild(button);
    });

    // Firebase changes the hidden property when login state changes.
    // Keep the moved buttons visible/hidden correctly.
    const syncButtons = () => {
      [login, register, logout].forEach(button => {
        if (button) button.style.display = button.hidden ? "none" : "block";
      });
    };

    [login, register, logout].forEach(button => {
      if (!button) return;

      new MutationObserver(syncButtons).observe(button, {
        attributes: true,
        attributeFilter: ["hidden"]
      });
    });

    syncButtons();

    // Close the sidebar after choosing a sidebar item.
    sidebar.addEventListener("click", event => {
      const button = event.target.closest("button");

      if (button && window.innerWidth <= 900) {
        closeSidebar();
      }
    });

    // Hide the original topbar account area after moving its buttons.
    const topbar = $(".topbar");
    if (topbar) {
      const actions = $$(".top-actions", topbar);
      if (actions.length > 1) {
        actions[1].style.display = "none";
      }
    }

    // Add a visible backdrop if the HTML doesn't already contain one.
    if (!$("#sidebarBackdrop")) {
      const newBackdrop = document.createElement("div");
      newBackdrop.id = "sidebarBackdrop";
      newBackdrop.style.cssText =
        "display:none;position:fixed;inset:0;background:#0009;z-index:45;";
      document.body.appendChild(newBackdrop);

      newBackdrop.addEventListener("click", closeSidebar);
    }

    // Ensure mobile sidebar positioning works even if old CSS differs.
    const style = document.createElement("style");
    style.textContent = `
      @media(max-width:900px) {
        #sidebar {
          position:fixed !important;
          z-index:50 !important;
          top:0 !important;
          left:0 !important;
          bottom:0 !important;
          width:min(290px,85vw) !important;
          height:100dvh !important;
          overflow-y:auto !important;
          transform:translateX(-110%);
          visibility:hidden;
          pointer-events:none;
          transition:transform .25s ease, visibility .25s ease;
          box-shadow:15px 0 45px #0007;
        }

        body.sidebar-open #sidebar {
          transform:translateX(0) !important;
          visibility:visible !important;
          pointer-events:auto !important;
        }

        body.sidebar-open #sidebarBackdrop {
          display:block !important;
        }

        #menuToggle {
          display:inline-flex !important;
          align-items:center;
          justify-content:center;
          min-width:44px;
          min-height:44px;
          position:relative;
          z-index:60;
          touch-action:manipulation;
        }
      }

      #sidebarAccountControls .side-button {
        display:block;
        padding:12px;
        border:1px solid #2b3547;
        border-radius:10px;
        background:#171e2c;
        color:#edf3fb;
      }

      .tesla-microphone {
        padding:10px 13px;
        border:1px solid #40cfc6;
        border-radius:11px;
        background:#103750;
        color:white;
      }

      .bubble .speaker-button {
        display:block;
        margin-top:12px;
        padding:8px 12px;
        border:1px solid #40516a;
        border-radius:18px;
        background:#202a3a;
        color:white;
      }
    `;
    document.head.appendChild(style);
  }

  // --------------------------------------------------
  // TEXT AND CHAT
  // --------------------------------------------------

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function renderMarkdown(value) {
    let output = escapeHtml(value);

    output = output.replace(/^### (.+)$/gm, "<h3>$1</h3>");
    output = output.replace(/^## (.+)$/gm, "<h2>$1</h2>");
    output = output.replace(/^# (.+)$/gm, "<h2>$1</h2>");
    output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/\*(.+?)\*/g, "<em>$1</em>");
    output = output.replace(/`([^`]+)`/g, "<code>$1</code>");
    output = output.replace(/\n/g, "<br>");

    return output;
  }

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(-30)));
    } catch (error) {
      console.warn("History could not be saved.", error);
    }
  }

  function addBubble(role, content) {
    const bubble = document.createElement("article");
    bubble.className = `bubble ${role}`;

    if (role === "assistant") {
      bubble.innerHTML = renderMarkdown(content);
    } else {
      bubble.textContent = content;
    }

    chat?.appendChild(bubble);

    if (chat) chat.scrollTop = chat.scrollHeight;

    return bubble;
  }

  function addSpeakButton(bubble, answer) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "speaker-button";
    button.textContent = t("listen");
    button.addEventListener("click", () => speak(answer));
    bubble.appendChild(button);
  }

  // --------------------------------------------------
  // TESLA LIGHTNING EFFECT
  // --------------------------------------------------

  function createLightningLayer() {
    if (!avatarBox) return null;

    let layer = $("#teslaLightning");

    if (!layer) {
      layer = document.createElement("div");
      layer.id = "teslaLightning";

      Object.assign(layer.style, {
        position: "absolute",
        inset: "0",
        overflow: "hidden",
        pointerEvents: "none",
        borderRadius: "inherit",
        zIndex: "2",
        opacity: "0",
        transition: "opacity .25s ease"
      });

      avatarBox.style.position = "relative";
      avatarBox.style.overflow = "hidden";
      avatarBox.appendChild(layer);
    }

    layer.innerHTML = `
      <div class="electric-glow"></div>
      <span class="electric-flash" style="--x:12%;--angle:8deg;--delay:0s"></span>
      <span class="electric-flash" style="--x:28%;--angle:-12deg;--delay:.2s"></span>
      <span class="electric-flash" style="--x:50%;--angle:7deg;--delay:.35s"></span>
      <span class="electric-flash" style="--x:72%;--angle:-9deg;--delay:.1s"></span>
      <span class="electric-flash" style="--x:88%;--angle:13deg;--delay:.4s"></span>
    `;

    const style = document.createElement("style");
    style.textContent = `
      #teslaLightning .electric-flash {
        position:absolute;
        width:3px;
        height:100%;
        top:0;
        left:var(--x);
        opacity:0;
        background:linear-gradient(to bottom,transparent,#8afaff,#fff,#8a65ff,transparent);
        box-shadow:0 0 9px #35dfff,0 0 20px #657aff,0 0 35px #a855ff;
        transform:rotate(var(--angle));
        animation:teslaElectric .7s ease-out infinite;
        animation-delay:var(--delay);
      }

      #teslaLightning .electric-glow {
        position:absolute;
        inset:0;
        background:radial-gradient(ellipse at 50% 30%,#1c9fff33,transparent 65%);
        animation:teslaGlow .8s infinite alternate;
      }

      @keyframes teslaElectric {
        0%,65%,100% {opacity:0}
        68% {opacity:1}
        72% {opacity:.15}
        76% {opacity:.9}
        82% {opacity:0}
      }

      @keyframes teslaGlow {
        from {opacity:.25}
        to {opacity:.95}
      }
    `;

    document.head.appendChild(style);
    return layer;
  }

  const lightningLayer = createLightningLayer();

  function setTeslaSpeaking(active) {
    if (lightningLayer) lightningLayer.style.opacity = active ? "1" : "0";

    if (avatarBox) {
      avatarBox.style.boxShadow = active
        ? "0 0 18px #25dfff,0 0 35px #4e70ff,0 0 55px #934dff"
        : "";
    }

    if (avatarStatus) {
      avatarStatus.textContent = active ? t("speaking") : t("avatarReady");
    }
  }

  // --------------------------------------------------
  // SPEECH
  // --------------------------------------------------

  function stopSpeaking() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.src = "";
      currentAudio = null;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    setTeslaSpeaking(false);
    if (status) status.textContent = t("ready");
  }

  function browserSpeak(value) {
    return new Promise((resolve, reject) => {
      if (!("speechSynthesis" in window)) {
        reject(new Error("Speech is unavailable."));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(String(value).slice(0, 4000));
      utterance.lang = language?.value === "el" ? "el-GR" : "en-GB";
      utterance.rate = 0.94;
      utterance.pitch = 0.92;

      const voices = window.speechSynthesis.getVoices();
      const voice = voices.find(item =>
        item.lang.toLowerCase().startsWith(language?.value === "el" ? "el" : "en")
      );

      if (voice) utterance.voice = voice;

      utterance.onend = resolve;
      utterance.onerror = reject;
      window.speechSynthesis.speak(utterance);
    });
  }

  async function speak(value) {
    const answer = String(value || "").trim();
    if (!answer) return;

    stopSpeaking();
    setTeslaSpeaking(true);
    if (status) status.textContent = t("speaking");

    try {
      const response = await fetch(api("/api/voice"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: answer.slice(0, 4500),
          language: language?.value || "en"
        })
      });

      if (!response.ok) throw new Error("Server voice unavailable.");

      const audioBlob = await response.blob();
      if (!audioBlob.size) throw new Error("Empty audio response.");

      const audioUrl = URL.createObjectURL(audioBlob);
      currentAudio = new Audio(audioUrl);

      currentAudio.onended = () => {
        URL.revokeObjectURL(audioUrl);
        currentAudio = null;
        setTeslaSpeaking(false);
        if (status) status.textContent = t("ready");
      };

      currentAudio.onerror = async () => {
        URL.revokeObjectURL(audioUrl);
        currentAudio = null;

        try {
          await browserSpeak(answer);
        } catch (error) {
          console.warn("Browser speech failed:", error);
        }

        setTeslaSpeaking(false);
        if (status) status.textContent = t("ready");
      };

      await currentAudio.play();
    } catch (error) {
      console.warn("Using browser speech:", error);

      try {
        await browserSpeak(answer);
      } catch (speechError) {
        console.warn("Speech error:", speechError);
      }

      setTeslaSpeaking(false);
      if (status) status.textContent = t("ready");
    }
  }

  // --------------------------------------------------
  // MICROPHONE
  // --------------------------------------------------

  function setupMicrophone() {
    if (!form || !input) return;

    let microphone = $("#teslaMicrophone");

    if (!microphone) {
      microphone = document.createElement("button");
      microphone.type = "button";
      microphone.id = "teslaMicrophone";
      microphone.className = "tesla-microphone";
      microphone.textContent = t("mic");

      const tools = $(".tool-group", form);
      if (tools) tools.appendChild(microphone);
      else form.appendChild(microphone);
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      microphone.addEventListener("click", () => {
        if (status) status.textContent = t("notSupported");
      });
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    function updateRecognitionLanguage() {
      recognition.lang = language?.value === "el" ? "el-GR" : "en-GB";
    }

    updateRecognitionLanguage();

    recognition.onstart = () => {
      listening = true;
      microphone.textContent = t("micStop");
      if (status) status.textContent = t("listening");
    };

    recognition.onresult = event => {
      const spokenText = event.results[0][0].transcript.trim();
      input.value = spokenText;
      if (spokenText) submit(spokenText);
    };

    recognition.onerror = event => {
      console.warn("Microphone error:", event.error);
      if (status) {
        status.textContent = event.error === "not-allowed"
          ? "Please allow microphone access in Chrome."
          : "Microphone problem. Please try again.";
      }
    };

    recognition.onend = () => {
      listening = false;
      microphone.textContent = t("mic");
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

  // --------------------------------------------------
  // FILE ATTACHMENTS
  // --------------------------------------------------

  function updateSelectedFiles() {
    if (!selectedFilesBox) return;

    selectedFilesBox.innerHTML = "";

    selectedFiles.forEach((file, index) => {
      const chip = document.createElement("span");
      chip.className = "file-chip";
      chip.textContent = file.name;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Remove ${file.name}`);

      remove.addEventListener("click", () => {
        selectedFiles.splice(index, 1);
        updateSelectedFiles();
      });

      chip.appendChild(remove);
      selectedFilesBox.appendChild(chip);
    });
  }

  fileInput?.addEventListener("change", () => {
    const incoming = [...(fileInput.files || [])];

    for (const file of incoming) {
      if (selectedFiles.length >= 4) break;

      if (file.size > 12 * 1024 * 1024) {
        alert(`${file.name} is larger than 12 MB and was not added.`);
        continue;
      }

      if (!selectedFiles.some(existing =>
        existing.name === file.name && existing.size === file.size
      )) {
        selectedFiles.push(file);
      }
    }

    updateSelectedFiles();
    fileInput.value = "";
  });

  // --------------------------------------------------
  // SEND MESSAGE
  // --------------------------------------------------

  async function submit(prefill) {
    const question = String(prefill ?? input?.value ?? "").trim();

    if (!question || isSending) return;

    stopSpeaking();

    if (welcome) welcome.style.display = "none";
    if (input) input.value = "";

    history.push({ role: "user", content: question });
    addBubble("user", question);

    isSending = true;
    if (send) send.disabled = true;
    if (status) status.textContent = t("thinking");

    const pending = addBubble("assistant", t("thinking"));

    try {
      const payload = new FormData();

      payload.append("messages", JSON.stringify(history.slice(-16)));
      payload.append("language", language?.value || "en");
      payload.append("webSearch", webSearch?.checked ? "true" : "false");

      selectedFiles.forEach(file => payload.append("files", file));

      const response = await fetch(api("/api/chat"), {
        method: "POST",
        body: payload
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      const answer = String(data.reply || data.message || data.answer || "").trim();

      if (!answer) throw new Error("The AI returned an empty answer.");

      pending.innerHTML = renderMarkdown(answer);
      addSpeakButton(pending, answer);

      if (Array.isArray(data.sources) && data.sources.length) {
        const sourceList = document.createElement("div");
        sourceList.className = "source-list";

        data.sources.forEach(source => {
          const url = typeof source === "string" ? source : source.url;
          if (!url) return;

          try {
            const parsed = new URL(url);
            if (!["http:", "https:"].includes(parsed.protocol)) return;

            const link = document.createElement("a");
            link.href = parsed.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = typeof source === "string"
              ? parsed.hostname
              : (source.title || parsed.hostname);

            sourceList.appendChild(link);
          } catch {
            // Ignore invalid source links.
          }
        });

        pending.appendChild(sourceList);
      }

      history.push({ role: "assistant", content: answer });
      saveHistory();

      selectedFiles = [];
      updateSelectedFiles();

      if (status) status.textContent = t("ready");

      // Automatically speak the answer.
      speak(answer);

    } catch (error) {
      console.error("AI request failed:", error);
      pending.textContent = `${t("error")} ${error.message}`;

      if (status) status.textContent = "Connection problem.";
    } finally {
      isSending = false;
      if (send) send.disabled = false;
      input?.focus();
    }
  }

  // --------------------------------------------------
  // WELCOME SPEECH AND LANGUAGE
  // --------------------------------------------------

  $("#speakWelcome")?.addEventListener("click", () => {
    speak(t("welcome"));
  });

  language?.addEventListener("change", () => {
    if (input) input.placeholder = t("placeholder");
    if (send) send.textContent = t("send");

    const microphone = $("#teslaMicrophone");
    if (microphone) microphone.textContent = listening ? t("micStop") : t("mic");

    if (recognition) {
      recognition.lang = language.value === "el" ? "el-GR" : "en-GB";
    }

    if (avatarStatus) avatarStatus.textContent = t("avatarReady");
    if (status) status.textContent = t("ready");
  });

  // --------------------------------------------------
  // SUGGESTED PROMPTS
  // --------------------------------------------------

  $$("[data-prompt]").forEach(button => {
    button.addEventListener("click", () => submit(button.dataset.prompt));
  });

  // --------------------------------------------------
  // CHAT FORM AND SIDEBAR CHAT CONTROLS
  // --------------------------------------------------

  form?.addEventListener("submit", event => {
    event.preventDefault();
    submit();
  });

  $("#newChat")?.addEventListener("click", () => {
    history = [];
    if (chat) chat.innerHTML = "";
    if (welcome) welcome.style.display = "";
    saveHistory();
    if (input) input.value = "";
    closeSidebar();
    if (status) status.textContent = t("ready");
  });

  $("#clearChat")?.addEventListener("click", () => {
    history = [];
    if (chat) chat.innerHTML = "";
    if (welcome) welcome.style.display = "";
    saveHistory();
    closeSidebar();
  });

  // --------------------------------------------------
  // RESTORE HISTORY
  // --------------------------------------------------

  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");

    if (Array.isArray(saved)) {
      history = saved.slice(-30);

      history.forEach(item => {
        if (!item || !["user", "assistant"].includes(item.role)) return;
        const bubble = addBubble(item.role, String(item.content || ""));
        if (item.role === "assistant") {
          addSpeakButton(bubble, String(item.content || ""));
        }
      });

      if (history.length && welcome) welcome.style.display = "none";
    }
  } catch (error) {
    console.warn("Could not restore chat history.", error);
  }

  // --------------------------------------------------
  // INITIALISE
  // --------------------------------------------------

  setupSidebar();
  setupMicrophone();

  if (input) input.placeholder = t("placeholder");
  if (send) send.textContent = t("send");
  if (avatarStatus) avatarStatus.textContent = t("avatarReady");

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
  }

  console.log("NICOLA TESLA AI initialised.");
})();
