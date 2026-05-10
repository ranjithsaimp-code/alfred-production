const state = {
  tasks: [],
  memories: [],
  startup: [],
  drafts: [],
  memoryEvents: [],
  personPatterns: [],
  followupRules: [],
};

const els = {
  briefText: document.getElementById("briefText"),
  suggestionText: document.getElementById("suggestionText"),
  taskCount: document.getElementById("taskCount"),
  taskList: document.getElementById("taskList"),
  draftCount: document.getElementById("draftCount"),
  draftList: document.getElementById("draftList"),
  memoryList: document.getElementById("memoryList"),
  patternList: document.getElementById("patternList"),
  ruleList: document.getElementById("ruleList"),
  patternCount: document.getElementById("patternCount"),
  ruleCount: document.getElementById("ruleCount"),
  evolutionText: document.getElementById("evolutionText"),
  startupList: document.getElementById("startupList"),
  integrationList: document.getElementById("integrationList"),
  answerText: document.getElementById("answerText"),
  voiceStatus: document.getElementById("voiceStatus"),
  commandForm: document.getElementById("commandForm"),
  commandInput: document.getElementById("commandInput"),
  toast: document.getElementById("toast"),
};

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-alfred-user-id": "00000000-0000-0000-0000-000000000001",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(await response.text());
  return response.json();
}

async function loadState() {
  try {
    const data = await api("/api/state");
    Object.assign(state, data);
    render();
    loadIntegrations();
    toast("Alfred connected.");
  } catch (error) {
    toast("Could not load Alfred state.");
  }
}

function render() {
  const openTasks = state.tasks.filter((task) => task.status === "open");
  const urgent = openTasks.filter((task) => task.priority === "high");
  els.taskCount.textContent = `${openTasks.length} Open`;
  els.briefText.textContent = `Sir, ${urgent.length} urgent item${urgent.length === 1 ? "" : "s"} need attention. Money risk and site execution stay first.`;

  els.taskList.replaceChildren(...openTasks.map((task) => item({
    title: task.title,
    badge: task.priority,
    body: `${task.project} · ${task.owner} · ${task.due_text || "Today"}`,
    priority: task.priority,
  })));

  els.draftCount.textContent = String(state.drafts.length);
  els.draftList.replaceChildren(...state.drafts.slice(0, 5).map((draft) => draftItem(draft)));

  els.memoryList.replaceChildren(...state.memories.map((memory) => item({
    title: memory.memory_type || "Memory",
    badge: String(memory.importance || 50),
    body: memory.memory,
  })));

  els.patternCount.textContent = String(state.personPatterns.length);
  els.patternList.replaceChildren(...state.personPatterns.map((pattern) => item({
    title: pattern.person_name,
    badge: `${pattern.confidence}%`,
    body: pattern.pattern,
  })));

  els.ruleCount.textContent = String(state.followupRules.length);
  els.ruleList.replaceChildren(...state.followupRules.map((rule) => item({
    title: rule.name,
    badge: rule.escalation_after_minutes ? `${rule.escalation_after_minutes}m` : "Active",
    body: `${rule.trigger}. ${rule.action}`,
  })));

  els.startupList.replaceChildren(...state.startup.map((action) => item({
    title: action.title,
    badge: action.stage,
    body: action.text,
  })));
}

function draftItem(draft) {
  const node = item({
    title: draft.recipient_name || draft.to || "WhatsApp",
    badge: draft.status,
    body: draft.message,
  });
  const actions = document.createElement("div");
  actions.className = "actions";
  const send = document.createElement("button");
  send.className = "primary";
  send.type = "button";
  send.textContent = "Send";
  send.addEventListener("click", () => sendDraft(draft));
  actions.append(send);
  node.append(actions);
  return node;
}

function item({ title, badge, body, priority = "medium" }) {
  const node = document.createElement("article");
  node.className = `item ${priority}`;
  node.innerHTML = `
    <div class="itemTop">
      <h3>${escapeHtml(title)}</h3>
      <span>${escapeHtml(badge)}</span>
    </div>
    <p>${escapeHtml(body)}</p>
  `;
  return node;
}

async function generateBrief() {
  try {
    const brief = await api("/api/brief", { method: "POST" });
    els.briefText.textContent = brief.summary;
    els.suggestionText.textContent = brief.recommendation || "Close the highest risk item first.";
    toast("Brief generated.");
  } catch {
    toast("Brief generation failed.");
  }
}

async function askAlfred(text) {
  try {
    const result = await api("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message: text }),
    });
    els.answerText.textContent = result.answer;
    switchPanel("askPanel");
    speak(result.answer);
  } catch {
    toast("Alfred brain did not respond.");
  }
}

