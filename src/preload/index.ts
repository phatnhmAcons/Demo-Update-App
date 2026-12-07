import { contextBridge, ipcRenderer } from 'electron'
import type { AppState, DesktopAPI } from '../shared'

const api: DesktopAPI = {
  getState: () => ipcRenderer.invoke('app:state'),
  check: () => ipcRenderer.invoke('update:check'),
  download: () => ipcRenderer.invoke('update:download'),
  install: () => ipcRenderer.invoke('update:install'),
  subscribe: callback => {
    const listener = (_event: Electron.IpcRendererEvent, state: AppState) => callback(state)
    ipcRenderer.on('update:state', listener)
    return () => ipcRenderer.removeListener('update:state', listener)
  },
}
contextBridge.exposeInMainWorld('desktop', api)
