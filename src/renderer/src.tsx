import { render } from 'solid-js/web'
import { createSignal, onCleanup, onMount, Show } from 'solid-js'
import type { AppState, DesktopAPI } from '../shared'
import './style.css'

declare global { interface Window { desktop: DesktopAPI } }

function App() {
  const [state, setState] = createSignal<AppState>()
  onMount(() => {
    const unsubscribe = window.desktop.subscribe(setState)
    onCleanup(unsubscribe)
    void window.desktop.getState().then(setState)
  })
  return <main>
    <header><span class="mark">↥</span><span>UPDATE APP DEMO</span></header>
    <section class="version">
      <p>PHIÊN BẢN HIỆN TẠI</p>
      <h1><span class="prefix">v</span><span data-version>{state()?.version}</span></h1>
      <span class="badge">DESKTOP · WINDOWS</span>
    </section>
    <section class="updates" aria-live="polite">
      <div class="status"><span class="dot" classList={{ error: state()?.status === 'error' }} /><p>{state()?.message ?? 'Đang khởi động…'}</p></div>
      <Show when={state()?.serverUrl}><code>{state()?.serverUrl}</code></Show>
      <Show when={state()?.status === 'downloading'}><progress max="100" value={state()?.progress ?? 0} /><small>{Math.round(state()?.progress ?? 0)}%</small></Show>
      <Show when={state()?.status === 'available'}><button onClick={() => void window.desktop.download()}>Update lên {state()?.nextVersion}</button></Show>
      <Show when={state()?.status === 'downloaded'}><button onClick={() => void window.desktop.install()}>Cài đặt và khởi động lại</button></Show>
      <Show when={state()?.serverUrl && ['idle', 'error', 'checking'].includes(state()?.status ?? '')}>
        <button class="secondary" disabled={state()?.status === 'checking'} onClick={() => void window.desktop.check()}>Kiểm tra cập nhật</button>
      </Show>
    </section>
    <footer>Tự kiểm tra khi mở app và mỗi 15 phút</footer>
  </main>
}
render(() => <App />, document.getElementById('root')!)
