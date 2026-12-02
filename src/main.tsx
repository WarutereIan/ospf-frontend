import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installChunkErrorRecovery } from './lib/chunk-reload'
import { getLocalUser } from './lib/api-client'
import { homePathForRole } from './lib/navigation'
import type { UserRole } from './contexts/AuthContext'
import { loadSignedInShell } from './components/layout/lazy-shell'
import { prefetchHomePage } from './routes/prefetch'

// A deploy replaced the chunks this tab expects: reload once to get the new ones.
installChunkErrorRecovery()

// Someone is signed in on this device and opens an app page: fetch the
// signed-in shell and the home screen now, in parallel with the session check.
const cachedRole = getLocalUser()?.role
if (typeof cachedRole === 'string' && location.pathname.startsWith('/dashboard')) {
  void loadSignedInShell().catch(() => undefined)
  prefetchHomePage(location.pathname, homePathForRole(cachedRole as UserRole))
}

// Offline support: the service worker caches the app shell and hashed assets
// (public/service-worker.js). Production only, so dev never serves stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
      /* offline support is an enhancement */
    })
    // Files this page loaded before the worker took control (e.g. the current
    // page's lazy chunk) would otherwise be missing offline: hand the worker the list.
    navigator.serviceWorker.ready
      .then((registration) => {
        const urls = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => new URL(name).origin === location.origin && new URL(name).pathname.startsWith('/assets/'))
        registration.active?.postMessage({ type: 'CACHE_ASSETS', urls })
      })
      .catch(() => undefined)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
