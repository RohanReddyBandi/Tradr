import type { Candle } from '../types'
import { formatMoney } from '../format'
import { averageTrueRange, cents, sign, simulateTrade, type TradePlan, type TradeResult } from './trade'

// After the replay: where the stop loss and take profit SHOULD have gone, and
// how close yours were. This uses hindsight (the replay candles), so nobody
// gets these exactly; they're a benchmark to learn from.
//
// For a long (a short is the mirror image):
//   1. The logical stop is just under the lowest low of the last 10 candles:
//      below it, the idea behind the trade is broken.
//   2. Replay forward until price breaks that logical stop. The highest high
//      before then is the most the trade could have made: the best target
//      sits just under it (a target right at the top might not quite fill).
//   3. The best stop is just under the deepest dip on the way to that high,
//      the tightest stop that would have stayed in. It's never closer than
//      half an ATR (tighter than that is just noise) or past the logical stop.
//
// Unless your own trade won more than that, because a wider stop rode out the
// break. Then the replay runs until your stop would have broken, so the best
// levels never do worse than yours.

export interface BestLevels {
  stop: number
  target: number | null // null when price never went your way by even half an ATR: there was no move to catch
  peak: number // the best price reached before the idea broke (or your stop would have, if your trade outlasted that)
  peakDay: number // the replay day it was reached (1 = the first day)
  logicalStop: number // just past the recent swing, knowable before the trade
  stopAccuracy: number // 0 to 1: how close your stop's distance was to the best one's
  targetAccuracy: number | null // 0 to 1, or null when there's no best target
  result: TradeResult // what the best levels would have made (just the stop, if there's no target), with the same position size
}

const SWING_LOOKBACK = 10

// Compares how far each level is from the entry: 1 when yours is the same
// distance as the best one, 0.5 when it's twice as far (or half as far).
function accuracy(yours: number, best: number, entry: number) {
  const a = Math.abs(yours - entry)
  const b = Math.abs(best - entry)
  if (!(a > 0) || !(b > 0)) return 0
  return Math.min(a, b) / Math.max(a, b)
}

export function bestLevels(candles: Candle[], future: Candle[], plan: TradePlan): BestLevels {
  const s = sign(plan.direction) // +1 long, -1 short
  const entry = plan.entry
  const atr = averageTrueRange(candles)
  // Work in "long terms": for a short, flip every price with s so higher is always better.
  const better = (price: number) => price * s
  // Stops round to the cent away from the entry, so one just past a low is never on it.
  const roundOut = (price: number) => (s * Math.floor(s * price * 100 + 1e-6)) / 100
  const recent = candles.slice(-SWING_LOOKBACK)
  const swing = s > 0 ? Math.min(...recent.map((c) => c.low)) : Math.max(...recent.map((c) => c.high))
  let logicalStop = swing - s * 0.25 * atr
  if (better(entry) - better(logicalStop) < 0.5 * atr) logicalStop = entry - s * 0.5 * atr

  // The best levels for a trade that's over once price breaks `limit`, and what they'd
  // have made with the same position size as yours, so the two results compare fairly.
  function levelsUntil(limit: number, yourExit: number | null) {
    // Walk the replay until the limit breaks, tracking the best price and the worst dip before it.
    let peak = entry
    let peakIndex = -1
    let worstBeforePeak = entry
    let worstSoFar = entry
    for (let i = 0; i < future.length; i++) {
      const c = future[i]
      const best = s > 0 ? c.high : c.low
      const worst = s > 0 ? c.low : c.high
      if (better(worst) <= better(limit)) break // the idea broke
      if (better(worst) < better(worstSoFar)) worstSoFar = worst
      if (better(best) > better(peak)) {
        peak = best
        peakIndex = i
        worstBeforePeak = worstSoFar
      }
    }

    // If price never really went your way, all that was left was a planned loss at the logical stop.
    let stop = limit
    let target: number | null = null
    if (yourExit !== null || better(peak) - better(entry) >= 0.5 * atr) {
      target = cents(peak - s * 0.1 * atr)
      if (yourExit !== null && better(yourExit) > better(target)) target = yourExit // you got out even closer to the top
      // Just past the deepest dip, but no closer than half an ATR and no wider than the limit.
      const underDip = better(worstBeforePeak) - 0.1 * atr
      stop = s * Math.min(better(entry) - 0.5 * atr, Math.max(better(limit), underDip))
    }
    stop = roundOut(stop)
    return { stop, target, peak, peakDay: peakIndex + 1, result: simulateTrade({ ...plan, stop, target: target ?? s * Infinity }, future) }
  }

  const yours = simulateTrade(plan, future)
  let best = levelsUntil(logicalStop, null)
  if (yours.pnl > 0 && yours.pnl > best.result.pnl) {
    best = levelsUntil(s * Math.min(better(logicalStop), better(plan.stop)), yours.exit.price)
  }

  return {
    ...best,
    logicalStop: roundOut(logicalStop),
    stopAccuracy: accuracy(plan.stop, best.stop, entry),
    targetAccuracy: best.target === null ? null : accuracy(plan.target, best.target, entry),
  }
}

// What the best levels were and what they'd have made, next to what yours did
// (null for a setup you skipped).
export function explainBest(best: BestLevels, plan: TradePlan, yours: TradeResult | null): string {
  const long = plan.direction === 'long'
  const position = `the same ${formatMoney(plan.size)} position`
  const logical = `the logical stop at ${best.logicalStop.toFixed(2)}`
  const result = (pnl: number) => (pnl >= 0 ? `made ${formatMoney(pnl)}` : `lost ${formatMoney(-pnl)}`)
  const mine = yours ? ` Yours ${result(yours.pnl)}.` : ''

  if (best.target !== null) {
    const dip = long ? 'dip' : 'bounce'
    const pastLogical = sign(plan.direction) * (best.logicalStop - best.stop) > 0
    return (
      `In hindsight, the best take profit was ${best.target.toFixed(2)}, just inside the ${long ? 'high' : 'low'} of ${best.peak.toFixed(2)} on day ${best.peakDay}, ` +
      `and the best stop was ${best.stop.toFixed(2)}, just past the deepest ${dip} on the way there.` +
      (pastLogical ? ` That ${dip} went past ${logical}, so it took a wider one to catch the move.` : '') +
      ` With ${position}, those levels would have ${result(best.result.pnl)}.${mine}`
    )
  }
  if (best.result.exit.reason === 'stop') {
    const lostLess = yours && yours.pnl < 0 && yours.pnl > best.result.pnl
    return (
      `Price never really moved your way before breaking ${logical}, just past the recent swing. ` +
      `That left only a planned loss: with ${position}, a stop there would have ${result(best.result.pnl)}.` +
      (lostLess ? ` Yours lost less: ${formatMoney(-yours.pnl)}.` : `${mine} Sometimes the best trade is a quick exit.`)
    )
  }
  return (
    `Price never really moved your way, but it never reached ${logical}, just past the recent swing, either. ` +
    `There was no move to catch: with ${position}, holding on with a stop there would have ${result(best.result.pnl)}.${mine}`
  )
}
