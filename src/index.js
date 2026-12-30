const state = {
  keys: {},
  routing: "auto",
  localEnabled: false,
  ollamaUrl: "http://localhost:11434",
  ollamaModel: "qwen2.5:3b",
  history: [],
  busy: false,
};

const providerInfo = {
  ollama: { name: "Local Ollama" },
  claude: { name: "Claude", model: "claude-sonnet-4-20250514" },
  gemini: { name: "Gemini", model: "gemini-2.5-flash" },
  kimi: { name: "Kimi", model: "moonshot-v1-8k" },
};

const elements = {};

function cacheElements() {
  [
    "chatContent", "chatForm", "messageInput", "sendButton", "welcome",
    "settingsModal", "openSettings", "closeSettings", "saveSettings",
    "claudeKey", "geminiKey", "kimiKey", "routingMode", "modelName",
    "localEnabled", "ollamaUrl", "ollamaModel",
    "connectionStatus", "modelSelector", "newChat", "newChatButton",
    "mobileMenu",
  ].forEach((id) => { elements[id] = document.getElementById(id); });
}

function loadSettings() {
  try {
    const saved = JSON.parse(sessionStorage.getItem("novaSettings") || "{}");
    state.keys = saved.keys || {};
    state.routing = saved.routing || "auto";
    state.localEnabled = Boolean(saved.localEnabled);
    state.ollamaUrl = saved.ollamaUrl || "http://localhost:11434";
    state.ollamaModel = saved.ollamaModel || "qwen2.5:3b";
  } catch {
    state.keys = {};
    state.routing = "auto";
    state.localEnabled = false;
    state.ollamaUrl = "http://localhost:11434";
    state.ollamaModel = "qwen2.5:3b";
  }

  elements.localEnabled.checked = state.localEnabled;
  elements.ollamaUrl.value = state.ollamaUrl;
  elements.ollamaModel.value = state.ollamaModel;
  elements.claudeKey.value = state.keys.claude || "";
  elements.geminiKey.value = state.keys.gemini || "";
  elements.kimiKey.value = state.keys.kimi || "";
  elements.routingMode.value = state.routing;
  updateConnection();
}

function saveSettings() {
  state.keys = {
    claude: elements.claudeKey.value.trim(),
    gemini: elements.geminiKey.value.trim(),
    kimi: elements.kimiKey.value.trim(),
  };
  state.routing = elements.routingMode.value;
  state.localEnabled = elements.localEnabled.checked;
  state.ollamaUrl = elements.ollamaUrl.value.trim().replace(/\/+$/, "");
  state.ollamaModel = elements.ollamaModel.value.trim();
  sessionStorage.setItem("novaSettings", JSON.stringify({
    keys: state.keys,
    routing: state.routing,
    localEnabled: state.localEnabled,
    ollamaUrl: state.ollamaUrl,
    ollamaModel: state.ollamaModel,
  }));
  closeModal();
  updateConnection();
}

function connectedProviders() {
  return [
    ...(state.localEnabled && state.ollamaModel ? ["ollama"] : []),
    ...Object.keys(state.keys).filter((provider) => state.keys[provider]),
  ];
}

function updateConnection() {
  const connected = connectedProviders();
  elements.connectionStatus.classList.toggle("connected", connected.length > 0);
  elements.modelName.textContent =
    state.routing === "auto" ? "Auto" : providerInfo[state.routing]?.name || "Auto";
  elements.connectionStatus.innerHTML =
    connected.length
      ? `<i></i> ${connected.length} option${connected.length === 1 ? "" : "s"} ready`
      : "<i></i> Setup needed";
}

function openModal() {
  elements.settingsModal.classList.add("open");
  elements.claudeKey.focus();
}

function closeModal() {
  elements.settingsModal.classList.remove("open");
}

function appendMessage(role, content, className = "") {
  if (elements.welcome) {
    elements.welcome.remove();
    elements.welcome = null;
  }

  const message = document.createElement("article");
  message.className = `message ${role} ${className}`.trim();

  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "user" ? "You" : "N";

  const body = document.createElement("div");
  body.className = "message-body";
  body.textContent = content;

  message.append(avatar, body);
  elements.chatContent.append(message);
  elements.chatContent.scrollTop = elements.chatContent.scrollHeight;
  return body;
}

function chooseProvider() {
  if (state.routing !== "auto") {
    if (state.routing === "ollama") {
      return state.localEnabled && state.ollamaModel ? "ollama" : null;
    }
    return state.keys[state.routing] ? state.routing : null;
  }
  if (state.localEnabled && state.ollamaModel) return "ollama";
  return Object.keys(state.keys).find((provider) => state.keys[provider]) || null;
}

