# LLM Thread Watcher

Chrome/Edge extension that tracks your ChatGPT, Claude.ai and Gemini tabs and shows a Windows notification when a reply finishes generating.

- Toolbar badge: blue number = threads still generating, green ✓N = finished threads you haven't looked at yet.
- Popup (toolbar icon or Alt+Shift+L): every open chat tab with its status. Click one to jump to it.
- Notifications: by default only when you're not already looking at that tab (change this in the popup's Settings). Click a notification to open the tab.

## Install (Windows, Chrome or Edge)

1. Unzip this folder somewhere permanent, e.g. `C:\Tools\llm-thread-watcher`.
2. Open `chrome://extensions` (Edge: `edge://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the unzipped folder.
5. Pin the extension (puzzle icon → pin) so you can see the badge.
6. Reload any chat tabs that were already open.

If notifications don't show up, check Windows **Settings → System → Notifications**: notifications must be on for Chrome/Edge, and Do Not Disturb / Focus must be off.

## How detection works

`content.js` checks the page every 0.75 s for the site's "Stop" button, which only exists while a reply is streaming. When the button has been gone for 1.5 s, the thread counts as finished. If a site changes its markup and detection breaks, update the selectors in `SITES` at the top of `content.js`.
