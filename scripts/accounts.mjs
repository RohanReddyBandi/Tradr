import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { mayBePublic, withCollected, withProject } from './lib/accounts-project.mjs'

// npm run accounts          connects Tradr to a Supabase project, and checks it
// npm run accounts -- off   turns accounts back off
//
// It asks for the project's address and its publishable key. Both end up in the
// website, where anyone can read them, and that's fine: what they can reach is
// decided by supabase/setup.sql. The secret key is a different matter, so it's
// turned away here and never written down.

const PROJECT = new URL('../src/accounts/project.json', import.meta.url)
const SITE = new URL('../vercel.json', import.meta.url)
const PRIVACY = new URL('../ios/App/App/PrivacyInfo.xcprivacy', import.meta.url)

const stop = (message) => {
  console.error(`\n${message}\n`)
  process.exit(1)
}

function save(url, key) {
  writeFileSync(PROJECT, `${JSON.stringify({ url, key }, null, 2)}\n`)
  writeFileSync(SITE, withProject(readFileSync(SITE, 'utf8'), url)) // lets the site talk to it
  writeFileSync(PRIVACY, withCollected(readFileSync(PRIVACY, 'utf8'), Boolean(url))) // tells the App Store what's kept
}

const given = process.argv.slice(2)
if (given[0] === 'off') {
  save('', '')
  console.log('Accounts are off. Commit and push to update the site.')
  process.exit(0)
}

let [url, key] = given
if (!url || !key) {
  const ask = createInterface({ input: process.stdin, output: process.stdout })
  console.log('\nIn your Supabase project, press Connect at the top. Both of these are there.\n')
  url ??= await ask.question('Project URL (https://….supabase.co): ')
  key ??= await ask.question('Publishable key (sb_publishable_…): ')
  ask.close()
}
url = url.trim().replace(/\/+$/, '')
key = key.trim()

if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) stop('That address doesn’t look right. It should be like https://abcdefgh.supabase.co')
if (!mayBePublic(key)) stop('That isn’t the publishable key, so it wasn’t saved. Use the one that starts with sb_publishable_. Never use a secret key here: anyone could read it on the site.')

async function get(path, options) {
  try {
    const response = await fetch(url + path, { ...options, headers: { apikey: key, 'content-type': 'application/json' }, signal: AbortSignal.timeout(20_000) })
    return { status: response.status, body: await response.json().catch(() => null) }
  } catch {
    return stop('Couldn’t reach that project. Check the address and your connection. (A free project also pauses after a quiet week: open it in the dashboard to wake it.)')
  }
}

console.log('\nChecking the project…')
const settings = await get('/auth/v1/settings')
if (settings.status !== 200) stop(`The project didn’t accept that key (it said ${settings.status}). Check that the address and the key are from the same project.`)
if (!settings.body?.external?.email || settings.body.disable_signup) stop('Email sign-in is off. In Supabase: Authentication > Sign In / Providers, turn on Email and “Allow new users to sign up”.')
console.log('  Email sign-in is on')

const page = await get('/rest/v1/rpc/public_profile', { method: 'POST', body: JSON.stringify({ who: 'nobody_here' }) })
if (page.status !== 200 || page.body !== null) stop('The database isn’t set up yet. In Supabase: SQL Editor, paste all of supabase/setup.sql, press Run. Then run this again.')
console.log('  The database is set up')

for (const table of ['saves', 'profiles', 'reports', 'blocked_usernames']) {
  const { status } = await get(`/rest/v1/${table}?select=*&limit=1`)
  if (status === 200) stop(`Anyone can read the ${table} table, so nothing was changed. Run all of supabase/setup.sql again: it closes the tables.`)
}
console.log('  The tables are closed to strangers')

save(url, key)
console.log(`
Connected. Now commit and push: the site picks it up on its own, and the phone
app needs npm run app and a new build. Then sign in once yourself, to be sure
the email arrives. (Who sends it is set in Supabase: see LAUNCH.md.)
`)
