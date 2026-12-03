// Local WebSocket server the browser extension connects to. Each browser (Chrome, Edge, ...)
// is its own connection, so thread ids are namespaced by connection.
const { WebSocketServer } = require("ws");

const PORT = 47823;

function startBridge(onChange) {
  const clients = new Map(); // id -> { ws, browser, threads }
  let nextId = 1;

  const snapshot = () => {
    const threads = [];
    for (const [cid, c] of clients) {
      for (const t of c.threads) threads.push({ ...t, key: `${cid}:${t.tabId}`, clientId: cid, browser: c.browser });
    }
    return { connected: clients.size > 0, threads };
  };
  const emit = () => onChange(snapshot());

  const wss = new WebSocketServer({
    host: "127.0.0.1",
    port: PORT,
    verifyClient: ({ origin }) => /^(chrome|moz)-extension:\/\//.test(origin || "")
  });
  wss.on("error", (err) => console.error("bridge error:", err.message));
  wss.on("connection", (ws) => {
    const id = nextId++;
    clients.set(id, { ws, browser: "Browser", threads: [] });
    ws.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      const c = clients.get(id);
      if (msg.type === "state" && Array.isArray(msg.threads)) {
        c.threads = msg.threads;
        if (msg.browser) c.browser = msg.browser;
        emit();
      }
    });
    ws.on("close", () => {
      clients.delete(id);
      emit();
    });
    emit();
  });

  return {
    snapshot,
    sendCommand(cmd) {
      const targets = cmd.clientId ? [clients.get(cmd.clientId)] : [...clients.values()];
      for (const c of targets) {
        if (c && c.ws.readyState === c.ws.OPEN) c.ws.send(JSON.stringify(cmd));
      }
    }
  };
}

module.exports = { startBridge, PORT };
