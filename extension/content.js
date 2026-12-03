// Detects whether the current chat tab is generating by looking for the site's "Stop" button.
(() => {
  const SITES = {
    "chatgpt.com": {
      name: "ChatGPT",
      selectors: ['button[data-testid="stop-button"]', 'button[aria-label*="Stop streaming" i]']
    },
    "chat.openai.com": {
      name: "ChatGPT",
      selectors: ['button[data-testid="stop-button"]', 'button[aria-label*="Stop streaming" i]']
    },
    "claude.ai": {
      name: "Claude",
      selectors: ['button[aria-label="Stop response" i]', '[data-is-streaming="true"]']
    },
    "gemini.google.com": {
      name: "Gemini",
      selectors: ['button[aria-label*="Stop response" i]', "button.send-button.stop"]
    }
  };
  const GENERIC_LABEL = /\bstop\s+(generating|streaming|response|answering)\b/i;
  const POLL_MS = 750;
  const FINISH_DEBOUNCE_MS = 1500;

  const site = SITES[location.hostname];
  if (!site) return;

  const isVisible = (el) => el.getClientRects().length > 0;

  function isGenerating() {
    for (const sel of site.selectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (isVisible(el)) return true;
      }
    }
    for (const el of document.querySelectorAll("button[aria-label]")) {
      if (GENERIC_LABEL.test(el.getAttribute("aria-label")) && isVisible(el)) return true;
    }
    return false;
  }

  let generating = false;
  let idleSince = null;
  let lastTitle = "";
  let alive = true;

  function send(type) {
    if (!alive) return;
    try {
      chrome.runtime.sendMessage({
        type,
        site: site.name,
        title: document.title,
        url: location.href
      }).catch(() => {});
    } catch {
      // Extension was reloaded or removed; stop polling in this orphaned script.
      alive = false;
      clearInterval(timer);
    }
  }

  function tick() {
    const now = Date.now();
    if (isGenerating()) {
      idleSince = null;
      if (!generating) {
        generating = true;
        send("started");
      }
    } else if (generating) {
      idleSince ??= now;
      if (now - idleSince >= FINISH_DEBOUNCE_MS) {
        generating = false;
        idleSince = null;
        send("finished");
      }
    }
    if (document.title !== lastTitle) {
      lastTitle = document.title;
      send("update");
    }
  }

  send("hello");
  const timer = setInterval(tick, POLL_MS);
  tick();
})();
