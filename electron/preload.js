const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("electronAPI", {
  fetchText: (url) => ipcRenderer.invoke("fetch-text", url),
  refocus: (hard) => ipcRenderer.send("tq-refocus", !!hard)
});
