
(() => {
  "use strict";

  // ==========================================
  // NICOLA TESLA AI - MAIN APPLICATION
  // ==========================================

  const API_BASE = window.NICOLA_TESLA_API_BASE || "";

  const $ = (selector) => document.querySelector(selector);

  const elements = {
    sidebar: $("#sidebar"),
    menuToggle: $("#menuToggle"),
    sidebarBackdrop: $("#sidebarBackdrop"),

    welcome: $("#welcome"),
    chat: $("#chat"),
    messages: $("#messages"),

    composer: $("#composer"),
    message: $("#message"),
    send: $("#send"),
    status: $("#status"),

    language: $("#languageSelect"),

    fileInput: $("#fileInput"),
    attachButton: $("#attachButton"),
    selectedFiles: $("#selectedFiles"),

    webSearch: $("#webSearch"),

    micButton: $("#micButton"),
    voiceButton: $("#voiceButton"),
    speakWelcome: $("#speakWelcome"),

    newChat: $("#newChat"),
    clearChat: $("#clearChat"),

    imageResult: $("#imageResult"),
    imageTools: $("#imageTools"),
    downloadImage: $("#downloadImage"),

    modeSelector: $("#modeSelector")
  };

  const STORAGE_KEY = "nicolaTeslaAI.history.v5";

  const MAX_FILES = 4;
  const MAX_FILE_SIZE = 12 * 1024 * 1024;

  let currentMode = "chat";
  let conversation = [];
  let selectedFiles = [];
  let currentImageUrl = null;
  let isSending = false;
  let recognition = null;
  let speechAudio = null;

  // ==========================================
  // LANGUAGE TEXT
  // ==========================================

  const translations = {
    en: {
      placeholder: "Ask NICOLA TESLA AI anything...",
      ready: "Ready.",
      thinking: "NICOLA TESLA AI is thinking...",
      searching: "Researching the internet...",
      generating: "Creating your image...",
      error: "Something went wrong.",
      send: "Send ➤",
      empty: "Please enter a message.",
      voice: "Voice generation failed.",
      welcome: "Welcome to NICOLA TESLA AI. How can I help you today?",
      fileError: "Unsupported file or file too large.",
      noSpeech: "Voice input is not supported by this browser."
    },

    el: {
      placeholder: "Ρωτήστε οτιδήποτε το NICOLA TESLA AI...",
      ready: "Έτοιμο.",
      thinking: "Το NICOLA TESLA AI σκέφτεται...",
      searching: "Έρευνα στο διαδίκτυο...",
      generating: "Δημιουργία εικόνας...",
      error: "Παρουσιάστηκε πρόβλημα.",
      send: "Αποστολή ➤",
      empty: "Γράψτε πρώτα το μήνυμά σας.",
      voice: "Η δημιουργία φωνής απέτυχε.",
      welcome: "Καλώς ήρθατε στο NICOLA TESLA AI. Πώς μπορώ να σας βοηθήσω;",
      fileError: "Μη υποστηριζόμενο αρχείο ή πολύ μεγάλο αρχείο.",
      noSpeech: "Η φωνητική εισαγωγή δεν υποστηρίζεται από αυτόν τον browser."
    },

    zh: {
      placeholder: "向 NICOLA TESLA AI 提问...",
      ready: "准备就绪。",
      thinking: "AI 正在思考...",
      searching: "正在搜索互联网...",
      generating: "正在生成图像...",
      error: "发生错误。",
      send: "发送 ➤",
      empty: "请输入消息。",
      voice: "语音生成失败。",
      welcome: "欢迎使用 NICOLA TESLA AI。今天我能为您做些什么？",
      fileError: "不支持的文件或文件过大。",
      noSpeech: "此浏览器不支持语音输入。"
    },

    ru: {
      placeholder: "Задайте вопрос NICOLA TESLA AI...",
      ready: "Готово.",
      thinking: "AI думает...",
      searching: "Поиск в интернете...",
      generating: "Создание изображения...",
      error: "Произошла ошибка.",
      send: "Отправить ➤",
      empty: "Введите сообщение.",
      voice: "Не удалось создать голос.",
      welcome: "Добро пожаловать в NICOLA TESLA AI. Чем могу помочь?",
      fileError: "Файл не поддерживается или слишком большой.",
      noSpeech: "Этот браузер не поддерживает голосовой ввод."
    },

    uk: {
      placeholder: "Запитайте NICOLA TESLA AI...",
      ready: "Готово.",
      thinking: "AI думає...",
      searching: "Пошук в інтернеті...",
      generating: "Створення зображення...",
      error: "Сталася помилка.",
      send: "Надіслати ➤",
      empty: "Введіть повідомлення.",
      voice: "Не вдалося створити голос.",
      welcome: "Ласкаво просимо до NICOLA TESLA AI. Чим можу допомогти?",
      fileError: "Файл не підтримується або завеликий.",
      noSpeech: "Цей браузер не підтримує голосове введення."
    },

    it: {
      placeholder: "Chiedi qualsiasi cosa a NICOLA TESLA AI...",
      ready: "Pronto.",
      thinking: "L'AI sta pensando...",
      searching: "Ricerca su Internet...",
      generating: "Creazione immagine...",
      error: "Si è verificato un errore.",
      send: "Invia ➤",
      empty: "Inserisci un messaggio.",
      voice: "Generazione vocale non riuscita.",
      welcome: "Benvenuto in NICOLA TESLA AI. Come posso aiutarti?",
      fileError: "File non supportato o troppo grande.",
      noSpeech: "Questo browser non supporta l'input vocale."
    },

    es: {
      placeholder: "Pregunta cualquier cosa a NICOLA TESLA AI...",
      ready: "Listo.",
      thinking: "La IA está pensando...",
      searching: "Buscando en Internet...",
      generating: "Creando imagen...",
      error: "Se produjo un error.",
      send: "Enviar ➤",
      empty: "Escribe un mensaje.",
      voice: "Error al generar la voz.",
      welcome: "Bienvenido a NICOLA TESLA AI. ¿Cómo puedo ayudarte?",
      fileError: "Archivo no compatible o demasiado grande.",
      noSpeech: "Este navegador no admite entrada de voz."
    }
  };

  function t(key) {
    const language = elements.language?.value || "en";

    return (
      translations[language]?.[key] ||
      translations.en[key] ||
      key
    );
  }

  // ==========================================
  // STATUS
  // ==========================================

  function setStatus(message) {
    if (elements.status) {
      elements.status.textContent = message;
    }
  }

  // ==========================================
  // SAFE TEXT AND MARKDOWN RENDERING
  // ==========================================

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function renderMarkdown(value) {
    let text = escapeHTML(value);

    const codeBlocks = [];

    text = text.replace(
      /```([\s\S]*?)```/g,
      (match, code) => {
        const index = codeBlocks.length;

        codeBlocks.push(
          `<pre><code>${code.trim()}</code></pre>`
        );

        return `%%CODEBLOCK${index}%%`;
      }
    );

    text = text.replace(
      /`([^`\n]+)`/g,
      "<code>$1</code>"
    );

    text = text.replace(
      /^### (.*)$/gm,
      "<h3>$1</h3>"
    );

    text = text.replace(
      /^## (.*)$/gm,
      "<h2>$1</h2>"
    );

    text = text.replace(
      /^# (.*)$/gm,
      "<h1>$1</h1>"
    );

    text = text.replace(
      /\*\*(.*?)\*\*/g,
      "<strong>$1</strong>"
    );

    text = text.replace(
      /\*(.*?)\*/g,
      "<em>$1</em>"
    );

    text = text.replace(
      /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );

    text = text.replace(
      /(^|\s)(https?:\/\/[^\s<]+)/g,
      '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>'
    );

    text = text.replace(
      /^\s*[-*] (.*)$/gm,
      "<li>$1</li>"
    );

    text = text.replace(
      /(<li>.*<\/li>)/gs,
      "<ul>$1</ul>"
    );

    text = text.replace(/\n/g, "<br>");

    codeBlocks.forEach((code, index) => {
      text = text.replace(
        `%%CODEBLOCK${index}%%`,
        code
      );
    });

    return text;
  }

  // ==========================================
  // MESSAGE DISPLAY
  // ==========================================

  function addMessage(role, content, sources = []) {
    if (!elements.messages) return;

    const message = document.createElement("div");

    message.className =
      `message ${role === "user" ? "user" : "assistant"}`;

    message.innerHTML = renderMarkdown(content);

    if (sources.length) {
      const sourceBox = document.createElement("div");

      sourceBox.className = "sources";

      const heading = document.createElement("strong");

      heading.textContent = "Sources";

      sourceBox.appendChild(heading);

      sources.forEach((source, index) => {
        try {
          const url = new URL(source.url);

          if (!["http:", "https:"].includes(url.protocol)) {
            return;
          }

          const link = document.createElement("a");

          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";

          link.textContent =
            `${index + 1}. ${source.title || source.url}`;

          sourceBox.appendChild(link);

        } catch {
          // Ignore invalid source links.
        }
      });

      message.appendChild(sourceBox);
    }

    elements.messages.appendChild(message);

    elements.chat?.classList.add("active");

    if (elements.welcome) {
      elements.welcome.style.display = "none";
    }

    message.scrollIntoView({
      behavior: "smooth",
      block: "nearest"
    });

    return message;
  }

  // ==========================================
  // CONVERSATION HISTORY
  // ==========================================

  function saveHistory() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(conversation.slice(-40))
      );
    } catch (error) {
      console.warn("History could not be saved:", error);
    }
  }

  function restoreHistory() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (!saved) return;

      const parsed = JSON.parse(saved);

      if (!Array.isArray(parsed)) return;

      conversation = parsed.slice(-40);

      if (conversation.length) {
        elements.welcome.style.display = "none";
        elements.chat?.classList.add("active");

        conversation.forEach(item => {
          if (
            item.role === "user" ||
            item.role === "assistant"
          ) {
            addMessage(item.role, item.content);
          }
        });
      }

    } catch (error) {
      console.warn("Could not restore history:", error);
    }
  }

  function clearConversation() {
    conversation = [];

    if (elements.messages) {
      elements.messages.innerHTML = "";
    }

    elements.chat?.classList.remove("active");

    if (elements.welcome) {
      elements.welcome.style.display = "";
    }

    localStorage.removeItem(STORAGE_KEY);

    clearImage();

    setStatus(t("ready"));

    closeSidebar();
  }

  // ==========================================
  // MODE SELECTION
  // ==========================================

  function setMode(mode) {
    const allowed = [
      "chat",
      "research",
      "coding",
      "image"
    ];

    if (!allowed.includes(mode)) {
      mode = "chat";
    }

    currentMode = mode;

    document.querySelectorAll("[data-mode]").forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.mode === mode
      );
    });

    const placeholders = {
      chat: "Ask NICOLA TESLA AI anything...",
      research: "What would you like me to research?",
      coding: "Describe the software or code you want to build...",
      image: "Describe the image you want to create..."
    };

    if (elements.message) {
      elements.message.placeholder =
        placeholders[mode] || t("placeholder");
    }

    if (elements.webSearch) {
      elements.webSearch.checked =
        mode === "research";
    }

    if (mode === "image") {
      setStatus("Image Creation mode selected.");
    } else if (mode === "research") {
      setStatus("Deep Research mode selected.");
    } else if (mode === "coding") {
      setStatus("Advanced Coding mode selected.");
    } else {
      setStatus(t("ready"));
    }

    closeSidebar();
  }

  document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
      setMode(button.dataset.mode);
    });
  });

  // ==========================================
  // SIDEBAR
  // ==========================================

  function openSidebar() {
    elements.sidebar?.classList.add("open");

    elements.sidebarBackdrop?.classList.add("open");
  }

  function closeSidebar() {
    elements.sidebar?.classList.remove("open");

    elements.sidebarBackdrop?.classList.remove("open");
  }

  elements.menuToggle?.addEventListener(
    "click",
    openSidebar
  );

  elements.sidebarBackdrop?.addEventListener(
    "click",
    closeSidebar
  );

  elements.newChat?.addEventListener(
    "click",
    clearConversation
  );

  elements.clearChat?.addEventListener(
    "click",
    clearConversation
  );

  // ==========================================
  // FILE UPLOAD
  // ==========================================

  elements.attachButton?.addEventListener("click", () => {
    elements.fileInput?.click();
  });

  elements.fileInput?.addEventListener(
    "change",
    event => {
      const files = Array.from(event.target.files || []);

      const supportedExtensions =
        /\.(txt|md|csv|json|pdf|docx)$/i;

      for (const file of files) {
        if (selectedFiles.length >= MAX_FILES) {
          break;
        }

        if (
          file.size > MAX_FILE_SIZE ||
          !supportedExtensions.test(file.name)
        ) {
          setStatus(t("fileError"));
          continue;
        }

        if (
          !selectedFiles.some(
            existing => existing.name === file.name &&
            existing.size === file.size
          )
        ) {
          selectedFiles.push(file);
        }
      }

      updateSelectedFiles();

      elements.fileInput.value = "";
    }
  );

  function updateSelectedFiles() {
    if (!elements.selectedFiles) return;

    elements.selectedFiles.innerHTML = "";

    selectedFiles.forEach((file, index) => {
      const item = document.createElement("span");

      item.textContent =
        `${file.name} `;

      const remove = document.createElement("button");

      remove.type = "button";
      remove.textContent = "×";
      remove.className = "action-button";
      remove.style.padding = "3px 8px";

      remove.addEventListener("click", () => {
        selectedFiles.splice(index, 1);

        updateSelectedFiles();
      });

      item.appendChild(remove);

      elements.selectedFiles.appendChild(item);
    });
  }

  // ==========================================
  // CHAT API
  // ==========================================

  async function sendChatMessage(question) {
    const formData = new FormData();

    formData.append(
      "messages",
      JSON.stringify(conversation)
    );

    formData.append(
      "language",
      elements.language?.value || "en"
    );

    formData.append(
      "mode",
      currentMode
    );

    formData.append(
      "webSearch",
      String(
        elements.webSearch?.checked ||
        currentMode === "research"
      )
    );

    selectedFiles.forEach(file => {
      formData.append("files", file);
    });

    const response = await fetch(
      `${API_BASE}/api/chat`,
      {
        method: "POST",
        body: formData
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "AI request failed."
      );
    }

    return data;
  }

  // ==========================================
  // IMAGE GENERATION
  // ==========================================

  async function generateImage(prompt) {
    const response = await fetch(
      `${API_BASE}/api/generate-image`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt
        })
      }
    );

    if (!response.ok) {
      let error = "Image generation failed.";

      try {
        const data = await response.json();

        error = data.error || error;
      } catch {
        // Keep default error.
      }

      throw new Error(error);
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("image/")) {
      throw new Error("The server did not return an image.");
    }

    clearImage();

    currentImageUrl = URL.createObjectURL(blob);

    const image = document.createElement("img");

    image.src = currentImageUrl;
    image.alt = "Image created by NICOLA TESLA AI";
    image.className = "image-result";

    elements.imageResult?.appendChild(image);

    if (elements.imageTools) {
      elements.imageTools.style.display = "flex";
    }

    image.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    return "Your image has been generated successfully.";
  }

  function clearImage() {
    if (currentImageUrl) {
      URL.revokeObjectURL(currentImageUrl);

      currentImageUrl = null;
    }

    if (elements.imageResult) {
      elements.imageResult.innerHTML = "";
    }

    if (elements.imageTools) {
      elements.imageTools.style.display = "none";
    }
  }

  elements.downloadImage?.addEventListener(
    "click",
    () => {
      if (!currentImageUrl) return;

      const link = document.createElement("a");

      link.href = currentImageUrl;
      link.download = "nicola-tesla-ai-image.png";

      document.body.appendChild(link);

      link.click();

      link.remove();
    }
  );

  // ==========================================
  // MAIN SEND FUNCTION
  // ==========================================

  async function handleSubmit(event) {
    event?.preventDefault();

    if (isSending) return;

    const question =
      elements.message?.value.trim() || "";

    if (!question) {
      setStatus(t("empty"));
      return;
    }

    isSending = true;

    elements.send.disabled = true;

    addMessage("user", question);

    conversation.push({
      role: "user",
      content: question
    });

    saveHistory();

    elements.message.value = "";

    try {
      let reply = "";

      let sources = [];

      if (currentMode === "image") {
        setStatus(t("generating"));

        reply = await generateImage(question);

        addMessage("assistant", reply);

      } else {
        setStatus(
          currentMode === "research"
            ? t("searching")
            : t("thinking")
        );

        const data = await sendChatMessage(question);

        reply = data.reply || data.answer || "";

        sources = Array.isArray(data.sources)
          ? data.sources
          : [];

        if (!reply) {
          throw new Error("The AI returned an empty answer.");
        }

        addMessage(
          "assistant",
          reply,
          sources
        );

        conversation.push({
          role: "assistant",
          content: reply
        });

        saveHistory();
      }

      selectedFiles = [];

      updateSelectedFiles();

      setStatus(t("ready"));

    } catch (error) {
      console.error("NICOLA TESLA AI:", error);

      addMessage(
        "assistant",
        `Error: ${error.message || t("error")}`
      );

      setStatus(error.message || t("error"));

    } finally {
      isSending = false;

      elements.send.disabled = false;

      elements.message?.focus();
    }
  }

  elements.composer?.addEventListener(
    "submit",
    handleSubmit
  );

  // ==========================================
  // VOICE OUTPUT - ELEVENLABS
  // ==========================================

  async function speakText(text) {
    if (!text) return;

    if (speechAudio) {
      speechAudio.pause();

      speechAudio = null;
    }

    try {
      const response = await fetch(
        `${API_BASE}/api/voice`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            text: String(text).slice(0, 5000)
          })
        }
      );

      if (!response.ok) {
        throw new Error("ElevenLabs unavailable.");
      }

      const blob = await response.blob();

      const audioURL = URL.createObjectURL(blob);

      speechAudio = new Audio(audioURL);

      speechAudio.onended = () => {
        URL.revokeObjectURL(audioURL);

        speechAudio = null;
      };

      await speechAudio.play();

    } catch (error) {
      console.warn("ElevenLabs fallback:", error);

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();

        const utterance =
          new SpeechSynthesisUtterance(text);

        utterance.lang =
          elements.language?.value || "en";

        window.speechSynthesis.speak(utterance);
      } else {
        setStatus(t("voice"));
      }
    }
  }

  elements.voiceButton?.addEventListener(
    "click",
    () => {
      const lastAssistant = [...conversation]
        .reverse()
        .find(item => item.role === "assistant");

      if (lastAssistant) {
        speakText(lastAssistant.content);
      } else {
        setStatus("There is no AI answer to read yet.");
      }
    }
  );

  elements.speakWelcome?.addEventListener(
    "click",
    () => {
      speakText(t("welcome"));
    }
  );

  // ==========================================
  // MICROPHONE INPUT
  // ==========================================

  function setupMicrophone() {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      elements.micButton?.addEventListener(
        "click",
        () => setStatus(t("noSpeech"))
      );

      return;
    }

    recognition = new SpeechRecognition();

    recognition.continuous = false;

    recognition.interimResults = true;

    recognition.lang =
      elements.language?.value || "en";

    recognition.onstart = () => {
      setStatus("Listening...");
    };

    recognition.onresult = event => {
      let text = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        text += event.results[i][0].transcript;
      }

      elements.message.value = text;
    };

    recognition.onerror = event => {
      setStatus(
        `Microphone error: ${event.error}`
      );
    };

    recognition.onend = () => {
      if (elements.status?.textContent === "Listening...") {
        setStatus(t("ready"));
      }
    };

    elements.micButton?.addEventListener(
      "click",
      () => {
        recognition.lang =
          elements.language?.value || "en";

        try {
          recognition.start();
        } catch (error) {
          console.warn("Microphone:", error);
        }
      }
    );
  }

  // ==========================================
  // LANGUAGE
  // ==========================================

  elements.language?.addEventListener(
    "change",
    () => {
      elements.message.placeholder = t("placeholder");

      setStatus(t("ready"));
    }
  );

  // ==========================================
  // FIREBASE AUTH PANEL
  // ==========================================

  const authPanel = $("#authPanel");

  $("#openLogin")?.addEventListener(
    "click",
    () => authPanel?.classList.add("open")
  );

  $("#openRegister")?.addEventListener(
    "click",
    () => authPanel?.classList.add("open")
  );

  $("#closeAuth")?.addEventListener(
    "click",
    () => authPanel?.classList.remove("open")
  );

  authPanel?.addEventListener(
    "click",
    event => {
      if (event.target === authPanel) {
        authPanel.classList.remove("open");
      }
    }
  );

  // Firebase authentication itself remains handled by
  // the existing firebase-auth.js file.

  // ==========================================
  // KEYBOARD SHORTCUTS
  // ==========================================

  elements.message?.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Enter" &&
        !event.shiftKey &&
        !event.isComposing
      ) {
        event.preventDefault();

        elements.composer?.requestSubmit();
      }
    }
  );

  // ==========================================
  // START APPLICATION
  // ==========================================

  function initialize() {
    restoreHistory();

    setupMicrophone();

    setMode("chat");

    setStatus(t("ready"));

    console.log("--------------------------------");
    console.log("NICOLA TESLA AI");
    console.log("Application initialized.");
    console.log("AI Chat: Ready");
    console.log("Deep Research: Ready");
    console.log("Advanced Coding: Ready");
    console.log("Image Creation: Ready");
    console.log("Firebase integration: Preserved");
    console.log("--------------------------------");
  }

  initialize();

})();
