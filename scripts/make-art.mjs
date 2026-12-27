// Draws the app's icons and link pictures (see src/studio/art.ts):  npm run art

import { access, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { openChrome } from './lib/chrome.mjs'
import { opaquePng } from './lib/png.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await createServer({ logLevel: 'error', server: { port: 0 } })
await server.listen()
const chrome = await openChrome()
try {
  const page = await chrome.openPage(`${server.resolvedUrls.local[0]}studio.html?script`)
  await page.run('new Promise((done) => { const check = () => (window.studio ? done(true) : setTimeout(check, 50)); check() })', 30_000)
  const count = await page.run('window.studio.art.length')
  for (let k = 0; k < count; k++) {
    const { file, width, height, pixels } = await page.run(`window.studio.makeArt(${k})`)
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
