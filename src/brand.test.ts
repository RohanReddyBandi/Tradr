import { describe, expect, it } from 'vitest'
import capacitor from '../capacitor.config'
import vercel from '../vercel.json'
import info from '../ios/App/App/Info.plist?raw'
import entitlements from '../ios/App/App/App.entitlements?raw'
import association from '../public/.well-known/apple-app-site-association?raw'
import manifest from '../public/manifest.webmanifest?raw'
import { BRAND } from './brand'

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

  it('give the front page the title the app goes back to', () => {
    expect(pages['../index.html']).toContain(`<title>${BRAND.title}</title>`)
  })

  it('are in the web app manifest', () => {
    expect(JSON.parse(manifest)).toMatchObject({ name: BRAND.name, short_name: BRAND.name, description: BRAND.tagline })
  })

  it('only allow links that have a page to open', () => {
    for (const r of vercel.rewrites) expect(Object.keys(pages), r.source).toContain(`..${r.destination}`)
  })

  it('are the same in the phone app, which opens the site’s shared links', () => {
    expect(capacitor.appName).toBe(BRAND.name)
    expect(info).toContain(`<string>${BRAND.name}</string>`)
    expect(entitlements).toContain(`<string>applinks:${new URL(BRAND.site).host}</string>`)
    const { applinks } = JSON.parse(association)
    expect(applinks.details[0].appIDs).toEqual([expect.stringMatching(new RegExp(`^\\w{10}\\.${capacitor.appId}$`))])
    // Every link people share opens in the app too.
    const shared = vercel.rewrites.filter((r) => r.source.includes(':'))
    expect(applinks.details[0].components.map((c: Record<string, string>) => c['/'])).toEqual(shared.map((r) => r.source.replace(/:\w+/, '*')))
  })
})
