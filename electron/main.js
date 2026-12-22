const { app, BrowserWindow, ipcMain, net, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");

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
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, plugins: true }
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

/* Evrak aç: dosyayı geçici klasöre yazar ve Windows'un varsayılan programıyla açar
   (PDF için Acrobat / Edge vb.). Boş dönerse başarılı, değilse hata metni döner. */
ipcMain.handle("open-file", async (_e, arg) => {
  try {
    const name = String((arg && arg.name) || "evrak").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 150) || "evrak";
    const dir = path.join(app.getPath("temp"), "TurqTrack");
    fs.mkdirSync(dir, { recursive: true });
    let file = path.join(dir, name);
    try { fs.writeFileSync(file, Buffer.from(arg.data)); }
    catch (e) {
      /* dosya açıksa (kilitliyse) farklı adla yaz */
      const ext = path.extname(name), base = path.basename(name, ext);
      file = path.join(dir, base + "-" + Date.now() + ext);
      fs.writeFileSync(file, Buffer.from(arg.data));
    }
    return await shell.openPath(file);
  } catch (e) {
    return String((e && e.message) || e);
  }
});

app.on("second-instance", () => {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  refocus(mainWin, false);
});

app.whenReady().then(createWindow);
app.on("window-all-closed", () => app.quit());
