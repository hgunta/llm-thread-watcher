// Adds (or removes) Toaster hooks in the user-level configs of Claude Code, Codex and Gemini CLI.
const fs = require("fs");
const os = require("os");
const path = require("path");

const MARK = "toaster-hook.ps1";
const TOOLS = [
  {
    name: "Claude Code",
    tool: "claude",
    file: [".claude", "settings.json"],
    events: ["UserPromptSubmit", "Stop", "StopFailure", "SessionEnd"],
    handler: (command) => ({ type: "command", command, shell: "powershell", async: true, timeout: 10 })
  },
  {
    name: "Codex",
    tool: "codex",
    file: [".codex", "hooks.json"],
    events: ["UserPromptSubmit", "Stop", "Interrupt", "SessionEnd"],
    handler: (command) => ({ type: "command", command, commandWindows: command, async: true, timeout: 10 })
  },
  {
    name: "Gemini CLI",
    tool: "gemini",
    file: [".gemini", "settings.json"],
    events: ["BeforeAgent", "AfterAgent", "SessionEnd"],
    handler: (command) => ({ name: "toaster", type: "command", command, timeout: 5000 })
  }
];

const hookCommand = (script, tool) =>
  `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${script}" ${tool}`;

const hasToasterHooks = (file) => fs.existsSync(file) && fs.readFileSync(file, "utf8").includes(MARK);

function configureHooks(scriptPath, enable, home = os.homedir()) {
  const results = [];
  for (const t of TOOLS) {
    const file = path.join(home, ...t.file);
    if (!fs.existsSync(path.dirname(file)) || (!enable && !hasToasterHooks(file))) {
      if (enable) results.push(`${t.name}: not found, skipped`);
      continue;
    }
    let cfg = {};
    if (fs.existsSync(file)) {
      try {
        cfg = JSON.parse(fs.readFileSync(file, "utf8") || "{}");
      } catch {
        results.push(`${t.name}: couldn't parse ${file}, left unchanged`);
        continue;
      }
      if (!fs.existsSync(`${file}.toaster-backup`)) fs.copyFileSync(file, `${file}.toaster-backup`);
    }
    const hooks = cfg.hooks || {};
    for (const ev of t.events) {
      const groups = (hooks[ev] || [])
        .map((g) => ({ ...g, hooks: (g.hooks || []).filter((h) => !String(h.command || "").includes(MARK)) }))
        .filter((g) => g.hooks.length);
      if (enable) groups.push({ hooks: [t.handler(hookCommand(scriptPath, t.tool))] });
      if (groups.length) hooks[ev] = groups;
      else delete hooks[ev];
    }
    if (Object.keys(hooks).length) cfg.hooks = hooks;
    else delete cfg.hooks;
    fs.writeFileSync(file, `${JSON.stringify(cfg, null, 2)}\n`);
    results.push(`${t.name}: ${enable ? "connected" : "disconnected"}`);
  }
  return results;
}

module.exports = { configureHooks, MARK };
