import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { appAdsFile, PRACTICE, problemWith, withAds } from './lib/ads-project.mjs'

// npm run ads           puts Google's ads in the phone app, with your AdMob IDs
// npm run ads -- try    puts Google's practice ads in it, to see how it looks
// npm run ads -- off    takes them back out
//
// Neither ID is a secret: anyone can read them in the app.

const PROJECT = new URL('../src/ads/project.json', import.meta.url)
const INFO = new URL('../ios/App/App/Info.plist', import.meta.url)
const APP_ADS = new URL('../public/app-ads.txt', import.meta.url)

const stop = (message) => {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function save({ app, unit }) {
  writeFileSync(PROJECT, `${JSON.stringify({ app, unit }, null, 2)}\n`)
  writeFileSync(INFO, withAds(readFileSync(INFO, 'utf8'), app))
  if (app && app !== PRACTICE.app) writeFileSync(APP_ADS, appAdsFile(app))
  else rmSync(APP_ADS, { force: true })
}

const given = process.argv.slice(2)
if (given[0] === 'off') {
  save({ app: '', unit: '' })
  console.log('Ads are off. Run npm run app before you build the phone app again.')
  process.exit(0)
}
if (given[0] === 'try') {
  save(PRACTICE)
  console.log('Google’s practice ads are in. Run npm run app, then build. Take them out again with npm run ads -- off (they never earn anything).')
  process.exit(0)
}

let [app, unit] = given
if (!app || !unit) {
  const ask = createInterface({ input: process.stdin, output: process.stdout })
  console.log('\nBoth of these are in AdMob, under Apps > Tradr.\n')
  app ??= await ask.question('App ID (ca-app-pub-…~…), from App settings: ')
  unit ??= await ask.question('Ad unit ID (ca-app-pub-…/…), from Ad units: ')
  ask.close()
}
const project = { app: app.trim(), unit: unit.trim() }
const problem = problemWith(project)
if (problem) stop(problem)

save(project)
console.log(`
Ads are on. Next:
  1. Commit and push, so the privacy page mentions them and Google can find
     app-ads.txt on the site.
  2. Run npm run app, then make a new build in Xcode.
A build you run from Xcode always shows Google's practice ads, so you can tap
those. Never tap a real one in your own app: AdMob closes accounts for that.
`)
