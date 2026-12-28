import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, runnerImport, type Connect, type Plugin } from 'vite'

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

// The Supabase project behind accounts, if there is one (`npm run accounts` sets it).
// `--mode accounts` uses the pretend one from `npm run accounts-local` instead.
const project = JSON.parse(readFileSync(new URL('./src/accounts/project.json', import.meta.url), 'utf8')) as { url: string; key: string }
const LOCAL_PROJECT = { url: 'http://localhost:5190', key: 'sb_publishable_local' }

// The AdMob ad unit behind the phone app's ads, if there is one (`npm run ads` sets it).
const { unit } = JSON.parse(readFileSync(new URL('./src/ads/project.json', import.meta.url), 'utf8')) as { unit: string }

// "/c/:code" opens c.html, and so on.
const rewrites = vercel.rewrites.map(({ source, destination }) => ({ match: new RegExp(`^${source.replace(/:(\w+)/g, '(?<$1>[^/?]+)')}/?(\\?.*)?$`), destination }))
const followRewrites: Connect.NextHandleFunction = (request, _response, next) => {
  for (const { match, destination } of rewrites) {
    const found = request.url?.match(match)
    if (!found) continue
    request.url = destination.replace(/:(\w+)/g, (_, name: string) => found.groups?.[name] ?? '')
    break
  }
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

// What shows until the app has loaded: the logo, like the phone app's launch
// screen. React replaces it.
const splash: Plugin = {
  name: 'splash',
  transformIndexHtml: (html) =>
    html.replace(
      '<div id="root"></div>',
      `<div id="root">
      <div class="grid h-dvh place-items-center">
        <svg width="72" height="72" viewBox="0 0 22 22" role="img" aria-label="Loading Tradr">
          <path d="M6 3v16" stroke="#3ddc97" stroke-width="1.5" stroke-linecap="round" />
          <rect x="3.5" y="7" width="5" height="8" rx="1.2" fill="#3ddc97" />
          <path d="M16 3v16" stroke="#ef5b52" stroke-width="1.5" stroke-linecap="round" />
          <rect x="13.5" y="8" width="5" height="8" rx="1.2" fill="#ef5b52" />
        </svg>
      </div>
    </div>`,
    ),
}

// A page for each pattern and lesson, with its own title and picture. It's made
// from the app's own list of them, so the app's code is only loaded for this.
const learnPages: Plugin = {
  name: 'learn-pages',
  apply: 'build',
  enforce: 'post', // once the front page is ready
  async generateBundle(_, bundle) {
    const { module } = await runnerImport<typeof import('./scripts/lib/learn-pages')>('./scripts/lib/learn-pages.ts')
    for (const [fileName, source] of Object.entries(module.filesFor(bundle))) this.emitFile({ type: 'asset', fileName, source })
  },
}

// The privacy, terms and help pages only describe what's switched on. Anything
// between <!-- accounts --> and <!-- /accounts --> is left out while there are
// no accounts, <!-- no accounts --> is the other way round, and the same for ads.
const describeOnly = (on: Record<string, boolean>): Plugin => ({
  name: 'describe-only',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      Object.entries(on).reduce(
        (text, [what, yes]) =>
          [what, `no ${what}`].reduce((t, tag, k) => t.replace(new RegExp(`<!-- ${tag} -->(.*?)<!-- /${tag} -->`, 'gs'), yes === (k === 0) ? '$1' : ''), text),
        html,
      ),
  },
})
const PAGES = ['index.html', 'c.html', 'p.html', 'privacy.html', 'terms.html', 'support.html', '404.html']

// The big libraries change far less often than the game does, so they get a file
// of their own: after an update, people only download what changed.
const isLibrary = (file: string) => /node_modules\/(react|react-dom|scheduler|motion|motion-dom|motion-utils|framer-motion|lightweight-charts|fancy-canvas)\//.test(file) && !/react-dom.*server/.test(file)

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const app = mode === 'app'
  const accounts = mode === 'accounts' ? LOCAL_PROJECT : project.url ? project : null
  return {
    plugins: [react(), tailwindcss(), describeOnly({ accounts: !!accounts, ads: !!unit }), splash, ...(app ? [phoneApp] : [sharedLinks, learnPages])],
    define: { __IN_APP__: JSON.stringify(app), __ACCOUNTS__: JSON.stringify(accounts), __ADS__: JSON.stringify(app && unit ? { unit } : null) },
    preview: { headers: securityHeaders },
    publicDir: app ? false : 'public',
    build: app ? { outDir: 'dist-app', target: 'safari17' } : { rolldownOptions: { input: PAGES, output: { codeSplitting: { groups: [{ name: 'libraries', test: isLibrary }] } } } },
  }
})
