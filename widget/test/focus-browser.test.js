const test = require("node:test");
const assert = require("node:assert/strict");
const { activateBrowser, createCommandHandler } = require("../src/focus-browser");

function fixture(platform, activate) {
  const calls = [];
  const threads = [
    { clientId: 1, tabId: 3, browser: "Chrome" },
    { clientId: 2, tabId: 3, browser: "Edge" },
    { clientId: "cli", tabId: "session", browser: "Terminal" }
  ];
  const bridge = { snapshot: () => ({ threads }), sendCommand: (cmd) => calls.push(cmd) };
  const handler = createCommandHandler(bridge, { platform, activate: activate || (async (browser) => calls.push(browser)) });
  return { handler, calls };
}

test("Windows click hands off to the correct browser before sending the exact tab command", async () => {
  const { handler, calls } = fixture("win32");
  const cmd = { type: "focus", clientId: 2, tabId: 3 };
  await handler(cmd);
  assert.deepEqual(calls, ["Edge", cmd]);
});

test("mark read, CLI, unknown tabs, and other platforms keep the original path", async () => {
  const { handler, calls } = fixture("win32");
  const commands = [
    { type: "markRead", clientId: 1, tabId: 3 },
    { type: "focus", clientId: "cli", tabId: "session" },
    { type: "focus", clientId: 99, tabId: 3 }
  ];
  for (const cmd of commands) await handler(cmd);
  assert.deepEqual(calls, commands);
  const other = fixture("linux");
  const focus = { type: "focus", clientId: 1, tabId: 3 };
  await other.handler(focus);
  assert.deepEqual(other.calls, [focus]);
});

test("native activation failure still sends focus", async () => {
  const { handler, calls } = fixture("win32", async () => { throw Error("failed"); });
  const cmd = { type: "focus", clientId: 1, tabId: 3 };
  await handler(cmd);
  assert.deepEqual(calls, [cmd]);
});

test("a newer click supersedes an older pending focus command", async () => {
  let release;
  const { handler, calls } = fixture("win32", (browser) =>
    browser === "Chrome" ? new Promise((resolve) => { release = resolve; }) : Promise.resolve());
  const first = handler({ type: "focus", clientId: 1, tabId: 3 });
  const second = { type: "focus", clientId: 2, tabId: 3 };
  await handler(second);
  release();
  await first;
  assert.deepEqual(calls, [second]);
});

test("native helper uses a fixed command and allowlisted browser process; errors fall back", async () => {
  const runs = [];
  const run = (file, args, options, callback) => {
    runs.push({ file, args, options });
    callback(Error("PowerShell blocked"));
  };
  await activateBrowser("Chrome", { platform: "win32", run });
  await activateBrowser("Edge", { platform: "win32", run });
  await activateBrowser("other", { platform: "win32", run });
  await activateBrowser("Chrome", { platform: "darwin", run });
  assert.equal(runs.length, 2);
  assert.match(runs[0].file, /powershell\.exe$/);
  assert.equal(runs[0].options.env.TOASTER_BROWSER_PROCESS, "chrome");
  assert.equal(runs[1].options.env.TOASTER_BROWSER_PROCESS, "msedge");
  assert.equal(runs[0].options.windowsHide, true);
  assert.equal(runs[0].options.timeout, 3000);
  assert.deepEqual(runs[0].args, runs[1].args);
});
