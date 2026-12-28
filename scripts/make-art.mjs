// Draws the app's icons and link pictures (see src/studio/art.ts):  npm run art
// or the App Store's pictures (src/studio/store.ts):                 npm run art -- store

import { access, mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { openChrome } from './lib/chrome.mjs'
import { opaquePng } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const set = process.argv[2] ?? 'app'
const server = await createServer({ logLevel: 'error', server: { port: 0 } })
await server.listen()
const chrome = await openChrome()
try {
  const page = await chrome.openPage(`${server.resolvedUrls.local[0]}studio.html?script`)
  await page.run('new Promise((done) => { const check = () => (window.studio ? done(true) : setTimeout(check, 50)); check() })', 30_000)
  const count = await page.run(`window.studio.art[${JSON.stringify(set)}]?.length ?? 0`)
  if (!count) throw new Error(`There's no set of pictures called "${set}".`)
  if (set !== 'app') for (const size of ['6.9-inch', '6.3-inch']) await mkdir(`${root}store/${size}`, { recursive: true })
  for (let k = 0; k < count; k++) {
    const { file, width, height, pixels } = await page.run(`window.studio.makeArt(window.studio.art[${JSON.stringify(set)}][${k}])`)
    const folder = await access(dirname(root + file)).then(() => true, () => false)
    if (folder) await writeFile(root + file, opaquePng(Buffer.from(pixels, 'base64'), width, height))
    console.log(folder ? file : `${file} (skipped: no such folder yet)`)
  }
  for (const error of page.errors) console.error('In the page:', error)
} finally {
  await chrome.close()
  await server.close()
}
process.exit(0)
