export type UpdateStatus = 'unconfigured' | 'development' | 'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'error'

export interface AppState {
  version: string
  serverUrl: string
  status: UpdateStatus
  message: string
  nextVersion?: string
  progress?: number
}

export interface DesktopAPI {
  getState(): Promise<AppState>
  check(): Promise<void>
  download(): Promise<void>
  install(): Promise<void>
  subscribe(callback: (state: AppState) => void): () => void
}
