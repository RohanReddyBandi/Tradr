// Makes the videos for TikTok, Reels and Shorts, without opening anything:
//   npm run videos               everything in src/studio/lineup.ts
//   npm run videos -- 3 7 12     just those numbers
//   npm run videos -- guess:NVDA:2016-11-10 pattern:hammer pick:doubleTop
// Each one gets an .mp4, a .png cover, and a .txt with the caption to paste.
// They land in the social/ folder.

import { createServer } from 'vite'
import { openChrome } from './lib/chrome.mjs'
import { FOLDER, saveVideos } from './lib/save-videos.mjs'

const wanted = process.argv.slice(2)
const server = await createServer({ plugins: [saveVideos()], logLevel: 'error', server: { port: 0 } })
await server.listen()
const chrome = await openChrome()
let failed = 0
try {
  const page = await chrome.openPage(`${server.resolvedUrls.local[0]}studio.html?script`)
  await page.run('new Promise((done) => { const check = () => (window.studio ? done(true) : setTimeout(check, 50)); check() })', 30_000)
  const jobs = await page.run(`window.studio.plan(${JSON.stringify(wanted)})`)
  if (!jobs.length) throw new Error('Nothing matches that. Numbers and names are in src/studio/lineup.ts.')
  // One at a time: the computer's video encoder is the slow part, and it
  // doesn't go any faster with company.
  for (const job of jobs) {
    try {
      const { name, seconds, megabytes } = await page.run(`window.studio.make(${JSON.stringify(job)})`, 180_000)
      console.log(`${name.padEnd(44)} ${seconds.toFixed(0)}s  ${megabytes.toFixed(1)} MB`)
    } catch (error) {
      failed++
      console.error(`${job.id}: ${error.message.split('\n')[0]}`)
    }
  }
  for (const error of page.errors) console.error('In the page:', error)
} finally {
  await chrome.close()
  await server.close()
}
console.log(`\nIn ${FOLDER}`)
process.exit(failed ? 1 : 0)
