import { describe, expect, it } from 'vitest'
import { NEW_GAME, STARTING_BALANCE, type SavedGame } from '../game/useGame'
import { makeRng } from '../lib/random'
import { computeStats, type TradeRecord } from '../lib/stats'
import { contents, forAccount, freshSave, KEPT, mergeGames, mergeSaves, readSaveFile, TooNew, type SaveFile } from './saveFile'

const cents = (n: number) => Math.round(n * 100) / 100

// Plays cards on top of a game, one per entry: how much each made or lost.
function play(game: SavedGame, results: number[], from: number, device = 'a'): SavedGame {
  let { balance, history } = game
  results.forEach((pnl, k) => {
    balance = cents(balance + pnl)
    const record: TradeRecord = {
      id: `card-${device}-${from + k}`,
      cardNumber: history.length + 1,
      setupName: 'Bull flag',
      ticker: null,
      difficulty: 'easy',
      decision: pnl === 0 ? 'skip' : 'buy',
      grade: 'good-read',
      outcome: pnl > 0 ? 'win' : pnl < 0 ? 'loss' : 'flat',
      pnl,
      r: null,
      missedPnl: null,
      balanceAfter: balance,
      patterns: ['Bull flag'],
      at: from + k,
    }
    history = [record, ...history]
  })
  return { ...game, balance, history }
}

const total = (game: SavedGame) => cents(STARTING_BALANCE + game.history.reduce((sum, r) => sum + r.pnl, 0))
const ats = (game: SavedGame) => game.history.map((r) => r.at)

describe('putting two games together', () => {
  const shared = play(NEW_GAME, [100, -40.25, 0], 1000)

  it('carries on from the one that is further along', () => {
    const further = play(shared, [55.5], 2000)
    expect(mergeGames(shared, further)).toBe(further)
    expect(mergeGames(further, shared)).toBe(further)
    expect(mergeGames(shared, shared)).toBe(shared)
    expect(mergeGames(NEW_GAME, further)).toBe(further)
  })

  it('counts every card once when both were played', () => {
    const phone = play(shared, [10, 20], 2000, 'phone')
    const laptop = play(shared, [-5, 7.5], 2001, 'laptop')
    const both = mergeGames(phone, laptop)
    expect(both.history).toHaveLength(7)
    expect(both.balance).toBe(cents(10_000 + 100 - 40.25 + 10 + 20 - 5 + 7.5))
    expect(ats(both)).toEqual([2002, 2001, 2001, 2000, 1002, 1001, 1000])
    expect(both.history[0].balanceAfter).toBe(both.balance)
    expect(contents(mergeGames(laptop, phone))).toBe(contents(both))
  })

  it('leaves what each card made alone', () => {
    const both = mergeGames(play(shared, [582.5], 2000, 'phone'), play(shared, [-31], 2001, 'laptop'))
    expect(both.history.slice(0, 2).map((r) => r.pnl)).toEqual([-31, 582.5])
  })

  it('starting over on one clears both', () => {
    const restarted = play({ ...NEW_GAME, startedAt: 5000 }, [25], 5001)
    const behind = play(shared, [300], 4000, 'laptop')
    expect(mergeGames(restarted, behind)).toBe(restarted)
    expect(mergeGames(behind, restarted)).toBe(restarted)
    // A card played on the other device after that, before it heard, still counts.
    const late = play(behind, [-10], 6000, 'laptop')
    for (const both of [mergeGames(restarted, late), mergeGames(late, restarted)]) {
      expect(ats(both)).toEqual([6000, 5001])
      expect(both).toMatchObject({ balance: 10_015, startedAt: 5000 })
    }
  })

  it('starting over with nothing played yet still clears both', () => {
    const restarted = { ...NEW_GAME, startedAt: 5000 }
    expect(mergeGames(play(shared, [300], 4000), restarted)).toEqual(restarted)
  })

  it('always leaves something to play with', () => {
    const both = mergeGames(play(NEW_GAME, [-6000], 1000, 'phone'), play(NEW_GAME, [-7000, 20], 1001, 'laptop'))
    expect(both.balance).toBe(120)
  })

  // Random games on three devices that meet in any order.
  it('comes out the same whichever order devices sync in, however often', () => {
    const rng = makeRng(20261227)
    const results = (n: number) => Array.from({ length: n }, () => cents(rng.range(-90, 110)))
    for (let round = 0; round < 200; round++) {
      const start = play(NEW_GAME, results(rng.int(0, 5)), 1000)
      const [a, b, c] = ['a', 'b', 'c'].map((device) => play(start, results(rng.int(0, 6)), 2000 + rng.int(0, 9), device))
      const abc = mergeGames(mergeGames(a, b), c)
      for (const other of [mergeGames(a, mergeGames(b, c)), mergeGames(mergeGames(c, a), b), mergeGames(mergeGames(abc, b), abc)]) {
        expect(ats(other)).toEqual(ats(abc))
        expect(other.balance).toBe(abc.balance)
      }
      expect(abc.balance).toBe(total(abc))
      expect(new Set(abc.history.map((r) => r.id)).size).toBe(abc.history.length)
      expect(computeStats(abc.history, STARTING_BALANCE).equity.at(-1)).toBe(abc.history.some((r) => r.pnl) ? abc.balance : STARTING_BALANCE)
    }
  })
})

