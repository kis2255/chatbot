import { VoiceChat } from "/skills/voice/voice-chat.js";

const chatMessages = document.getElementById("chatMessages");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const micBtn = document.getElementById("micBtn");
const browserNotice = document.getElementById("browserNotice");

// Gemini format history: { role: "user"|"model", text: string }
const conversationHistory = [];
let isSending = false;

// --- Voice ---

const voice = new VoiceChat({ lang: "ko-KR" });

if (!VoiceChat.isSupported) {
  micBtn.disabled = true;
  browserNotice.hidden = false;
}

voice.onResult = (text) => {
  messageInput.value = text;
  sendMessage();
};

voice.onInterim = (text) => {
  messageInput.value = text;
};

voice.onError = (msg) => {
  appendMessage(msg, "error");
};

voice.onRecordingChange = (recording) => {
  micBtn.classList.toggle("recording", recording);
};

micBtn.addEventListener("click", () => {
  if (voice.isRecording) {
    voice.stop();
  } else {
    voice.start();
  }
});

// --- Chat Logic ---

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || isSending) return;

  isSending = true;
  messageInput.value = "";
  setInputDisabled(true);

  appendMessage(text, "user");
  conversationHistory.push({ role: "user", text });

  const loading = showLoading();

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text, history: conversationHistory.slice(0, -1) }),
    });

    const data = await res.json();
    loading.remove();

    if (!res.ok) {
      appendMessage(data.error || "오류가 발생했습니다.", "error");
      conversationHistory.pop();
    } else {
      appendMessage(data.reply, "ai");
      voice.speak(data.reply);
      conversationHistory.push({ role: "model", text: data.reply });
    }
  } catch {
    loading.remove();
    appendMessage("네트워크 오류가 발생했습니다. 인터넷 연결을 확인하고 다시 시도해주세요.", "error");
    conversationHistory.pop();
  } finally {
    isSending = false;
    setInputDisabled(false);
    messageInput.focus();
  }
}

function appendMessage(text, type) {
  const wrapper = document.createElement("div");
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  if (type === "user") {
    wrapper.className = "message user-message";
  } else if (type === "ai") {
    wrapper.className = "message ai-message";
  } else {
    wrapper.className = "message ai-message error-message";
  }

  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  scrollToBottom();
}

function showLoading() {
  const wrapper = document.createElement("div");
  wrapper.className = "message ai-message loading-message";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement("span");
    dot.className = "loading-dot";
    bubble.appendChild(dot);
  }
  wrapper.appendChild(bubble);
  chatMessages.appendChild(wrapper);
  scrollToBottom();
  return wrapper;
}

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function setInputDisabled(disabled) {
  messageInput.disabled = disabled;
  sendBtn.disabled = disabled;
}

// --- Event Listeners ---

sendBtn.addEventListener("click", sendMessage);

messageInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});
