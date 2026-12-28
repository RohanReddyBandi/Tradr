import { describe, expect, it } from 'vitest'
import { LIBRARY, slugOf } from './library'
import { LEARN, descriptionOf, pathOf, placeIn, places, titleOf } from './place'

describe('addresses inside the app', () => {
  it('gives every pattern one of its own, in plain words', () => {
    const slugs = LIBRARY.map((e) => slugOf(e.name))
    expect(slugs).toContain('bull-flag')
    expect(slugs).toContain('v-bottom')
    expect(slugs).toContain('higher-highs-and-higher-lows')
    expect(new Set(slugs).size).toBe(LIBRARY.length)
    for (const slug of slugs) expect(slug).toMatch(/^[a-z]+(-[a-z]+)*$/)
    for (const lesson of Object.values(LEARN)) expect(slugs).not.toContain(lesson)
  })

  it('leads back to the same place', () => {
    for (const place of places()) expect(placeIn(pathOf(place)), pathOf(place)).toEqual(place)
    expect(pathOf({ tab: 'swipe' })).toBe('/')
    expect(pathOf({ tab: 'learn', at: 'bull-flag' })).toBe('/learn/bull-flag')
    expect(placeIn('/learn/bull-flag/practice')).toEqual({ tab: 'learn', at: 'bull-flag', practicing: true })
    expect(placeIn('/learn/bull-flag/')).toEqual({ tab: 'learn', at: 'bull-flag' })
  })

  it('falls back to the closest page when there is no such thing', () => {
    expect(placeIn('/learn/moon-shot')).toEqual({ tab: 'learn' })
    expect(placeIn('/learn/real-charts/practice')).toEqual({ tab: 'learn', at: 'real-charts' })
    expect(placeIn('/learn/constructor')).toEqual({ tab: 'learn' })
    for (const path of ['/', '', '/c/r-NFLX-20110801', '/p/abc', '/anything']) expect(placeIn(path)).toEqual({ tab: 'swipe' })
  })

  it('says what each page is, briefly enough for a search result', () => {
    const titles = places().map(titleOf)
    expect(new Set(titles).size).toBe(titles.length)
    for (const place of places()) {
      expect(titleOf(place).length, titleOf(place)).toBeLessThanOrEqual(76)
      expect(descriptionOf(place).length, descriptionOf(place)).toBeGreaterThan(80)
      expect(descriptionOf(place).length, descriptionOf(place)).toBeLessThanOrEqual(165)
    }
    expect(titleOf({ tab: 'learn', at: 'bull-flag' })).toBe('Bull flag pattern: how to spot it · Tradr')
    expect(titleOf({ tab: 'learn', at: 'support-level' })).toBe('Support level: how to spot it · Tradr')
    expect(titleOf({ tab: 'learn', at: 'hammer' })).toBe('Hammer candlestick pattern: how to spot it · Tradr')
    expect(titleOf({ tab: 'learn', at: 'three-white-soldiers', practicing: true })).toBe('Practice three white soldiers · Tradr')
    expect(descriptionOf({ tab: 'learn', at: 'hammer' })).toBe('A long lower wick after a drop. Sellers pushed price down, then buyers pushed it all the way back up. See examples next to look-alikes, then practice on real charts.')
  })
})
