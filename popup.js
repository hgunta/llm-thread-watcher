const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const ORDER = { generating: 0, done: 1, idle: 2 };

function fmtDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

function cleanTitle(title, site) {
  const t = (title || "").replace(/\s*[-|]\s*(ChatGPT|Claude|Gemini)\s*$/i, "").trim();
  return t && t.toLowerCase() !== site.toLowerCase() ? t : `${site} chat`;
}

function describe(t, now) {
  if (t.status === "generating") return `Generating… ${fmtDuration(now - t.startedAt)}`;
  if (t.status === "done") {
    const took = t.startedAt ? ` in ${fmtDuration(t.finishedAt - t.startedAt)}` : "";
    return `Finished${took} · ${fmtDuration(now - t.finishedAt)} ago`;
  }
  return "Idle";
}

async function render() {
  const { threads = {} } = await chrome.storage.session.get("threads");
  const now = Date.now();
  const list = Object.values(threads).sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || (a.seen - b.seen) || (b.finishedAt || 0) - (a.finishedAt || 0)
  );
  emptyEl.hidden = list.length > 0;
  listEl.replaceChildren(
    ...list.map((t) => {
      const li = document.createElement("li");
      li.className = `${t.status}${t.seen ? " seen" : ""}`;
      li.dataset.tabId = t.tabId;
      li.innerHTML = `<span class="dot"></span><div class="info"><div class="title"></div><div class="meta"></div></div>`;
      li.querySelector(".title").textContent = cleanTitle(t.title, t.site);
      li.querySelector(".meta").textContent = `${t.site} · ${describe(t, now)}`;
      li.addEventListener("click", async () => {
        await chrome.runtime.sendMessage({ type: "focus", tabId: t.tabId });
        window.close();
      });
      return li;
    })
  );
}

document.getElementById("clear").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "clearFinished" });
  render();
});

async function initSettings() {
  const { settings = {} } = await chrome.storage.sync.get("settings");
  for (const key of ["notifyWhenFocused", "requireInteraction"]) {
    const box = document.getElementById(key);
    box.checked = !!settings[key];
    box.addEventListener("change", async () => {
      const { settings: cur = {} } = await chrome.storage.sync.get("settings");
      await chrome.storage.sync.set({ settings: { ...cur, [key]: box.checked } });
    });
  }
}

chrome.storage.onChanged.addListener((_, area) => area === "session" && render());
setInterval(render, 1000);
initSettings();
render();
