import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installChunkErrorRecovery } from './lib/chunk-reload'

// A deploy replaced the chunks this tab expects: reload once to get the new ones.
installChunkErrorRecovery()

// Offline support: the service worker caches the app shell and hashed assets
// (public/service-worker.js). Production only, so dev never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
      /* offline support is an enhancement */
    })
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
