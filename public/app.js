
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const chat = $("#chat");
  const messages = $("#messages");
  const form = $("#composer");
  const input = $("#message");
  const send = $("#send");
  const status = $("#status");
  const language = $("#languageSelect");
  const welcome = $("#welcome");
  const portrait = $("#kakoulouPortrait");
  const avatarCanvas = $("#kakoulouFlexatarCanvas");
  const avatarStatus = $("#kakoulouFlexatarStatus");

  const API_BASE = String(
    window.NICOLA_TESLA_API_BASE || ""
  ).replace(/\/$/, "");

  const HISTORY_KEY = "nicolaTeslaAI.history.v3";

  const translations = {
    en: {
      ready: "Ready when you are.",
      thinking: "Nicola Tesla AI is thinking…",
      error: "I couldn't complete that request.",
      placeholder: "Ask Nicola Tesla AI anything…",
      send: "Send",
      listen: "🔊 Listen",
      stop: "■ Stop speaking",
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
      send: "Αποστολή",
      listen: "🔊 Ακρόαση",
      stop: "■ Διακοπή ομιλίας",
      mic: "🎙️ Μιλήστε",
      micStop: "⏹ Διακοπή ακρόασης",
      listening: "Ακούω… μιλήστε τώρα.",
      notSupported: "Η αναγνώριση φωνής δεν υποστηρίζεται σε αυτόν τον browser.",
      welcome: "Γεια σας. Είμαι ο Nicola Tesla AI. Καλώς ήρθατε. Πώς μπορώ να σας βοηθήσω;",
      avatarReady: "Ο Tesla είναι έτοιμος.",
      speaking: "Ο Tesla μιλάει…"
    }
  };

  const t = (key) =>
    (translations[language?.value] || translations.en)[key];

  const api = (path) => `${API_BASE}${path}`;

  let history = [];
  let speaking = false;
  let recognition = null;
  let listening = false;
  let currentAudio = null;
  let selectedVoice = null;
  let lightningTimer = null;

  // ------------------------------------
  // SAFE TEXT FORMATTING
  // ------------------------------------

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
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

  // ------------------------------------
  // CHAT HISTORY
  // ------------------------------------

  function saveHistory() {
    try {
      localStorage.setItem(
        HISTORY_KEY,
        JSON.stringify(history.slice(-30))
      );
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

    messages.appendChild(bubble);
    chat.scrollTop = chat.scrollHeight;

    return bubble;
  }

  function addSpeakButton(bubble, answer) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "speaker-button";
    button.textContent = t("listen");

    button.addEventListener("click", () => {
      speak(answer);
    });

    bubble.appendChild(button);
  }

  // ------------------------------------
  // TESLA LIGHTNING EFFECT
  // ------------------------------------

  function createLightningLayer() {
    if (!portrait) return;

    let layer = document.querySelector("#teslaLightning");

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

      portrait.style.position = "relative";
      portrait.style.overflow = "hidden";

      portrait.appendChild(layer);
    }

    const style = document.createElement("style");

    style.textContent = `
      #teslaLightning .electric-flash {
        position: absolute;
        width: 3px;
        height: 100%;
        top: 0;
        left: var(--x);
        opacity: 0;
        background: linear-gradient(
          to bottom,
          transparent,
          #8afaff,
          #ffffff,
          #8a65ff,
          transparent
        );
        box-shadow:
          0 0 9px #35dfff,
          0 0 20px #657aff,
          0 0 35px #a855ff;
        transform: rotate(var(--angle));
        animation: teslaElectric .7s ease-out infinite;
        animation-delay: var(--delay);
      }

      @keyframes teslaElectric {
        0%, 65%, 100% {
          opacity: 0;
        }
        68% {
          opacity: 1;
        }
        72% {
          opacity: .15;
        }
        76% {
          opacity: .9;
        }
        82% {
          opacity: 0;
        }
      }

      #kakoulouPortrait.is-speaking {
        box-shadow:
          0 0 18px #25dfff,
          0 0 35px #4e70ff,
          0 0 55px #934dff;
        animation: teslaFramePulse 1.3s ease-in-out infinite;
      }

      @keyframes teslaFramePulse {
        0%, 100% {
          filter: brightness(1);
        }
        50% {
          filter: brightness(1.2);
        }
      }

      #teslaLightning .electric-glow {
        position: absolute;
        inset: 0;
        background:
          radial-gradient(
            ellipse at 50% 30%,
            #1c9fff22,
            transparent 65%
          );
        animation: teslaGlow .8s infinite alternate;
      }

      @keyframes teslaGlow {
        from { opacity: .25; }
        to { opacity: .95; }
      }
    `;

    document.head.appendChild(style);

    layer.innerHTML = `
      <div class="electric-glow"></div>
      <span class="electric-flash"
        style="--x:12%;--angle:8deg;--delay:0s"></span>
      <span class="electric-flash"
        style="--x:28%;--angle:-12deg;--delay:.2s"></span>
      <span class="electric-flash"
        style="--x:50%;--angle:7deg;--delay:.35s"></span>
      <span class="electric-flash"
        style="--x:72%;--angle:-9deg;--delay:.1s"></span>
      <span class="electric-flash"
        style="--x:88%;--angle:13deg;--delay:.4s"></span>
    `;

    return layer;
  }

  const lightningLayer = createLightningLayer();

  function setTeslaSpeaking(active) {
    if (portrait) {
      portrait.classList.toggle("is-speaking", active);
    }

    if (lightningLayer) {
      lightningLayer.style.opacity = active ? "1" : "0";
    }

    if (avatarStatus) {
      avatarStatus.textContent = active
        ? t("speaking")
        : t("avatarReady");
    }
  }

  // ------------------------------------
  // VOICE OUTPUT
  // ------------------------------------

  function stopSpeaking() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.src = "";
      currentAudio = null;
    }

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    speaking = false;
    setTeslaSpeaking(false);
    status.textContent = t("ready");
  }

  function browserSpeak(value) {
    return new Promise((resolve, reject) => {
      if (!("speechSynthesis" in window)) {
        reject(new Error("Speech is unavailable."));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(
        String(value).slice(0, 4000)
      );

      utterance.lang =
        language.value === "el" ? "el-GR" : "en-GB";

      utterance.rate = 0.94;
      utterance.pitch = 0.92;

      const voices = window.speechSynthesis.getVoices();

      const voice = voices.find((item) =>
        item.lang.toLowerCase().startsWith(
          language.value === "el" ? "el" : "en"
        )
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

    speaking = true;
    setTeslaSpeaking(true);
    status.textContent = t("speaking");

    try {
      // Use the protected server-side ElevenLabs API.
      const response = await fetch(api("/api/voice"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: answer.slice(0, 4500),
          language: language.value
        })
      });

      if (!response.ok) {
        throw new Error("ElevenLabs unavailable");
      }

      const audioBlob = await response.blob();

      if (!audioBlob.size) {
        throw new Error("Empty audio response");
      }

      currentAudio = new Audio(
        URL.createObjectURL(audioBlob)
      );

      currentAudio.onended = () => {
        if (currentAudio) {
          URL.revokeObjectURL(currentAudio.src);
        }

        currentAudio = null;
        speaking = false;
        setTeslaSpeaking(false);
        status.textContent = t("ready");
      };

      currentAudio.onerror = async () => {
        currentAudio = null;

        try {
          await browserSpeak(answer);
        } catch (error) {
          console.error(error);
        }

        speaking = false;
        setTeslaSpeaking(false);
        status.textContent = t("ready");
      };

      await currentAudio.play();

    } catch (error) {
      console.warn("Using browser speech fallback:", error);

      try {
        await browserSpeak(answer);
      } catch (speechError) {
        console.error("Speech error:", speechError);
        status.textContent = "Voice could not be played.";
      }

      speaking = false;
      setTeslaSpeaking(false);
      status.textContent = t("ready");
    }
  }

  // ------------------------------------
  // MICROPHONE / VOICE RECOGNITION
  // ------------------------------------

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  function setupMicrophone() {
    if (!form || !input) return;

    const microphone = document.createElement("button");

    microphone.type = "button";
    microphone.id = "teslaMicrophone";
    microphone.textContent = t("mic");

    Object.assign(microphone.style, {
      padding: "13px 17px",
      border: "1px solid #40cfc6",
      borderRadius: "18px",
      background: "#103750",
      color: "white",
      marginTop: "10px",
      marginRight: "8px"
    });

    form.insertAdjacentElement("afterend", microphone);

    if (!SpeechRecognition) {
      microphone.addEventListener("click", () => {
        status.textContent = t("notSupported");
      });
      return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    function updateRecognitionLanguage() {
      recognition.lang =
        language.value === "el" ? "el-GR" : "en-GB";
    }

    updateRecognitionLanguage();

    recognition.onstart = () => {
      listening = true;
      microphone.textContent = t("micStop");
      status.textContent = t("listening");
    };

    recognition.onresult = (event) => {
      const spokenText =
        event.results[0][0].transcript.trim();

      input.value = spokenText;

      if (spokenText) {
        submit(spokenText, true);
      }
    };

    recognition.onerror = (event) => {
      console.warn("Microphone error:", event.error);

      status.textContent =
        event.error === "not-allowed"
          ? "Please allow microphone access in Chrome."
          : "Microphone problem. Please try again.";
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

  // ------------------------------------
  // AI REQUEST
  // ------------------------------------

  async function submit(prefill, fromMicrophone = false) {
    const question = String(
      prefill ?? input.value
    ).trim();

    if (!question || send.disabled) return;

    stopSpeaking();

    if (welcome) {
      welcome.style.display = "none";
    }

    input.value = "";

    history.push({
      role: "user",
      content: question
    });

    addBubble("user", question);

    send.disabled = true;
    status.textContent = t("thinking");

    const pending = addBubble(
      "assistant",
      t("thinking")
    );

    try {
      const payload = new FormData();

      payload.append(
        "messages",
        JSON.stringify(history.slice(-16))
      );

      payload.append(
        "language",
        language.value
      );

      payload.append(
        "webSearch",
        "false"
      );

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

      const answer = String(
        data.reply || data.message || data.answer || ""
      ).trim();

      if (!answer) {
        throw new Error("The AI returned an empty answer.");
      }

      pending.innerHTML = renderMarkdown(answer);

      addSpeakButton(pending, answer);

      history.push({
        role: "assistant",
        content: answer
      });

      saveHistory();

      status.textContent = t("ready");

      // Automatically speak every answer.
      // A microphone question receives a spoken response too.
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

  // ------------------------------------
  // WELCOME SPEECH
  // ------------------------------------

  $("#speakWelcome")?.addEventListener("click", () => {
    speak(t("welcome"));
  });

  // ------------------------------------
  // LANGUAGE
  // ------------------------------------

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
      recognition.lang =
        language.value === "el" ? "el-GR" : "en-GB";
    }

    status.textContent = t("ready");
  });

  // ------------------------------------
  // SUGGESTED QUESTIONS
  // ------------------------------------

  document.querySelectorAll("[data-prompt]").forEach(
    (button) => {
      button.addEventListener("click", () => {
        submit(button.dataset.prompt);
      });
    }
  );

  // ------------------------------------
  // FORM EVENTS
  // ------------------------------------

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    submit();
  });

  // ------------------------------------
  // RESTORE CHAT HISTORY
  // ------------------------------------

  try {
    const saved = JSON.parse(
      localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (Array.isArray(saved)) {
      history = saved.slice(-30);

      history.forEach((item) => {
        addBubble(
          item.role === "assistant" ? "assistant" : "user",
          item.content
        );
      });

      if (history.length && welcome) {
        welcome.style.display = "none";
      }
    }
  } catch (error) {
    console.warn("Could not restore chat history.", error);
  }

  // ------------------------------------
  // INITIALISE
  // ------------------------------------

  setupMicrophone();

  if (input) {
    input.placeholder = t("placeholder");
  }

  if (send) {
    send.textContent = t("send");
  }

  if (avatarStatus) {
    avatarStatus.textContent = t("avatarReady");
  }

  if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
  }

  console.log(
    "NICOLA TESLA AI: voice input and automatic voice output ready."
  );
})();
