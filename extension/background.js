const DEFAULT_SETTINGS = { notifyWhenFocused: false, requireInteraction: false };

let queue = Promise.resolve();
// Serializes storage read-modify-write so concurrent events don't clobber each other.
function withThreads(fn) {
  queue = queue.then(async () => {
    const { threads = {} } = await chrome.storage.session.get("threads");
    const result = await fn(threads);
    await chrome.storage.session.set({ threads });
    await updateBadge(threads);
    pushToWidget(threads);
    return result;
  }).catch((err) => console.error(err));
  return queue;
}

async function getSettings() {
  const { settings = {} } = await chrome.storage.sync.get("settings");
  return { ...DEFAULT_SETTINGS, ...settings };
}

async function updateBadge(threads) {
  const list = Object.values(threads);
  const running = list.filter((t) => t.status === "generating").length;
  const unseen = list.filter((t) => t.status === "done" && !t.seen).length;
  if (running > 0) {
    await chrome.action.setBadgeBackgroundColor({ color: "#2563eb" });
    await chrome.action.setBadgeText({ text: String(running) });
  } else if (unseen > 0) {
    await chrome.action.setBadgeBackgroundColor({ color: "#16a34a" });
    await chrome.action.setBadgeText({ text: `✓${unseen}` });
  } else {
    await chrome.action.setBadgeText({ text: "" });
  }
}

async function isTabFocused(tab) {
  if (!tab.active) return false;
  try {
    const win = await chrome.windows.get(tab.windowId);
    return win.focused;
  } catch {
    return false;
  }
}

function cleanTitle(title, site) {
  const t = (title || "").replace(/\s*[-|]\s*(ChatGPT|Claude|Gemini)\s*$/i, "").trim();
  return t && t.toLowerCase() !== site.toLowerCase() ? t : `${site} chat`;
}

async function notifyFinished(thread, tab) {
  const settings = await getSettings();
  if (!settings.notifyWhenFocused && (await isTabFocused(tab))) return false;
  const secs = thread.startedAt ? Math.round((thread.finishedAt - thread.startedAt) / 1000) : null;
  await chrome.notifications.create(`tab-${tab.id}`, {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: `Ding! ${thread.site} is ready`,
    message: cleanTitle(thread.title, thread.site),
    contextMessage: secs != null ? `Toasted for ${secs}s · click to open` : "Click to open",
    requireInteraction: settings.requireInteraction,
    // The desktop widget plays its own toaster sound, so don't double up with the system chime.
    silent: widget?.readyState === WebSocket.OPEN,
    priority: 2
  });
  return true;
}

const TAB_EVENTS = new Set(["hello", "started", "finished", "update"]);

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tab = sender.tab;
  if (!TAB_EVENTS.has(msg.type) || !tab || tab.id == null) return;
  withThreads(async (threads) => {
    const now = Date.now();
    const prev = threads[tab.id];
    const t = {
      tabId: tab.id,
      windowId: tab.windowId,
      status: "idle",
      seen: true,
      ...prev,
      site: msg.site,
      title: msg.title,
      url: msg.url
    };
    if (msg.type === "hello" && prev?.status === "generating") t.status = "idle";
    if (msg.type === "started") {
      t.status = "generating";
      t.startedAt = now;
      t.finishedAt = null;
      t.seen = false;
      chrome.notifications.clear(`tab-${tab.id}`);
    }
    if (msg.type === "finished") {
      t.status = "done";
      t.finishedAt = now;
      t.seen = await isTabFocused(tab);
      await notifyFinished(t, tab);
    }
    threads[tab.id] = t;
  });
});

async function focusTab(tabId) {
  const tab = await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(tab.windowId, { focused: true });
}

chrome.notifications.onClicked.addListener((id) => {
  const m = /^tab-(\d+)$/.exec(id);
  if (!m) return;
  chrome.notifications.clear(id);
  focusTab(Number(m[1])).catch(() => {});
});

function markSeen(tabId) {
  withThreads((threads) => {
    const t = threads[tabId];
    if (t && t.status === "done") t.seen = true;
  });
}

chrome.tabs.onActivated.addListener(({ tabId }) => markSeen(tabId));

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  const [tab] = await chrome.tabs.query({ active: true, windowId });
  if (tab) markSeen(tab.id);
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.notifications.clear(`tab-${tabId}`);
  withThreads((threads) => {
    delete threads[tabId];
  });
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === "focus") {
    focusTab(msg.tabId).then(() => sendResponse(true), () => sendResponse(false));
    return true;
  }
  if (msg.type === "clearFinished") {
    clearDone(() => true).then(() => sendResponse(true));
    return true;
  }
});

function clearDone(predicate) {
  return withThreads((threads) => {
    for (const t of Object.values(threads)) {
      if (t.status === "done" && predicate(t)) {
        t.status = "idle";
        t.seen = true;
      }
    }
  });
}

function setSeen(predicate) {
  return withThreads((threads) => {
    for (const t of Object.values(threads)) if (t.status === "done" && predicate(t)) t.seen = true;
  });
}

// --- Desktop widget bridge -------------------------------------------------
// The optional LLM Thread Widget app listens on localhost. If it isn't running,
// connection attempts fail quietly and we retry every 30s.
const WIDGET_URL = "ws://127.0.0.1:47823";
const BROWSER = /Edg\//.test(navigator.userAgent) ? "Edge" : "Chrome";
let widget = null;
let widgetPing = null;

function widgetPayload(threads) {
  const list = Object.values(threads)
    .filter((t) => t.status !== "idle")
    .map(({ tabId, site, title, status, seen, startedAt, finishedAt }) => ({ tabId, site, title, status, seen, startedAt, finishedAt }));
  return JSON.stringify({ type: "state", browser: BROWSER, threads: list });
}

function pushToWidget(threads) {
  if (widget?.readyState === WebSocket.OPEN) widget.send(widgetPayload(threads));
}

function connectWidget() {
  if (widget && widget.readyState <= WebSocket.OPEN) return;
  try {
    widget = new WebSocket(WIDGET_URL);
  } catch {
    return;
  }
  widget.onopen = async () => {
    const { threads = {} } = await chrome.storage.session.get("threads");
    pushToWidget(threads);
    // Regular traffic keeps the service worker alive while the widget is connected.
    widgetPing = setInterval(() => widget?.readyState === WebSocket.OPEN && widget.send('{"type":"ping"}'), 20000);
  };
  widget.onmessage = (e) => {
    let cmd;
    try {
      cmd = JSON.parse(e.data);
    } catch {
      return;
    }
    if (cmd.type === "focus") focusTab(cmd.tabId).catch(() => {});
    if (cmd.type === "markRead") setSeen((t) => t.tabId === cmd.tabId);
    if (cmd.type === "markAllRead") setSeen(() => true);
    if (cmd.type === "clearRead") clearDone((t) => t.seen);
  };
  widget.onclose = () => {
    clearInterval(widgetPing);
    widget = null;
  };
  widget.onerror = () => {};
}

chrome.alarms.create("widget-reconnect", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((a) => a.name === "widget-reconnect" && connectWidget());
connectWidget();

chrome.runtime.onStartup.addListener(() => chrome.storage.session.set({ threads: {} }));
