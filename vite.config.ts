import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import fs from "fs"
import tailwindcss from "@tailwindcss/vite"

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
  // Everything else (small shared libs such as clsx, react-is, radix/base-ui) goes
  // into one shared vendor chunk so the heavy chunks above never absorb them.
  return 'vendor'
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), requireApiBaseUrl(mode, env)],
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
