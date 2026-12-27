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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), sharedLinks],
  preview: { headers: securityHeaders },
  build: { rolldownOptions: { input: ['index.html', 'c.html', 'p.html'] } },
})
