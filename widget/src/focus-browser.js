const { execFile } = require("node:child_process");
const path = require("node:path");

const BROWSER_PROCESSES = new Map([["Chrome", "chrome"], ["Edge", "msedge"]]);

// Windows restricts foreground activation by background processes. Run this
// only in response to a widget click, while the widget owns the foreground.
// The browser extension still selects the exact tab/window after this handoff.
const ACTIVATE = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class ToasterForeground {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint processId);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(uint processId);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hwnd, int command);
}
'@
$foreground = [ToasterForeground]::GetForegroundWindow()
[uint32]$foregroundOwner = 0
[void][ToasterForeground]::GetWindowThreadProcessId($foreground, [ref]$foregroundOwner)
# Do not pull focus away from an app the user switched to after clicking.
if ($foregroundOwner -ne [uint32]$env:TOASTER_WIDGET_PID) { exit 0 }
$browser = Get-Process -Name $env:TOASTER_BROWSER_PROCESS -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } |
    Select-Object -First 1
if ($null -eq $browser) { exit 0 }
[void][ToasterForeground]::AllowSetForegroundWindow([uint32]$browser.Id)
$hwnd = $browser.MainWindowHandle
if ([ToasterForeground]::IsIconic($hwnd)) {
    [void][ToasterForeground]::ShowWindowAsync($hwnd, 9)
}
[void][ToasterForeground]::SetForegroundWindow($hwnd)
`;

function activateBrowser(browser, { platform = process.platform, run = execFile } = {}) {
  const browserProcess = BROWSER_PROCESSES.get(browser);
  if (platform !== "win32" || !browserProcess) return Promise.resolve();
  const powershell = path.win32.join(process.env.SystemRoot || "C:\\Windows",
    "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  return new Promise((resolve) => {
    // Static script and allowlisted process name: no page titles or URLs
    // are interpolated into commands. The extension remains the fallback.
    try {
      run(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(ACTIVATE, "utf16le").toString("base64")], {
        windowsHide: true,
        timeout: 3000,
        env: { ...process.env, TOASTER_WIDGET_PID: String(process.pid), TOASTER_BROWSER_PROCESS: browserProcess }
      }, () => resolve());
    } catch {
      resolve();
    }
  });
}

function createCommandHandler(bridge, { platform = process.platform, activate = activateBrowser } = {}) {
  let latestFocus = 0;
  return async (cmd) => {
    if (cmd.type !== "focus") {
      bridge.sendCommand(cmd);
      return;
    }
    const request = ++latestFocus;
    const thread = bridge.snapshot().threads.find((t) => t.clientId === cmd.clientId && t.tabId === cmd.tabId);
    if (platform === "win32" && BROWSER_PROCESSES.has(thread?.browser)) {
      try {
        await activate(thread.browser);
      } catch {
        // Still attempt the original extension-only path.
      }
    }
    // If a second toast was clicked during the native handoff, don't send
    // the older tab-selection request after the newer one.
    if (request === latestFocus) bridge.sendCommand(cmd);
  };
}

module.exports = { activateBrowser, createCommandHandler };