async function createTask(text) {
  try {
    const task = await api("/api/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: text,
        owner: detectOwner(text),
        project: /personal/i.test(text) ? "Personal" : "CEO Desk",
        priority: /urgent|today|critical/i.test(text) ? "high" : "medium",
        source: "Alfred",
        due: /tomorrow/i.test(text) ? "Tomorrow" : "Today",
      }),
    });
    state.tasks.unshift(task);
    if (/ask|tell|send|message|whatsapp/i.test(text)) {
      const draft = await api("/api/drafts", {
        method: "POST",
        body: JSON.stringify({
          to: detectOwner(text),
          message: text,
        }),
      });
      state.drafts.unshift(draft);
    }
    render();
    toast("Task captured.");
  } catch {
    toast("Task capture failed.");
  }
}

async function sendDraft(draft) {
  try {
    await api("/api/wati", {
      method: "POST",
      body: JSON.stringify({ draftId: draft.id }),
    });
    draft.status = "sent";
    render();
    toast("WhatsApp sent.");
  } catch {
    toast("WATI not ready. Add phone number and WATI keys.");
  }
}

async function loadIntegrations() {
  try {
    const status = await api("/api/integrations");
    els.integrationList.replaceChildren(
      ...Object.entries(status)
        .filter(([key]) => key !== "notes")
        .map(([key, value]) => item({
          title: key.toUpperCase(),
          badge: value ? "Ready" : "Missing",
          body: status.notes?.[key] || "",
          priority: value ? "low" : "high",
        }))
    );
  } catch {
    els.integrationList.replaceChildren(item({
      title: "Integrations",
      badge: "Error",
      body: "Could not load integration status.",
      priority: "high",
    }));
  }
}

async function remember(text) {
  const memory = text.replace(/remember/gi, "").trim();
  if (!memory) return;
  try {
    const saved = await api("/api/memories", {
      method: "POST",
      body: JSON.stringify({ memory }),
    });
    state.memories.unshift(saved);
    render();
    switchPanel("memoryPanel");
    toast("Memory stored.");
  } catch {
    toast("Memory save failed.");
  }
}

async function evolveMemory() {
  try {
    const result = await api("/api/evolve", { method: "POST" });
    els.evolutionText.textContent = result.insight;
    state.memoryEvents.unshift(result.event);
    switchPanel("memoryPanel");
    speak(result.insight);
    toast("Memory evolved.");
  } catch {
    toast("Evolution failed. Run the DB upgrade SQL first.");
  }
}

function readBrief() {
  const openTasks = state.tasks.filter((task) => task.status === "open");
  const script = [
    els.briefText.textContent,
    ...openTasks.slice(0, 5).map((task, index) => `${index + 1}. ${task.title}. Owner: ${task.owner}.`),
  ].join(" ");
  speak(script);
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = speechSynthesis.getVoices();
  utterance.voice = voices.find((voice) => /en-GB/i.test(voice.lang)) || voices.find((voice) => /en/i.test(voice.lang)) || null;
  utterance.rate = 0.84;
  utterance.pitch = 0.76;
  speechSynthesis.speak(utterance);
}

function startListening() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    toast("Voice input is not supported in this browser. Use phone dictation or type.");
    return;
  }
  const recognition = new Recognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.onstart = () => {
    els.voiceStatus.textContent = "Listening";
    toast("Listening.");
  };
  recognition.onresult = (event) => {
    const text = event.results[0][0].transcript;
    els.commandInput.value = text;
    askAlfred(text);
  };
  recognition.onerror = () => {
    els.voiceStatus.textContent = "Error";
    toast("I could not hear clearly.");
  };
  recognition.onend = () => {
    els.voiceStatus.textContent = "Ready";
  };
  recognition.start();
}

function switchPanel(id) {
  document.querySelectorAll(".panel").forEach((panel) => panel.classList.toggle("active", panel.id === id));
  document.querySelectorAll(".tabs button").forEach((button) => button.classList.toggle("active", button.dataset.panel === id));
}

function detectOwner(text) {
  const match = text.match(/\b(?:ask|tell|send|remind|message)\s+([A-Z][a-zA-Z]+)/);
  return match?.[1] || "You";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

let toastTimer;
function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
}

document.querySelectorAll(".tabs button").forEach((button) => {
  button.addEventListener("click", () => switchPanel(button.dataset.panel));
});

document.getElementById("refreshButton").addEventListener("click", loadState);
document.getElementById("speakButton").addEventListener("click", readBrief);
document.getElementById("readButton").addEventListener("click", readBrief);
document.getElementById("briefButton").addEventListener("click", generateBrief);
document.getElementById("evolveButton").addEventListener("click", evolveMemory);
document.getElementById("listenButton").addEventListener("click", startListening);
document.getElementById("commandMic").addEventListener("click", startListening);
document.getElementById("stopSpeakButton").addEventListener("click", () => speechSynthesis.cancel());

els.commandForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = els.commandInput.value.trim();
  if (!text) return;
  els.commandInput.value = "";
  if (/remember/i.test(text)) return remember(text);
  if (/evolve|pattern|learn/i.test(text)) return evolveMemory();
  if (/^(what|why|how|should|guide|advise|explain)/i.test(text)) return askAlfred(text);
  return createTask(text);
});

loadState();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
