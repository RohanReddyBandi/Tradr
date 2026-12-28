import { describe, expect, it } from 'vitest'
import { AD_RULES, adIsDue, adIsNear } from './timing'

const MINUTE = 60_000

// Plays cards at a steady pace from opening the app, and lists the ones an ad follows.
function play(cards: number, pace: number, playedBefore = 100) {
  const ads: number[] = []
  let since = { cards: 0, at: 0 }
  for (let card = 1; card <= cards; card++) {
    since = { ...since, cards: since.cards + 1 }
    if (!adIsDue(playedBefore + card, since, card * pace)) continue
    // It has to have been fetched by the card before.
    expect(adIsNear(playedBefore + card - 1, { ...since, cards: since.cards - 1 })).toBe(true)
    ads.push(card)
    since = { cards: 0, at: card * pace }
  }
  return ads
}

describe('ads', () => {
  it('come up every few cards at a normal pace', () => {
    expect(play(20, MINUTE)).toEqual([5, 10, 15, 20])
  })

  it('stay minutes apart when somebody races through cards', () => {
    expect(play(60, 6_000)).toEqual([30, 60])
  })

  it('stay cards apart when somebody takes their time', () => {
    expect(play(12, 10 * MINUTE)).toEqual([5, 10])
  })

  it('never come up for somebody new, or right after opening the app', () => {
    expect(play(AD_RULES.newUntil - 1, MINUTE, 0)).toEqual([])
    expect(play(4, 10 * MINUTE)).toEqual([])
  })
})
