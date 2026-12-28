import { describe, expect, it } from 'vitest'
import capacitor from '../../capacitor.config'
import info from '../../ios/App/App/Info.plist?raw'
import { appAdsFile, PRACTICE, problemWith, withAds } from '../../scripts/lib/ads-project.mjs'
import project from './project.json'

const appAds = Object.values(import.meta.glob<string>('../../public/app-ads.txt', { query: '?raw', import: 'default', eager: true }))
const on = project.app !== ''

describe('the ads in the phone app', () => {
  it('are either off, or from a real AdMob account', () => {
    if (!on) return expect(project.unit).toBe('')
    expect(problemWith(project)).toBeUndefined() // npm run ads -- off takes the practice ones out
  })

  it('are in the app and on the site only while they’re on', () => {
    expect(info).toBe(withAds(info, project.app))
    expect(appAds).toEqual(on && project.app !== PRACTICE.app ? [appAdsFile(project.app)] : [])
    expect(capacitor.ios!.includePlugins!.includes('tradr-ads')).toBe(on)
  })
})

describe('setting them up', () => {
  const mine = { app: 'ca-app-pub-1234567890123456~1111111111', unit: 'ca-app-pub-1234567890123456/2222222222' }

  it('takes two IDs from the same account, the right way round', () => {
    expect(problemWith(mine)).toBeUndefined()
    expect(problemWith({ app: mine.unit, unit: mine.app })).toMatch(/app ID/)
    expect(problemWith({ ...mine, unit: mine.app })).toMatch(/ad unit ID/)
    expect(problemWith({ ...mine, unit: 'ca-app-pub-9999999999999999/2222222222' })).toMatch(/different/)
    expect(problemWith({ app: '', unit: '' })).toBeDefined()
    expect(problemWith(PRACTICE)).toMatch(/practice/)
  })

  it('says who can sell ads in the app', () => {
    expect(appAdsFile(mine.app)).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n')
  })

  it('leaves the rest of the app’s settings exactly as they were', () => {
    const plain = withAds(info, '')
    const added = withAds(plain, mine.app)
    expect(added).toContain(`<key>GADApplicationIdentifier</key>\n\t<string>${mine.app}</string>`)
    expect(added.match(/SKAdNetworkIdentifier/g)).toHaveLength(50)
    expect(withAds(added, mine.app)).toBe(added)
    expect(withAds(added, '')).toBe(plain)
  })
})
