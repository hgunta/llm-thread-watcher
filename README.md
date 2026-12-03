# LLM Thread Watcher

Know when your ChatGPT, Claude.ai and Gemini chats are done, without babysitting the tabs.

Two parts:

| Part | What it does | Required? |
|---|---|---|
| `extension/` (Chrome/Edge) | Watches chat tabs, shows a "Ding! … is ready" notification, toolbar badge and popup list | Yes |
| `widget/` (Windows app "LLM Thread Widget") | Always-on-top "Toaster" widget that keeps every thread in view: **Toasting** (running), **Ready** (finished, not looked at yet), **Eaten** (finished and viewed). Plays a toaster pop-and-ding when a chat finishes. | Optional |

## Install

### 1. Extension (once)
1. Unzip somewhere permanent, e.g. `C:\Tools\llm-thread-watcher`.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. **Load unpacked** → pick the `extension` folder.
4. Pin it (puzzle icon → pin). Reload chat tabs that were already open.

### 2. Widget (once, optional)
Unzip `LLM-Thread-Widget-1.0.0-win-x64.zip` somewhere permanent (e.g. `C:\Tools\LLM Thread Widget`) and run `LLM Thread Widget.exe` once. From then on it starts with Windows automatically and lives in the tray. The extension finds it on its own — nothing to pair or configure. Windows SmartScreen may warn because the app isn't code-signed: **More info → Run anyway**.

## Using it
- A thread moves from **Ready** to **Eaten** when you switch to its tab, click it in the widget, or hit ✓.
- Click any thread in the widget to jump to that tab. **Mark all read** / **Clear** tidy up.
- **–** collapses the widget to a small pill ("2 toasting · 1 ready"); click the pill to expand. Drag the header (or the pill's grip) to move it.
- Speaker button mutes the toaster sound. When the widget is running, the browser notification is silent so you don't get two sounds.
- Tray icon: show/hide, toggle "Start with Windows", quit.
- Extension popup (toolbar icon or **Alt+Shift+L**) still works with or without the widget.

If notifications don't show up: Windows **Settings → System → Notifications** — notifications on for Chrome/Edge, Do Not Disturb off.

## How it works
- `extension/content.js` checks each chat page for the site's "Stop" button, which only exists while a reply is streaming. Gone for 1.5 s = finished. If a site changes its markup, update `SITES` at the top of that file.
- The extension connects to the widget over `ws://127.0.0.1:47823` (localhost only; the widget only accepts browser-extension origins) and retries every 30 s if the widget isn't running.

## Building the widget
```
cd widget
npm install
npm start           # run locally
npm run dist:win    # Windows zip in widget/dist
```
