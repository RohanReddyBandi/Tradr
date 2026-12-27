import { describe, expect, it } from 'vitest'
import type { ChallengeFrom, ChartCard } from '../types'
import { challengeCard, challengeInPath, decodeChallenge, encodeChallenge } from './challenge'
import { GENERATOR_VERSION, makeDealer } from './generator'
import { safeName, tidyName } from './names'
import { makeRng } from './random'
import type { RealWindow } from './realCards'

const from: ChallengeFrom = { name: 'Rohan', avatar: 3, call: 'buy', r: 2.1 }
const deal = (seed: number) => makeDealer(makeRng(seed).next)

// A short number that changes if any price on the card does.
function fingerprint(card: ChartCard) {
  let h = 2166136261
  for (const c of [...card.candles, ...card.future]) for (const p of [c.open, c.high, c.low, c.close]) h = Math.imul(h ^ Math.round(p * 100), 16777619)
  return (h >>> 0).toString(36)
}

describe('challenge links', () => {
  it('deal a friend exactly the same chart', () => {
    const next = deal(7)
    for (let n = 1; n <= 60; n++) {
      const card = next(n)
      const code = encodeChallenge({ origin: card.origin!, from })
      expect(code).toMatch(/^[\w.~%!'()*-]+$/) // safe to put in an address as it is
      const back = decodeChallenge(code)
      expect(back.ok, code).toBe(true)
      if (!back.ok) continue
      expect(back.challenge.from).toEqual(from)
      const again = challengeCard(back.challenge, [])!
      expect(again.candles).toEqual(card.candles)
      expect(again.future).toEqual(card.future)
      expect(again.setup.name).toBe(card.setup.name)
      expect(again.challenge).toEqual(from)
    }
  })

  it('find a real chart by its stock and first day', () => {
    const window: RealWindow = { ticker: 'NFLX', name: 'Netflix', from: '2011-08-01', decision: '2011-10-24', to: '2011-12-06', bars: Array.from({ length: 90 }, (_, i) => [50 + i, 52 + i, 49 + i, 51 + i, 1000]) }
    const code = encodeChallenge({ origin: { kind: 'real', ticker: 'NFLX', from: '2011-08-01' }, from: { ...from, call: 'sell', r: -1 } })
    const back = decodeChallenge(code)
    expect(back).toMatchObject({ ok: true, challenge: { from: { call: 'sell', r: -1 } } })
    if (!back.ok) return
    expect(challengeCard(back.challenge, [window])?.real?.ticker).toBe('NFLX')
    expect(challengeCard(back.challenge, [])).toBeNull() // not in this copy's data
  })

  it('carry a skip, a loss, and any name', () => {
    const origin = deal(3)(1).origin!
    for (const f of [
      { name: 'Zoë ~ 日本', avatar: 0, call: 'skip', r: null },
      { name: "O'Neil", avatar: 9, call: 'sell', r: -1 },
      { name: '100% / ?#&', avatar: 1, call: 'buy', r: 12.4 },
    ] as ChallengeFrom[]) {
      const back = decodeChallenge(encodeChallenge({ origin, from: f }))
      expect(back).toMatchObject({ ok: true, challenge: { from: f } })
    }
  })

  it('turn away anything the app would not have written', () => {
    const good = encodeChallenge({ origin: deal(3)(1).origin!, from })
    const [chart] = good.split('~')
    for (const bad of ['', 'hello', '~~~', chart, `${chart}~x21~3~Rohan`, `${chart}~b2.1~3~Rohan`, `${chart}~b99999~3~Rohan`, good.replace(/-\d{2}-(?=\d{2}-)/, '-9000-'), 'g1-m-__proto__-u-60-21-abc~b1~1~x', 'g1-m-constructor-u-60-21-abc~b1~1~x', 'r-../../etc-20110801~b1~1~x', 'g1-m-flag-u-60-99-abc~b1~1~x', 'g1-m-flag-n-60-21-abc~b1~1~x', 'g1-m-flag-u-60-21-zzzzzzz~b1~1~x']) {
      expect(decodeChallenge(bad), bad).toEqual({ ok: false, why: 'broken' })
    }
    // A picture that doesn't exist, or a name that isn't fit to show, is replaced rather than refused.
    expect(decodeChallenge(`${chart}~b21~77~Rohan`)).toMatchObject({ ok: true, challenge: { from: { avatar: 0 } } })
    expect(decodeChallenge(`${chart}~b21~3~sh1thead`)).toMatchObject({ ok: true, challenge: { from: { name: 'A friend' } } })
    expect(decodeChallenge(`${chart}~b21~3~%E0%A4%A`)).toMatchObject({ ok: true, challenge: { from: { name: 'A friend' } } })
  })

  it('say so when they come from an older version of the charts', () => {
    const code = encodeChallenge({ origin: deal(3)(1).origin!, from })
    expect(decodeChallenge(code.replace(/^g\d+/, `g${GENERATOR_VERSION + 1}`))).toEqual({ ok: false, why: 'old' })
  })

  it('are read from the address', () => {
    expect(challengeInPath('/c/g1-m-flag~b21~3~Rohan')).toBe('g1-m-flag~b21~3~Rohan')
    expect(challengeInPath('/')).toBeNull()
    expect(challengeInPath('/c/')).toBeNull()
  })

  // If this fails, a change altered the charts that seeds give, and every link
  // already sent now points at a different chart. If that was intended, raise
  // GENERATOR_VERSION in generator.ts and update these.
  it('keep making the same charts', () => {
    const next = deal(2026)
    const prints = Array.from({ length: 12 }, (_, n) => fingerprint(next(n + 1)))
    expect({ version: GENERATOR_VERSION, prints }).toMatchInlineSnapshot(`
      {
        "prints": [
          "dog06m",
          "1akmkls",
          "muhva9",
          "1btiaih",
          "1bvzcn2",
          "o5o3ni",
          "lg0fk6",
          "1wlhbh6",
          "1368bhg",
          "13dbi6i",
          "b0e834",
          "1nnnvd9",
        ],
        "version": 1,
      }
    `)
  })
})

describe('names', () => {
  it('are tidied before anyone sees them', () => {
    expect(tidyName('  Rohan \n\t Reddy  ')).toBe('Rohan Reddy')
    expect(tidyName('a\u200Bb\u202Ec\u0000')).toBe('abc') // invisible and direction-changing characters
    expect(tidyName('x'.repeat(50))).toHaveLength(20)
    expect([...tidyName('😀'.repeat(30))]).toHaveLength(20) // counts characters, not halves of them
    expect(safeName('   ')).toBe('A friend')
    expect(safeName('Scunthorpe Dick')).not.toBe('')
  })
})
