import { app, ipcMain, BrowserWindow } from "electron";
import updater from "electron-updater";
import { join } from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
function parseServerConfig(input) {
  if (!input || typeof input !== "object" || !("url" in input) || typeof input.url !== "string") {
    throw new Error("Cấu hình cần có trường url dạng chuỗi.");
  }
  if (!input.url.trim()) return "";
  const url = new URL(input.url.trim());
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("URL server phải là HTTP/HTTPS, không chứa tài khoản, query hoặc fragment.");
  }
  return url.href.endsWith("/") ? url.href : `${url.href}/`;
}
function readServerConfig(file) {
  return parseServerConfig(JSON.parse(readFileSync(file, "utf8")));
}
const { autoUpdater } = updater;
const smoke = process.argv.includes("--smoke-test");
if (smoke) {
  app.disableHardwareAcceleration();
  app.setPath("userData", join(app.getAppPath(), ".cache/smoke-profile"));
  setTimeout(() => {
    console.error("Smoke test timed out");
    app.exit(1);
  }, 2e4).unref();
}
if (!app.requestSingleInstanceLock()) app.exit(0);
let window;
let state;
let checking = false;
let downloading = false;
app.on("second-instance", () => {
  if (window?.isMinimized()) window.restore();
  window?.focus();
});
function publish(patch) {
  state = { ...state, ...patch };
  if (window && !window.isDestroyed()) window.webContents.send("update:state", state);
}
async function check() {
  if (!app.isPackaged || !state.serverUrl || checking || downloading || state.status === "downloaded") return;
  checking = true;
  publish({ status: "checking", message: "Đang kiểm tra cập nhật…", progress: void 0 });
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    publish({ status: "error", message: `Không thể kiểm tra cập nhật: ${String(error)}` });
  } finally {
    checking = false;
  }
}
async function createWindow() {
  window = new BrowserWindow({
    width: 560,
    height: 580,
    minWidth: 440,
    minHeight: 500,
    backgroundColor: "#f5f5f4",
    title: "Update App Demo",
    show: !smoke,
    webPreferences: {
      preload: join(import.meta.dirname, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: !smoke
    }
  });
  window.setMenu(null);
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  if (process.env.ELECTRON_RENDERER_URL && !app.isPackaged) {
    await window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    await window.loadFile(join(import.meta.dirname, "../renderer/index.html"));
  }
  if (smoke) {
    const result = await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
      const until = Date.now() + 5000;
      const timer = setInterval(() => {
        const version = document.querySelector('[data-version]')?.textContent;
        if (version) { clearInterval(timer); resolve({ version, text: document.body.innerText }); }
        else if (Date.now() > until) { clearInterval(timer); reject(new Error('Version did not render')); }
      }, 50);
    })`);
    if (result.version !== app.getVersion()) throw new Error("Rendered version does not match app version");
    await mkdir(join(app.getAppPath(), "artifacts"), { recursive: true });
    await writeFile(join(app.getAppPath(), "artifacts/smoke.png"), (await window.webContents.capturePage()).toPNG());
    await writeFile(join(app.getAppPath(), "artifacts/smoke.json"), JSON.stringify(result, null, 2));
    console.log("SMOKE PASS", JSON.stringify(result));
    app.quit();
  }
}
app.whenReady().then(async () => {
  state = { version: app.getVersion(), serverUrl: "", status: "unconfigured", message: "Chưa cấu hình server cập nhật." };
  try {
    state.serverUrl = readServerConfig(app.isPackaged ? join(process.resourcesPath, "update-server.json") : join(app.getAppPath(), "update-server.json"));
    if (state.serverUrl) {
      state.status = app.isPackaged ? "idle" : "development";
      state.message = app.isPackaged ? "Sẵn sàng kiểm tra cập nhật." : "Chạy bản cài đặt để thử cập nhật tự động.";
      autoUpdater.setFeedURL({ provider: "generic", url: state.serverUrl });
    }
  } catch (error) {
    state.status = "error";
    state.message = `Cấu hình server không hợp lệ: ${String(error)}`;
  }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.on("update-available", (info) => publish({ status: "available", nextVersion: info.version, message: `Có phiên bản mới ${info.version}.` }));
  autoUpdater.on("update-not-available", () => publish({ status: "idle", nextVersion: void 0, message: "Bạn đang dùng phiên bản mới nhất." }));
  autoUpdater.on("download-progress", (info) => publish({ status: "downloading", progress: info.percent, message: "Đang tải bản cập nhật…" }));
  autoUpdater.on("update-downloaded", () => publish({ status: "downloaded", progress: 100, message: "Đã tải xong. Sẵn sàng cài đặt." }));
  autoUpdater.on("error", (error) => publish({ status: "error", message: `Cập nhật thất bại: ${error.message}` }));
  ipcMain.handle("app:state", () => state);
  ipcMain.handle("update:check", () => check());
  ipcMain.handle("update:download", async () => {
    if (state.status !== "available" || downloading) return;
    downloading = true;
    publish({ status: "downloading", progress: 0, message: "Đang tải bản cập nhật…" });
    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      publish({ status: "error", message: `Tải cập nhật thất bại: ${String(error)}` });
    } finally {
      downloading = false;
    }
  });
  ipcMain.handle("update:install", () => {
    if (state.status === "downloaded") autoUpdater.quitAndInstall(false, true);
  });
  await createWindow();
  if (!smoke) {
    void check();
    setInterval(() => void check(), 15 * 60 * 1e3).unref();
  }
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
