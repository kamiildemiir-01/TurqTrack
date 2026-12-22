const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("electronAPI", {
  fetchText: (url) => ipcRenderer.invoke("fetch-text", url),
  refocus: (hard) => ipcRenderer.send("tq-refocus", !!hard),
  openFile: (name, data) => ipcRenderer.invoke("open-file", { name: name, data: data })
});
