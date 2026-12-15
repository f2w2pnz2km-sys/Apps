import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import App from './App.tsx'
import { registerSW } from 'virtual:pwa-register'

// Updates sofort übernehmen: neue Version → Seite lädt neu (sonst bleibt auf dem iPhone die alte App offen)
const aktualisieren = registerSW({ immediate: true, onNeedRefresh: () => aktualisieren(true) })
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
})
// Datei einer alten Version fehlt (nach einem Update) → einmal neu laden
window.addEventListener('vite:preloadError', (e) => {
  if (sessionStorage.getItem('snapkcal-neu-geladen')) return
  e.preventDefault()
  sessionStorage.setItem('snapkcal-neu-geladen', '1')
  location.reload()
})

// Daten nicht von iOS/Browser wegräumen lassen (wirkt v. a. als Home-Bildschirm-App)
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