async function sendMessage(message) {
  const provider = chooseProvider();
  if (!provider) {
    appendMessage("assistant", "Connect Claude, Gemini, or Kimi in AI connections before starting.", "error");
    openModal();
    return;
  }

  appendMessage("user", message);
  state.history.push({ role: "user", content: message });

  const typing = appendMessage("assistant", "Thinking...", "typing");
  elements.sendButton.disabled = true;
  state.busy = true;

  try {
    const reply = await requestProvider(provider, state.history);
    typing.textContent = reply;
    typing.closest(".message").classList.remove("typing");
    state.history.push({ role: "assistant", content: reply });
  } catch (error) {
    typing.textContent = `Could not reach ${providerInfo[provider].name}: ${error.message}`;
    typing.closest(".message").classList.add("error");
  } finally {
    elements.sendButton.disabled = false;
    state.busy = false;
  }
}

async function requestProvider(provider, history) {
  if (provider === "ollama") return requestOllama(history);
  if (provider === "claude") return requestClaude(history);
  if (provider === "gemini") return requestGemini(history);
  return requestKimi(history);
}

async function requestOllama(history) {
  const response = await fetch(`${state.ollamaUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: state.ollamaModel,
      messages: history,
      stream: false,
    }),
  });
  const data = await readJson(response);
  return data.message?.content || "The local model returned an empty response.";
}

async function readJson(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error?.message || data.error?.details || `Request failed (${response.status})`);
  }
  return data;
}

async function requestClaude(history) {
  const messages = history
    .filter((item) => item.role !== "system")
    .map((item) => ({
      role: item.role === "assistant" ? "assistant" : "user",
      content: item.content,
    }));

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": state.keys.claude,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: providerInfo.claude.model,
      max_tokens: 1024,
      messages,
    }),
  });
  const data = await readJson(response);
  return data.content?.map((item) => item.text || "").join("") || "Claude returned an empty response.";
}

async function requestGemini(history) {
  const contents = history
    .filter((item) => item.role !== "system")
    .map((item) => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content }],
    }));

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${providerInfo.gemini.model}:generateContent?key=${encodeURIComponent(state.keys.gemini)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents }),
  });
  const data = await readJson(response);
  return data.candidates?.[0]?.content?.parts?.map((item) => item.text || "").join("")
    || "Gemini returned an empty response.";
}

async function requestKimi(history) {
  const response = await fetch("https://api.moonshot.cn/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.keys.kimi}`,
    },
    body: JSON.stringify({
      model: providerInfo.kimi.model,
      messages: history,
    }),
  });
  const data = await readJson(response);
  return data.choices?.[0]?.message?.content || "Kimi returned an empty response.";
}

function resetConversation() {
  state.history = [];
  elements.chatContent.innerHTML = `
    <div class="welcome" id="welcome">
      <div class="nova-orb"><span>N</span></div>
      <h1>What can I help you with?</h1>
      <p>Chat with Claude, Gemini, or Kimi through your own API connection.</p>
      <div class="suggestions">
        <button data-prompt="Help me plan a product launch">Plan a project</button>
        <button data-prompt="Explain a difficult topic simply">Explain a topic</button>
        <button data-prompt="Write and improve an example email">Write something</button>
        <button data-prompt="Help me debug and reason through code">Solve a problem</button>
      </div>
    </div>`;
  elements.welcome = document.getElementById("welcome");
  bindSuggestionEvents();
  elements.messageInput.focus();
}

function bindSuggestionEvents() {
  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      elements.messageInput.value = button.dataset.prompt;
      elements.chatForm.requestSubmit();
    });
  });
}

function init() {
  cacheElements();
  loadSettings();
  bindSuggestionEvents();

  elements.chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (state.busy) return;
    const message = elements.messageInput.value.trim();
    if (!message) return;
    elements.messageInput.value = "";
    elements.messageInput.style.height = "38px";
    sendMessage(message);
  });

  elements.messageInput.addEventListener("input", () => {
    elements.messageInput.style.height = "38px";
    elements.messageInput.style.height =
      `${Math.min(elements.messageInput.scrollHeight, 140)}px`;
  });

  elements.messageInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      elements.chatForm.requestSubmit();
    }
  });

  elements.openSettings.addEventListener("click", openModal);
  elements.modelSelector.addEventListener("click", openModal);
  elements.closeSettings.addEventListener("click", closeModal);
  elements.saveSettings.addEventListener("click", saveSettings);
  elements.settingsModal.addEventListener("click", (event) => {
    if (event.target === elements.settingsModal) closeModal();
  });
  elements.newChat.addEventListener("click", resetConversation);
  elements.newChatButton.addEventListener("click", resetConversation);
  elements.mobileMenu.addEventListener("click", () => {
    document.querySelector(".sidebar").classList.toggle("open");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeModal();
  });
}

window.addEventListener("DOMContentLoaded", init);
