import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Connect, type Plugin } from 'vite'

// The security headers and the addresses of shared links live in vercel.json.
// `npm run preview` follows the same ones, so the built app can be checked
// against them locally. (The dev server skips the headers: hot reloading needs
// inline scripts.)
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[]
  rewrites: { source: string; destination: string }[]
}
// Minus the HTTPS-only parts, since the preview runs on plain http://localhost.
const securityHeaders = Object.fromEntries(
  vercel.headers[0].headers
    .filter((h) => h.key !== 'Strict-Transport-Security')
    .map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]),
)

// "/c/:code" opens c.html, and so on.
const rewrites = vercel.rewrites.map(({ source, destination }) => ({ match: new RegExp(`^${source.replace(/:\w+/g, '[^/?]+')}/?(\\?.*)?$`), destination }))
const followRewrites: Connect.NextHandleFunction = (request, _response, next) => {
  const found = rewrites.find((r) => r.match.test(request.url ?? ''))
  if (found) request.url = found.destination
  next()
}
const sharedLinks: Plugin = {
  name: 'shared-links',
  configureServer: (server) => void server.middlewares.use(followRewrites),
  configurePreviewServer: (server) => void server.middlewares.use(followRewrites),
}

// The phone app (npm run app) is this same site, packed inside it. It has no
// use for link previews, web icons or the pages shared links open, and it takes
// its security rules from a tag, since there's no server to send them.
const phoneApp: Plugin = {
  name: 'phone-app',
  transformIndexHtml(html) {
    const rules = securityHeaders['Content-Security-Policy'].replace("; frame-ancestors 'none'", '') // not allowed in a tag
    return html
      .split('\n')
      .filter((line) => !/property="og:|name="twitter:|rel="(canonical|icon|apple-touch-icon|manifest)"/.test(line))
      .join('\n')
      .replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${rules}" />`)
  },
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const app = mode === 'app'
  return {
    plugins: [react(), tailwindcss(), app ? phoneApp : sharedLinks],
    define: { __IN_APP__: JSON.stringify(app) },
    preview: { headers: securityHeaders },
    publicDir: app ? false : 'public',
    build: app ? { outDir: 'dist-app', target: 'safari17' } : { rolldownOptions: { input: ['index.html', 'c.html', 'p.html'] } },
  }
})
