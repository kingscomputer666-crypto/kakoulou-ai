
const form = document.querySelector("#composer");
const input = document.querySelector("#message");
const chat = document.querySelector("#chat");
const statusEl = document.querySelector("#status");
const welcome = document.querySelector("#welcome");
const send = document.querySelector("#send");

let history = [];
let currentAudio = null;
let currentAudioUrl = null;

// Add a chat message
function addBubble(role, text) {
  const el = document.createElement("div");
  el.className = `bubble ${role}`;
  el.textContent = text;

  chat.appendChild(el);
  chat.scrollTop = chat.scrollHeight;

  return el;
}

// Generate and play Eleni's voice
async function speakText(text) {
  try {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }

    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
      currentAudioUrl = null;
    }

    const response = await fetch("/api/voice", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text: String(text).slice(0, 5000)
      })
    });

    if (!response.ok) {
      let message = "Voice generation failed.";

      try {
        const errorData = await response.json();
        message = errorData.error || message;
      } catch (_) {}

      throw new Error(message);
    }

    const audioBlob = await response.blob();

    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);

    await currentAudio.play();

    currentAudio.onended = () => {
      if (currentAudioUrl) {
        URL.revokeObjectURL(currentAudioUrl);
        currentAudioUrl = null;
      }
      currentAudio = null;
    };

  } catch (error) {
    console.error("Voice error:", error);
    statusEl.textContent =
      "Tap the speaker button to listen. " + error.message;
  }
}

// Add a speaker button to an AI answer
function addSpeakerButton(element, text) {
  const button = document.createElement("button");

  button.type = "button";
  button.textContent = "🔊 Listen";
  button.className = "speaker-button";

  button.addEventListener("click", () => {
    speakText(text);
  });

  element.appendChild(button);
}

// Welcome voice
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

// Send a message to Kakoulou
async function submit(text = input.value) {
  text = text.trim();

  if (!text) return;

  welcome.hidden = true;
  input.value = "";

  history.push({
    role: "user",
    content: text
  });

  addBubble("user", text);

  send.disabled = true;
  statusEl.textContent = "Kakoulou is thinking…";

  const pending = addBubble("assistant", "Thinking…");

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: history
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI service unavailable");
    }

    pending.textContent = data.reply;

    history.push({
      role: "assistant",
      content: data.reply
    });

    // Add replay button
    addSpeakerButton(pending, data.reply);

    statusEl.textContent = "Ready";

    // Automatically try to speak the answer
    speakText(data.reply);

  } catch (error) {
    pending.textContent =
      "I can't connect to the AI engine yet.\n\n" +
      error.message;

    statusEl.textContent = "Connection needed";

  } finally {
    send.disabled = false;
    input.focus();
  }
}

// Chat form
form.addEventListener("submit", event => {
  event.preventDefault();
  submit();
});

// Suggested prompts
document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    submit(button.dataset.prompt);
  });
});

// Enter to send, Shift + Enter for a new line
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
