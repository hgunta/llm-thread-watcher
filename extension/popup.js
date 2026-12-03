const el = document.getElementById("status");
chrome.runtime.sendMessage({ type: "status" }).then(({ connected, tracked }) => {
  el.className = connected ? "on" : "off";
  el.textContent = connected
    ? `Connected to the Toaster widget · ${tracked} chat tab${tracked === 1 ? "" : "s"} tracked`
    : "The OpenToaster widget isn't running. Start “OpenToaster” from the Start menu.";
});
