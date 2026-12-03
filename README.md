# LLM Thread Watcher

Know when your AI chats and coding agents are done, without babysitting them.

| Tool | Tracked via | Status |
|---|---|---|
| ChatGPT, Claude.ai, Gemini | Extension (looks for the Stop button) | Tested on mock pages only |
| Codex web (chatgpt.com/codex), Claude Code on the web (claude.ai/code) | Extension | Best-guess detection, unverified |
| Jules (jules.google.com), Devin (app.devin.ai) | Extension | Best-guess detection, unverified |
| Claude Code CLI, Codex CLI, Gemini CLI | Their hook settings, added by the widget | Widget side tested; hooks untested on Windows |

Two parts:

| Part | What it does | Required? |
|---|---|---|
| `widget/` (Windows app "LLM Thread Widget") | Always-on-top "Toaster" widget that keeps every thread in view: **Toasting** (running), **Ready** (finished, not looked at yet), **Eaten** (finished and viewed). Plays a toaster pop-and-ding when a chat finishes. Each thread shows its site's logo. |
| `extension/` (Chrome/Edge) | Runs in the background, watches chat tabs and feeds the widget. Its toolbar popup only shows whether the widget is connected. |

## Install

### 1. Extension (once)
1. Unzip somewhere permanent, e.g. `C:\Tools\llm-thread-watcher`.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. **Load unpacked** → pick the `extension` folder.
4. Pin it (puzzle icon → pin). Reload chat tabs that were already open.

### 2. Widget (once)
Unzip `LLM-Thread-Widget-1.0.0-win-x64.zip` somewhere permanent (e.g. `C:\Tools\LLM Thread Widget`) and run `LLM Thread Widget.exe` once. From then on it starts with Windows automatically and lives in the tray. The extension finds it on its own — nothing to pair or configure. Windows SmartScreen may warn because the app isn't code-signed: **More info → Run anyway**.

### 3. Terminal tools (optional)
Right-click the Toaster tray icon → **Connect Claude Code, Codex and Gemini CLI**. This adds hooks to `~/.claude/settings.json`, `~/.codex/hooks.json` and `~/.gemini/settings.json` (only for tools that are installed; the original file is saved next to it as `*.toaster-backup`). Start a new session in each tool afterwards. Codex asks you to trust new hooks once: run `/hooks` and trust the Toaster entries. **Disconnect terminal tools** removes them again.

Terminal threads show up as `<project folder> · <your prompt>`. Clicking one marks it read (the widget can't bring a terminal window to the front). If you interrupt Claude Code with Esc, its thread stays in Toasting until your next prompt.

## Using it
- A thread moves from **Ready** to **Eaten** when you switch to its tab, click it in the widget, or hit ✓.
- Click any thread in the widget to jump to that tab. **Mark all read** / **Clear** tidy up.
- **–** collapses the widget to a small pill ("2 toasting · 1 ready"); click the pill to expand. Drag the header (or the pill's grip) to move it.
- Speaker button mutes the toaster sound.
- Tray icon: show/hide, toggle "Start with Windows", quit.

## How it works
- `extension/content.js` checks each chat page for the site's "Stop" button, which only exists while a reply is streaming. Gone for 1.5 s = finished. If a site changes its markup, update `SITES` at the top of that file.
- Terminal hooks run `toaster-hook.ps1`, which POSTs the hook's JSON to `http://127.0.0.1:47823/hook/<tool>`. Requests from web pages are rejected.
- The extension connects to the widget over `ws://127.0.0.1:47823` (localhost only; the widget only accepts browser-extension origins) and retries every 30 s if the widget isn't running.

## Building the widget
```
cd widget
npm install
npm start           # run locally
npm run dist:win    # Windows zip in widget/dist
```
