const el = document.getElementById("status");
chrome.runtime.sendMessage({ type: "status" }).then(({ connected, tracked }) => {
  el.className = connected ? "on" : "off";
  el.textContent = connected
    ? `Connected to the Toaster widget · ${tracked} chat tab${tracked === 1 ? "" : "s"} tracked`
    : "Toaster widget isn't running. Start “LLM Thread Widget” from the Start menu or its folder.";
});
