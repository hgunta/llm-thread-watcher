const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("widget", {
  getState: () => ipcRenderer.invoke("get-state"),
  onState: (cb) => ipcRenderer.on("state", (_, s) => cb(s)),
  setCollapsed: (v) => ipcRenderer.send("set-collapsed", v),
  fitHeight: (h) => ipcRenderer.send("fit-height", h),
  command: (cmd) => ipcRenderer.send("command", cmd),
  hide: () => ipcRenderer.send("hide")
});
