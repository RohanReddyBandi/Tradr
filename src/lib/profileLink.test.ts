import { describe, expect, it } from 'vitest'
import { decodeProfile, encodeProfile, profileInPath, profileLink, publicProfile, type PublicProfile } from './profileLink'
import { computeStats, type TradeRecord } from './stats'

const profile: PublicProfile = { name: 'Rohan', avatar: 6, cards: 148, goodReads: 72, averageR: 0.4, bestR: 3.1, balance: 12480, mastered: 18, curve: [0, 10 / 35, 5 / 35, 1], day: '2026-12-27' }

const trade = (n: number, pnl: number, balanceAfter: number): TradeRecord => ({
  id: `c${n}`, cardNumber: n, setupName: 'Bull flag', ticker: null, difficulty: 'easy', decision: 'buy', grade: 'good-read', outcome: pnl > 0 ? 'win' : 'loss',
  pnl, r: pnl / 100, missedPnl: null, stopAccuracy: 0.5, targetAccuracy: 0.5, markup: null, balanceAfter, patterns: ['Bull flag'], at: 1_700_000_000_000 + n,
})

describe('profile links', () => {
  it('carry a profile there and back', () => {
    expect(decodeProfile(encodeProfile(profile))).toEqual(profile)
    const fresh = { ...profile, cards: 0, goodReads: null, averageR: null, bestR: null, balance: 10_000, mastered: 0, curve: [] }
    expect(decodeProfile(encodeProfile(fresh))).toEqual(fresh)
    const losing = { ...profile, averageR: -0.6, bestR: -0.2, balance: 7120 }
    expect(decodeProfile(encodeProfile(losing))).toEqual(losing)
  })

  it('cope with any name, and are safe to put in an address', () => {
    for (const name of ['~tilde~', 'José', '交易者', 'a/b?c#d', '100% me', 'O’Neil & co', '🦄']) {
      const code = encodeProfile({ ...profile, name })
      expect(code).toMatch(/^[\w.~%!'()*-]+$/)
      expect(decodeProfile(code)?.name).toBe(name)
      expect(profileInPath(new URL(profileLink({ ...profile, name })).pathname)).toBe(code)
    }
  })

  it('never show a name that is not fit to show', () => {
    expect(decodeProfile(encodeProfile(profile).replace('Rohan', 'fuck'))?.name).toBe('A trader')
    expect(decodeProfile(encodeProfile(profile).replace('Rohan', ''))?.name).toBe('A trader')
    expect(decodeProfile(encodeProfile(profile).replace('Rohan', '%E0%A4%A'))?.name).toBe('A trader')
    expect(decodeProfile(encodeProfile(profile).replace('Rohan', 'x'.repeat(400)))?.name).toHaveLength(20)
  })

  it('are refused when they were cut short or edited into nonsense', () => {
    const good = encodeProfile(profile).split('~')
    const change = (at: number, to: string) => decodeProfile(good.map((part, k) => (k === at ? to : part)).join('~'))
    expect(decodeProfile('')).toBeNull()
    expect(decodeProfile('xx')).toBeNull()
    expect(decodeProfile(good.slice(0, 7).join('~'))).toBeNull()
    for (const [at, to] of [[0, '2'], [1, 'x'], [2, '-4'], [2, '1e9'], [3, '101'], [4, 'NaN'], [5, '999999'], [6, 'Infinity'], [6, '99999999999'], [7, ''], [8, 'A!'], [8, 'a'.repeat(25)], [9, '20261327'], [9, '20260100'], [9, '99991231']] as [number, string][]) expect(change(at, to), `${at}: ${to}`).toBeNull()
    expect(change(1, '99')?.avatar).toBe(0) // a picture this copy doesn't have
  })

  it('sum up a real history', () => {
    const history = Array.from({ length: 60 }, (_, k) => trade(60 - k, k % 3 ? 80 : -50, 10_000 + (60 - k) * 20))
    const stats = computeStats(history, 10_000)
    const p = publicProfile({ name: '', avatar: 2 }, stats, 11_200.4, 5, '2026-12-27')
    expect(p).toMatchObject({ name: 'A trader', cards: 60, goodReads: 100, bestR: 0.8, balance: 11_200, mastered: 5 })
    expect(p.curve.length).toBeLessThanOrEqual(24)
    expect(Math.min(...p.curve)).toBe(0)
    expect(Math.max(...p.curve)).toBe(1)
    expect(decodeProfile(encodeProfile(p))).toEqual(p)
  })
})
