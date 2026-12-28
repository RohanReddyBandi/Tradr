import { describe, expect, it } from 'vitest'
import type { Candle } from '../types'
import { bestLevels, explainBest } from './bestLevels'
import { makeDealer } from './generator'
import { makeRng } from './random'
import { averageTrueRange, simulateTrade, type TradePlan } from './trade'

// 20 steady candles climbing from 81 to 100: each opens at the last close,
// closes $1 higher, and has 50-cent wicks, so every day's range (the ATR) is $2.
const history: Candle[] = Array.from({ length: 20 }, (_, i) => {
  const open = 80 + i
  return { time: i, open, close: open + 1, high: open + 1.5, low: open - 0.5 }
})
const bar = (open: number, high: number, low: number, close: number, time: number): Candle => ({ time, open, high, low, close })

// After the entry at 100: a dip to 97.5, a rally to 110.5 on day 3, then a slide to 90.
const future = [bar(100, 100.5, 97.5, 98, 20), bar(98, 104.5, 97.8, 104, 21), bar(104, 110.5, 103.5, 110, 22), bar(110, 110.2, 99.5, 100, 23), bar(100, 100.5, 89.5, 90, 24)]
const long: TradePlan = { direction: 'long', entry: 100, size: 2000, stop: 95, target: 110 }

// The same trade upside down, as a short.
const flip = (c: Candle): Candle => ({ time: c.time, open: 200 - c.open, close: 200 - c.close, high: 200 - c.low, low: 200 - c.high })

describe('bestLevels', () => {
  it('puts the best target just inside the high and the best stop just past the dip before it', () => {
    const best = bestLevels(history, future, long)
    expect(best.peak).toBe(110.5)
    expect(best.peakDay).toBe(3)
    expect(best.target).toBeCloseTo(110.3) // 0.1 ATR inside the high
    expect(best.stop).toBeCloseTo(97.3) // 0.1 ATR past the 97.5 dip
    expect(best.result.exit.reason).toBe('target')
  })

  it('scores how close your levels were', () => {
    const best = bestLevels(history, future, long)
    expect(best.targetAccuracy).toBeCloseTo(10 / 10.3) // $10 away vs $10.30: nearly perfect
    expect(best.stopAccuracy).toBeCloseTo(2.7 / 5) // $5 away vs $2.70: almost twice as wide as it needed to be
    const perfect = bestLevels(history, future, { ...long, stop: best.stop, target: best.target! })
    expect(perfect.stopAccuracy).toBe(1)
    expect(perfect.targetAccuracy).toBe(1)
  })

  it('works the same for a short', () => {
    const best = bestLevels(history.map(flip), future.map(flip), { direction: 'short', entry: 100, size: 2000, stop: 105, target: 90 })
    expect(best.target).toBeCloseTo(89.7)
    expect(best.stop).toBeCloseTo(102.7)
    expect(best.stopAccuracy).toBeCloseTo(2.7 / 5)
  })

  it('has no best target when price never went your way, only a planned loss at the logical stop', () => {
    const falling = [bar(100, 100.3, 96, 96.5, 20), bar(96.5, 97, 88, 88.5, 21)]
    const best = bestLevels(history, falling, long)
    expect(best.target).toBeNull()
    expect(best.targetAccuracy).toBeNull()
    expect(best.stop).toBe(best.logicalStop)
    expect(best.result.exit.reason).toBe('stop')
  })

  it('holds to the end when price went nowhere at all', () => {
    const quiet = [bar(100, 100.4, 99.2, 99.6, 20), bar(99.6, 100.2, 98.8, 99, 21)]
    for (const best of [bestLevels(history, quiet, long), bestLevels(history.map(flip), quiet.map(flip), { ...long, direction: 'short', stop: 105, target: 90 })]) {
      expect(best.target).toBeNull()
      expect(best.result.exit.reason).toBe('end')
      expect(best.result.pnl).toBeCloseTo(-20)
    }
  })

  // The logical stop here is 89: just under the last 10 lows. Price breaks it on day 1, then runs to 112.
  const ride = [bar(100, 100.4, 88, 90, 20), bar(90, 104, 89.8, 103, 21), bar(103, 112, 102.5, 111.5, 22)]
  const wide: TradePlan = { ...long, stop: 80, target: 111 }

  it('covers the whole ride when your wider stop outlasted the break and won more', () => {
    const best = bestLevels(history, ride, wide)
    expect(best.logicalStop).toBe(89)
    expect(best.stop).toBeCloseTo(87.8) // 0.1 ATR past the 88 dip, wider than the logical stop
    expect(best.target).toBeCloseTo(111.8)
    expect(explainBest(best, wide, simulateTrade(wide, ride))).toContain('That dip went past the logical stop at 89.00, so it took a wider one to catch the move.')
  })

  it('says so when your loss was smaller than the planned one', () => {
    const falling = [bar(100, 100.3, 96, 96.5, 20), bar(96.5, 97, 88, 88.5, 21)]
    const words = (stop: number) => {
      const plan = { ...long, stop }
      return explainBest(bestLevels(history, falling, plan), plan, simulateTrade(plan, falling))
    }
    expect(words(98)).toMatch(/That left only a planned loss: .* would have lost \$220\.00\. Yours lost less: \$40\.00\.$/)
    expect(words(85)).toMatch(/Yours lost \$230\.00\. Sometimes the best trade is a quick exit\.$/)
  })

  it('never does worse than your own trade, and never loses with a target', () => {
    for (let n = 1; n <= 300; n++) {
      const rng = makeRng(n)
      const card = makeDealer(() => rng.range(0, 1))(n)
      const entry = card.candles[card.candles.length - 1].close
      const atr = averageTrueRange(card.candles)
      for (const s of [1, -1]) {
        const plan: TradePlan = { direction: s > 0 ? 'long' : 'short', entry, size: 1000, stop: entry - s * atr * rng.range(0.4, 10), target: entry + s * atr * rng.range(0.5, 9) }
        const yours = simulateTrade(plan, card.future)
        const best = bestLevels(card.candles, card.future, plan)
        if (yours.pnl > 0) expect(best.result.pnl, `card ${n}, ${plan.direction}`).toBeGreaterThanOrEqual(yours.pnl)
        if (yours.pnl > 0 || best.target !== null) expect(best.result.pnl, `card ${n}, ${plan.direction}`).toBeGreaterThan(0)
      }
    }
  })
})