describe('a very long history', () => {
  const save = (game: SavedGame): SaveFile => ({ ...freshSave(), game })
  const long = play(NEW_GAME, Array.from({ length: KEPT + 500 }, (_, k) => (k % 3) - 0.9), 1000)

  it('is trimmed for the account without changing the balance', () => {
    const kept = forAccount(save(long)).game
    expect(kept.history).toHaveLength(KEPT)
    expect(kept.balance).toBe(long.balance)
    // This device still has all of it; a new one gets the newest part and the right balance.
    expect(mergeGames(long, kept)).toBe(long)
    expect(mergeGames(NEW_GAME, kept)).toBe(kept)
  })

  it('keeps counting the older cards when devices are put together', () => {
    const kept = forAccount(save(long)).game
    const phone = play(kept, [50], 90_000, 'phone')
    const laptop = play(long, [-20], 90_001, 'laptop')
    for (const both of [mergeGames(phone, laptop), mergeGames(laptop, phone)]) expect(both.balance).toBe(cents(long.balance + 30))
    // Played before signing in, on a device that had never seen the account.
    const separate = play(NEW_GAME, [12.5], 90_002, 'tablet')
    for (const both of [mergeGames(kept, separate), mergeGames(separate, kept)]) expect(both.balance).toBe(cents(long.balance + 12.5))
  })

  it('fits in the space an account gets', () => {
    const wordy = long.history.map((r) => ({ ...r, setupName: 'Inverse head and shoulders', patterns: ['Inverse head and shoulders', 'Bullish engulfing', 'Three white soldiers'], chart: 'g1-m-inverse-head-and-shoulders-60-21-1z141z3', markup: { right: 3, total: 5 }, stopAccuracy: 0.8123456789, targetAccuracy: 0.7123456789, r: 1.23456789 }))
    expect(JSON.stringify(forAccount(save({ ...long, history: wordy }))).length).toBeLessThan(1_500_000)
  })
})

describe('everything else', () => {
  const base = freshSave()

  it('keeps the best of what you learned', () => {
    const mine: SaveFile = { ...base, practice: { version: 1, built: ['hammer', 'doji'], drawn: [] }, learn: { version: 1, scenarios: { hammer: { best: 0.9, runs: 1 } }, mixed: { played: 4, points: 3 }, exits: { played: 1, points: 0.5, best: 0.5 } } }
    const theirs: SaveFile = { ...base, practice: { version: 1, built: ['doji'], drawn: ['double-top'] }, learn: { version: 1, scenarios: { hammer: { best: 0.6, runs: 5 }, doji: { best: 1, runs: 1 } }, mixed: { played: 9, points: 5 }, exits: { played: 1, points: 0.9, best: 0.4 } } }
    const both = mergeSaves(mine, theirs)
    expect(both.practice).toEqual({ version: 1, built: ['doji', 'hammer'], drawn: ['double-top'] })
    expect(both.learn).toEqual({ version: 1, scenarios: { hammer: { best: 0.9, runs: 5 }, doji: { best: 1, runs: 1 } }, mixed: { played: 9, points: 5 }, exits: { played: 1, points: 0.9, best: 0.5 } })
    expect(contents(mergeSaves(both, theirs))).toBe(contents(both))
    expect(contents(mergeSaves(mine, both))).toBe(contents(both))
  })

  it('uses the name and picture you changed last', () => {
    const named = (name: string, avatar: number, at?: number): SaveFile => ({ ...base, profile: { name, avatar, ...(at && { at }) } })
    const pick = (mine: SaveFile, theirs: SaveFile) => mergeSaves(mine, theirs).profile
    expect(pick(named('New', 1, 20), named('Old', 2, 10)).name).toBe('New')
    expect(pick(named('Old', 1, 10), named('New', 2, 20)).name).toBe('New')
    expect(pick(named('', 5), named('Rohan', 2)).name).toBe('Rohan') // a new device has a random picture and no name
    expect(pick(named('Rohan', 2), named('', 5)).name).toBe('Rohan')
    expect(pick(named('', 5), named('', 2)).avatar).toBe(2) // nothing chosen: the account's stays
    expect(pick(named('Rohan', 2), named('', 5, 30)).name).toBe('') // cleared on purpose
  })
})

describe('reading a copy from the account', () => {
  it('gets back what was saved, in any order', () => {
    const save: SaveFile = { ...freshSave(), game: play(NEW_GAME, [5, -5], 1000), profile: { name: 'Rohan', avatar: 2, at: 7 } }
    const reordered = JSON.parse(contents(save)) as unknown
    expect(readSaveFile(reordered)).toEqual(save)
    expect(contents(readSaveFile(reordered))).toBe(contents(save))
  })

  it('makes sense of anything', () => {
    for (const value of [null, 'text', 7, [], {}, { game: 5, practice: [], learn: 'x', profile: null }, { game: { version: 1, balance: 'x', history: [] } }]) {
      expect(readSaveFile(value)).toMatchObject({ game: NEW_GAME, profile: { name: '' } })
    }
    const game = play(NEW_GAME, [5], 1000)
    expect(readSaveFile({ game: { ...game, history: [...game.history, { nonsense: true }] } }).game).toEqual(game)
  })

  it("won't touch one from a newer version", () => {
    expect(() => readSaveFile({ ...freshSave(), format: 2 })).toThrow(TooNew)
  })
})
