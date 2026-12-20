const { app, BrowserWindow, ipcMain, net, Menu, shell } = require("electron");
const path = require("path");

if (!app.requestSingleInstanceLock()) { app.quit(); }

let mainWin = null;

/* Windows'ta bir pencere kapandıktan veya uygulama arka plana geçip geri geldikten sonra
   yazı kutularının klavyeyi alamaması sorununa karşı: klavye odağını sayfaya geri ver. */
function refocus(win, hard) {
  if (!win || win.isDestroyed()) return;
  if (hard && process.platform === "win32") { win.blur(); win.focus(); }
  else if (!win.isFocused()) win.focus();
  if (!win.webContents.isFocused()) win.webContents.focus();
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const w = new BrowserWindow({
    width: 1280, height: 860, backgroundColor: "#0a0e27", autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false }
  });
  mainWin = w;
  w.loadFile(path.join(__dirname, "..", "www", "index.html"));
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow" };
  });
  w.on("focus", () => { if (!w.webContents.isFocused()) w.webContents.focus(); });
  w.on("restore", () => refocus(w, false));
  w.on("closed", () => { mainWin = null; });
}

ipcMain.handle("fetch-text", async (_e, url) => {
  if (!/^https:\/\/www\.tcmb\.gov\.tr\//.test(String(url))) throw new Error("izin yok");
  const r = await net.fetch(url);
  return { status: r.status, text: await r.text() };
});

ipcMain.on("tq-refocus", (e, hard) => {
  refocus(BrowserWindow.fromWebContents(e.sender), !!hard);
});

app.on("second-instance", () => {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  refocus(mainWin, false);
});

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
