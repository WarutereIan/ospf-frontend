import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import fs from "fs"
import tailwindcss from "@tailwindcss/vite"
import enCommon from "./src/i18n/locales/en/common"
import swCommon from "./src/i18n/locales/sw/common"

/**
 * Emit /offline.html (served by the service worker when there is no network and
 * the cached app shell cannot start). Its words come from the locale files, so
 * Kiswahili is never hard-coded. English first (the default language); the
 * external /offline.js (the CSP forbids inline JS) shows only the language the
 * person chose and reloads the page by itself when the network is back.
 * "Try again" is an empty href: it reloads the page the person asked for.
 */
function offlinePage(): Plugin {
  const esc = (v: unknown) =>
    String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string)
  const block = (lang: "en" | "sw", c: typeof enCommon | typeof swCommon) => {
    const code = enCommon.brand.ussdCode
    const hint = (c.help?.ussdHint ?? enCommon.help.ussdHint).replace("{code}", code)
    return `<section lang="${lang}"><h2>${esc(c.errors?.offlineTitle ?? enCommon.errors.offlineTitle)}</h2>
<p>${esc(c.errors?.offlineBody ?? enCommon.errors.offlineBody)}</p>
<p><a class="btn" href="">${esc(c.actions?.tryAgain ?? enCommon.actions.tryAgain)}</a></p>
<p class="hint">${esc(hint)} <a href="tel:${code.replace("#", "%23")}">${esc(code)}</a></p></section>`
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(enCommon.brand.name)}</title><style>
body{margin:0;font:16px/1.5 system-ui,sans-serif;background:#FAF9F6;color:#0F172A}
main{max-width:32rem;margin:0 auto;padding:24px 16px}h1{font-size:20px;margin:0 0 16px}
h2{font-size:20px;margin:24px 0 8px}p{margin:0 0 12px}.hint{color:#4B5563;font-size:14px}
.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 20px;border-radius:10px;background:#A84300;color:#fff;font-weight:600;text-decoration:none}
a{color:#A84300}section+section{border-top:1px solid #D1D5DB}
</style><script src="/offline.js" defer></script></head><body><main><h1>${esc(enCommon.brand.name)}</h1>${block("en", enCommon)}${block("sw", swCommon)}</main></body></html>`
  return {
    name: "ofsp:offline-page",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "offline.html", source: html })
    },
  }
}

/**
 * Fail production builds when VITE_API_BASE_URL is missing or not https,
 * so a deploy can never silently point at http://localhost:3000.
 */
function requireApiBaseUrl(mode: string, env: Record<string, string>): Plugin {
  return {
    name: 'ofsp:require-api-base-url',
    apply: 'build',
    configResolved() {
      if (mode !== 'production') return
      const url = (env.VITE_API_BASE_URL || '').trim()
      if (!url) {
        throw new Error(
          '[ofsp] VITE_API_BASE_URL must be set for production builds (e.g. https://ofsp.jirani.store).',
        )
      }
      if (!/^https:\/\//.test(url)) {
        throw new Error(`[ofsp] VITE_API_BASE_URL must be an https:// URL in production (got "${url}").`)
      }
      // The CSP in vercel.json must allow the API origin, or every API call is blocked.
      const origin = new URL(url).origin
      const vercel = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'vercel.json'), 'utf8'))
      const csp: string =
        vercel.headers?.flatMap((h: { headers: { key: string; value: string }[] }) => h.headers)
          .find((h: { key: string }) => h.key === 'Content-Security-Policy')?.value ?? ''
      const connectSrc = csp.split(';').map((d) => d.trim()).find((d) => d.startsWith('connect-src')) ?? ''
      if (!connectSrc.split(/\s+/).includes(origin)) {
        throw new Error(`[ofsp] vercel.json CSP connect-src does not allow the API origin ${origin}. Add it.`)
      }
    },
  }
}

/** Split heavy vendor libraries into their own long-lived chunks. */
function manualChunks(id: string): string | undefined {
  // Rollup/Vite runtime helpers shared by every chunk: keep them with React so the
  // entry never has to import a heavy vendor chunk just to get a helper.
  if (id.includes('commonjsHelpers') || id.includes('vite/preload-helper') || id.includes('vite/modulepreload-polyfill')) {
    return 'vendor-react'
  }
  if (!id.includes('node_modules')) return undefined
  const pkg = id.split('node_modules/').pop() ?? ''
  if (/^(antd|@ant-design|rc-[^/]+|@rc-component)\//.test(pkg)) return 'vendor-antd'
  if (/^(recharts|d3-[^/]+|victory-vendor|internmap|redux|redux-thunk|@reduxjs\/toolkit|react-redux|immer|es-toolkit|decimal\.js-light|eventemitter3)\//.test(pkg)) return 'vendor-charts'
  if (/^(leaflet|react-leaflet|@react-leaflet)\//.test(pkg)) return 'vendor-leaflet'
  if (/^(jspdf|html2canvas|canvg|dompurify|fflate|react-to-pdf|core-js|pako|fast-png|iobuffer|svg-pathdata|rgbcolor|stackblur-canvas|raf|performance-now|text-segmentation|css-line-break|base64-arraybuffer|utrie)\//.test(pkg)) return 'vendor-pdf'
  if (/^(react|react-dom|scheduler|react-router|react-router-dom|cookie|set-cookie-parser)\//.test(pkg)) return 'vendor-react'
  // Tiny helpers shared by the shell AND heavy libraries (recharts uses clsx,
  // reselect, use-sync-external-store): pin them next to React so a heavy chunk
  // never absorbs them and gets preloaded by the entry.
  if (/^(clsx|reselect|use-sync-external-store|react-is|tailwind-merge|class-variance-authority)\//.test(pkg)) return 'vendor-react'
  // Everything else (base-ui, icons, framer-motion, radix, …) is left to Rollup:
  // a module lands in the entry only if the shell uses it, otherwise in the
  // chunks of the pages that use it (or a shared chunk Rollup creates).
  return undefined
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), requireApiBaseUrl(mode, env), offlinePage()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: { manualChunks },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
          secure: false,
        },
      },
    },
  }
})
