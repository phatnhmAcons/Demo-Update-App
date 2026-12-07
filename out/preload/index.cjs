"use strict";
const electron = require("electron");
const api = {
  getState: () => electron.ipcRenderer.invoke("app:state"),
  check: () => electron.ipcRenderer.invoke("update:check"),
  download: () => electron.ipcRenderer.invoke("update:download"),
  install: () => electron.ipcRenderer.invoke("update:install"),
  subscribe: (callback) => {
    const listener = (_event, state) => callback(state);
    electron.ipcRenderer.on("update:state", listener);
    return () => electron.ipcRenderer.removeListener("update:state", listener);
  }
};
electron.contextBridge.exposeInMainWorld("desktop", api);
