import { describe, expect, it } from 'vitest'
import capacitor from '../capacitor.config'
import vercel from '../vercel.json'
import info from '../ios/App/App/Info.plist?raw'
import entitlements from '../ios/App/App/App.entitlements?raw'
import association from '../public/.well-known/apple-app-site-association?raw'
import manifest from '../public/manifest.webmanifest?raw'
import { learnPages, pageFrom, sitemap } from '../scripts/lib/learn-pages'
import { BRAND } from './brand'
import { LIBRARY, slugOf } from './lib/library'
import { isSharedLink, pathOf, placeOf } from './lib/place'

const pages = import.meta.glob<string>('../*.html', { query: '?raw', import: 'default', eager: true })

// A few files can't import the name and address, so check they still match.
describe('the name and address', () => {
  it('are the same on every web page', () => {
    for (const file of ['index', 'c', 'p', 'privacy', 'terms', 'support']) {
      const html = pages[`../${file}.html`]
      expect(html, file).toContain(`og:site_name" content="${BRAND.name}"`)
      const addresses = [...html.split('<body>')[0].matchAll(/https:\/\/[^/"]+/g)].map((m) => m[0])
      expect(new Set(addresses), file).toEqual(new Set([BRAND.site]))
      const title = html.match(/<title>(.*)<\/title>/)![1]
      expect(html, file).toContain(`og:title" content="${title}"`)
    }
  })

  it('are right on the pages made for each pattern', () => {
    const front = pages['../index.html']
    for (const place of learnPages) {
      const html = pageFrom(front, place)
      const address = `${BRAND.site}${pathOf(place)}`
      expect(html).toContain(`<link rel="canonical" href="${address}" />`)
      expect(html).not.toContain(`<title>${BRAND.title}`)
      expect(html.split('<noscript>')[1].split('</noscript>')[0].length).toBeGreaterThan(150)
      expect(sitemap()).toContain(`<loc>${address}</loc>`)
    }
    expect(pageFrom(front, { tab: 'learn', at: 'bull-flag' })).toContain('<meta property="og:title" content="Bull flag pattern: how to spot it · Tradr" />')
  })

  it('are on dark pages, which the browser is told so its scrollbars match', () => {
    for (const [file, html] of Object.entries(pages)) expect(html, file).toContain('<meta name="color-scheme" content="dark" />')
  })

  it('show each pattern’s own picture when its page is shared', () => {
    const drawn = Object.keys(import.meta.glob('../public/patterns/*.png'))
    expect(drawn.length).toBe(LIBRARY.length)
    for (const { name } of LIBRARY) {
      const picture = `/patterns/${slugOf(name)}.png`
      expect(drawn, 'npm run art -- patterns draws it').toContain(`../public${picture}`)
      expect(pageFrom(pages['../index.html'], placeOf(name))).toContain(`<meta property="og:image" content="${BRAND.site}${picture}" />`)
      expect(sitemap()).toContain(`<image:loc>${BRAND.site}${picture}</image:loc>`)
    }
    expect(pageFrom(pages['../index.html'], placeOf('Ascending triangle'))).toContain('<meta property="og:image:alt" content="An ascending triangle, labeled on a chart" />')
    expect(pageFrom(pages['../index.html'], { tab: 'learn' })).toContain(`content="${BRAND.site}/og.png"`)
  })

  it('let other sites show the pictures made for links, and nothing else', () => {
    const allowed = (path: string) =>
      vercel.headers
        .filter((rule) => new RegExp(`^${rule.source}$`).test(path))
        .flatMap((rule) => rule.headers.filter((h) => h.key === 'Cross-Origin-Resource-Policy').map((h) => h.value))
        .at(-1) // the last rule that fits is the one that counts
    const shown = [...Object.values(pages), pageFrom(pages['../index.html'], placeOf('Bull flag'))].flatMap((html) => html.match(/og:image" content="([^"]+)"/)?.[1] ?? [])
    expect(shown.length).toBeGreaterThan(5)
    for (const picture of shown) expect(allowed(new URL(picture).pathname), picture).toBe('cross-origin')
    for (const path of ['/', '/learn/bull-flag', '/assets/main-abc.js', '/icon-512.png']) expect(allowed(path), path).toBe('same-origin')
  })

  it('give the front page the title the app goes back to', () => {
    expect(pages['../index.html']).toContain(`<title>${BRAND.title}</title>`)
  })

  it('are in the web app manifest', () => {
    expect(JSON.parse(manifest)).toMatchObject({ name: BRAND.name, short_name: BRAND.name, description: BRAND.tagline })
  })

  it('only allow links that have a page to open', () => {
    const built = learnPages.map((place) => `..${pathOf(place)}/index.html`) // see scripts/lib/learn-pages.ts
    for (const r of vercel.rewrites) expect([...Object.keys(pages), ...built], r.source).toContain(`..${r.destination.replace(':pattern', 'bull-flag')}`)
  })

  it('are the same in the phone app, which opens the site’s shared links', () => {
    expect(capacitor.appName).toBe(BRAND.name)
    expect(info).toContain(`<string>${BRAND.name}</string>`)
    expect(entitlements).toContain(`<string>applinks:${new URL(BRAND.site).host}</string>`)
    const { applinks } = JSON.parse(association)
    expect(applinks.details[0].appIDs).toEqual([expect.stringMatching(new RegExp(`^\\w{10}\\.${capacitor.appId}$`))])
    // Every link people share opens in the app too.
    const shared = vercel.rewrites.filter((r) => isSharedLink(r.source)).map((r) => r.source.replace(/:\w+/, '*'))
    expect(applinks.details[0].components.map((c: Record<string, string>) => c['/'])).toEqual([...shared, '/learn/*'])
  })
})
