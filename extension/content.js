// Detects whether the current chat tab is generating by looking for the site's "Stop" button.
(() => {
  const CHATGPT = {
    // Codex web lives under chatgpt.com/codex.
    name: (path) => (path.startsWith("/codex") ? "Codex" : "ChatGPT"),
    selectors: [
      '[data-testid="stop-button"]',
      'button[aria-label="Stop" i]',
      '#composer-submit-button[aria-label*="Stop" i]',
      'button[aria-label*="Stop streaming" i]',
      'form button[aria-label^="Stop" i]:not([aria-label*="record" i]):not([aria-label*="dictat" i]):not([aria-label*="voice" i])',
      '.result-streaming'
    ]
  };
  const SITES = {
    "chatgpt.com": CHATGPT,
    "chat.openai.com": CHATGPT,
    "claude.ai": {
      // Claude Code on the web lives under claude.ai/code.
      name: (path) => (path.startsWith("/code") ? "Claude Code" : "Claude"),
      selectors: ['button[aria-label="Stop response" i]', '[data-is-streaming="true"]']
    },
    "gemini.google.com": {
      name: "Gemini",
      selectors: ['button[aria-label*="Stop response" i]', "button.send-button.stop"]
    },
    // Jules and Devin selectors are unverified best guesses; the generic Stop-label check also applies.
    "jules.google.com": {
      name: "Jules",
      selectors: ['button[aria-label*="Stop Jules" i]', 'button[aria-label*="Pause Jules" i]']
    },
    "app.devin.ai": {
      name: "Devin",
      selectors: ['button[aria-label*="Stop Devin" i]', 'button[aria-label*="Pause Devin" i]']
    }
  };
  const GENERIC_LABEL = /\bstop\s+(generating|streaming|response|answering|task|run|agent)\b/i;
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
    for (const el of document.querySelectorAll("button[aria-label], button[title], button[data-testid]")) {
      const label = [el.getAttribute("aria-label"), el.getAttribute("title"), el.getAttribute("data-testid")].join(" ");
      if ((GENERIC_LABEL.test(label) || /\bstop-button\b/i.test(label)) && isVisible(el)) return true;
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
        site: typeof site.name === "function" ? site.name(location.pathname) : site.name,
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
