// A page for every pattern and lesson in Learn. They all open the same app at
// the right spot, but each has its own title and words, because a link in a
// message or a search result is read before any of the app runs. Without
// JavaScript they're still a short page about the pattern.

import type { Plugin } from 'vite'
import { BRAND } from '../../src/brand'
import { entryBySlug } from '../../src/lib/library'
import { descriptionOf, pathOf, places, titleOf, type Place } from '../../src/lib/place'
import { SPOT } from '../../src/lib/spotting'
import { aOrAn, capital } from '../../src/lib/words'

export const learnPages: Place[] = places().filter((p) => p.tab === 'learn' && !p.practicing)

const entryOf = ({ at }: Place) => (at ? entryBySlug(at) : undefined)
// Drawn by `npm run art -- patterns`.
const pictureOf = (place: Place) => (entryOf(place) ? `${BRAND.site}/patterns/${place.at}.png` : null)

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// The front page's HTML, turned into another page's.
export function pageFrom(front: string, place: Place): string {
  const title = escape(titleOf(place))
  const about = escape(descriptionOf(place))
  const entry = entryOf(place)
  const swaps: [RegExp, string][] = [
    [/<title>.*?<\/title>/, `<title>${title}</title>`],
    [/(<meta name="description" content=)".*?"/, `$1"${about}"`],
    [/(<link rel="canonical" href=)".*?"/, `$1"${BRAND.site}${pathOf(place)}"`],
    [/(<meta property="og:title" content=)".*?"/, `$1"${title}"`],
    [/(<meta property="og:description" content=)".*?"/, `$1"${about}"`],
    [/<noscript>[^]*?<\/noscript>/, `<noscript>${words(place)}</noscript>`],
  ]
  if (entry) {
    swaps.push([/(<meta property="og:image" content=)".*?"/, `$1"${pictureOf(place)}"`])
    swaps.push([/(<meta property="og:image:alt" content=)".*?"/, `$1"${escape(capital(aOrAn(entry.name)))}, labeled on a chart"`])
  }
  return swaps.reduce((html, [from, to]) => {
    if (!from.test(html)) throw new Error(`index.html has nothing matching ${from} any more.`)
    return html.replace(from, to)
  }, front)
}

function words(place: Place): string {
  const entry = entryOf(place)
  const needs = `<p>${BRAND.name} needs JavaScript. Turn it on in your browser’s settings to play.</p>`
  if (!entry) return `<h1>${escape(titleOf(place))}</h1><p>${escape(descriptionOf(place))}</p>${needs}`
  const steps = (SPOT[entry.key] ?? []).map((step) => `<li>${escape(step)}</li>`).join('')
  return `<h1>${escape(entry.name)}</h1><p>${escape(entry.meaning)}</p><h2>How to spot it</h2><ul>${steps}</ul><h2>The trap</h2><p>${escape(entry.trap)}</p>${needs}`
}

// What search engines are told is here.
export function sitemap(): string {
  const line = (path: string, picture?: string | null) => `  <url><loc>${BRAND.site}${path}</loc>${picture ? `<image:image><image:loc>${picture}</image:loc></image:image>` : ''}</url>`
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[line('/'), ...learnPages.map((place) => line(pathOf(place), pictureOf(place))), ...['/support', '/privacy', '/terms'].map((path) => line(path))].join('\n')}
</urlset>
`
}
const robots = `User-agent: *\nAllow: /\nSitemap: ${BRAND.site}/sitemap.xml\n`

export const learnPagesPlugin: Plugin = {
  name: 'learn-pages',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const front = bundle['index.html']
    if (front?.type !== 'asset') throw new Error('The front page has to be built before the Learn pages.')
    // Learn is needed right away here, so it's asked for along with everything else.
    const learn = Object.values(bundle).find((file) => file.type === 'chunk' && file.name === 'LearnPage')
    if (learn?.type !== 'chunk') throw new Error('There is no Learn file to load early.')
    const here = String(front.source)
    const early = [learn.fileName, ...learn.imports].filter((file) => !here.includes(file)).map((file) => `    <link rel="modulepreload" crossorigin href="/${file}" />\n`)
    const html = here.replace('  </head>', () => `${early.join('')}  </head>`)
    for (const place of learnPages) this.emitFile({ type: 'asset', fileName: `${pathOf(place).slice(1)}/index.html`, source: pageFrom(html, place) })
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() })
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
  },
}
