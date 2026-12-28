import type { Bias, Candle, ChartCard, ChartPoint, RealInfo, Shape } from '../types'
import { makeRng, type Rng } from './random'
import { averageTrueRange } from './trade'
import { findCandlePatterns, findSignalPatterns } from './candlePatterns'
import { findChartPatterns } from './chartPatterns'
import { generateCard, type SetupTicket } from './generator'
import { SETUPS } from './setups'
import { CANDLE_RECIPES, REVERSAL_SIGNALS } from './signalCandles'
import { LIBRARY, entryByKey, findEntry } from './library'

import { drawPattern, followThrough, lookAlikes } from './patternStudy'
import { lineAt, type Line } from './userMarkup'
import { areSwings, illustrativeVolume } from './annotate'
import { hasFreakWick, makeRealCard, type RealWindow } from './realCards'

// Real-world practice for the Learn tab: a full, messy chart (the same kind
// the swipe cards use, or a real stock's) with a pattern in it. You read it
// the way a trader would, one question at a time:
//   1. the trend          2. its key lines (you draw them)   3. the chart pattern
//   4. the signal candle  5. your call (buy, sell, or skip), then the replay.
// Generated charts answer from their own answer key, checked by the detectors;
// real charts answer from the scanner.

export type Trend = 'up' | 'down' | 'sideways'
export type Call = 'buy' | 'sell' | 'skip'

export interface Scenario {
  focus: string | null // the pattern being practiced (null: a mixed scenario)
  candles: Candle[]
  future: Candle[]
  volume: number[] // candles, then future
  bias: Bias
  trend: Trend | null // null when the chart has no clear trend to ask about
  pattern: { key: string; options: string[] } | null
  broke: 'above' | 'below' | null // the pattern usually points the other way, but price broke out of it on this side
  candle: { key: string; from: number; to: number; options: string[] } | null
  lines: Line[] // the key lines to find
  otherLines: Line[] // lines of other patterns on the chart: not asked for, but not wrong either
  shapes: Shape[] // the full answer markup
  tag: { at: ChartPoint; text: string } | null // where to write the pattern's name once it's out
  atr: number
  story: string
  name: string // what the chart was, for the reveal
  real: (RealInfo & { famous: boolean }) | null // a real stock's chart (null: generated)
  realVolume: boolean // is the volume real (true) or made up for the picture (false)?
}

// ---------------------------------------------------------------------------
// The trend
// ---------------------------------------------------------------------------

// Which way price has gone, judged the way you'd see it: everything here is a
// share of the chart's height. Three looks have to agree, or it's too close to
// call and the question isn't asked:
//   ends:   where price started against where it is now
//   line:   how far the best straight line through the chart climbs or falls
//   thirds: the first third of the chart against the last
// Going sideways also means going back and forth. A drop and a climb back up
// end level too, but nobody would call that sideways.
export function trendOf(candles: Candle[]): Trend | null {
  const n = candles.length
  const [top, bottom] = [Math.max(...candles.map((c) => c.high)), Math.min(...candles.map((c) => c.low))]
  const at = candles.map((c) => (c.close - bottom) / (top - bottom)) // 0 at the bottom of the chart, 1 at the top
  const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length

  const ends = mean(at.slice(-3)) - mean(at.slice(0, 3))
  const third = Math.floor(n / 3)
  const thirds = mean(at.slice(-third)) - mean(at.slice(0, third))
  const [middle, average] = [(n - 1) / 2, mean(at)]
  const slope = at.reduce((sum, y, x) => sum + (x - middle) * (y - average), 0) / at.reduce((sum, _, x) => sum + (x - middle) ** 2, 0)
  const line = slope * (n - 1)

  if (ends > 0.35 && line > 0.4 && thirds > 0.25) return 'up'
  if (ends < -0.35 && line < -0.4 && thirds < -0.25) return 'down'
  // Trips between the top third and the bottom third of the chart.
  const visits = at.map((y) => (y > 2 / 3 ? 'top' : y < 1 / 3 ? 'bottom' : null)).filter((v) => v !== null)
  const trips = visits.filter((v, k) => k > 0 && v !== visits[k - 1]).length
  if (Math.abs(ends) < 0.25 && Math.abs(line) < 0.25 && trips >= 3) return 'sideways'
  return null
}

// ---------------------------------------------------------------------------
// Which swipe-card setups draw which pattern
// ---------------------------------------------------------------------------

// What a chart is about: the pattern it's named after, or else the first one
// marked on it. (A false breakdown also marks the support it happened at.)
const mainFinding = ({ setup }: ChartCard) => setup.chartFindings.find((f) => f.name === setup.name) ?? setup.chartFindings[0]

let tickets: Map<string, SetupTicket[]> | null = null

function ticketsFor(key: string): SetupTicket[] {
  if (!tickets) {
    tickets = new Map()
    for (const s of SETUPS) {
      const biases: Bias[] = s.neutral ? ['neutral'] : ['bullish', 'bearish']
      for (const bias of biases) {
        const main = mainFinding(generateCard(1, 4242, 'medium', { key: s.key, bias }))
        const k = main && findEntry(main.name)?.key
        if (k) tickets.set(k, [...(tickets.get(k) ?? []), { key: s.key, bias }])
      }
    }
  }
  return tickets.get(key) ?? []
}

// ---------------------------------------------------------------------------
// Building a scenario
// ---------------------------------------------------------------------------

// Four choices: the answer, then its look-alikes and others from its group,
// leaving out anything else the detectors see here, close calls included (so
// only one is right).
function choices(key: string, also: string[], rng: Rng): string[] {
  const entry = entryByKey(key)!
  const pool = [
    ...lookAlikes(key),
    ...LIBRARY.filter((e) => e.kind === entry.kind && e.group === entry.group).map((e) => e.key),
    ...LIBRARY.filter((e) => e.kind === entry.kind).map((e) => e.key),
  ]
  const picked: string[] = []
  for (const k of pool) {
    if (picked.length === 3) break
    if (k === key || also.includes(k) || picked.includes(k)) continue
    // A little shuffle within the look-alikes, so the order isn't always the same.
    if (picked.length < 2 && rng.chance(0.25)) continue
    picked.push(k)
  }
  return [key, ...picked].map((k) => [rng.next(), k] as const).sort((a, b) => a[0] - b[0]).map(([, k]) => k)
}

// Where the pattern's name goes: above the middle of its lines, at its highest
// point, where there's usually open space (the label placer nudges it clear
// of markers and other labels).
function tagSpot(shapes: Shape[]): ChartPoint | null {
  const points = shapes.flatMap((s): ChartPoint[] => {
    if (s.kind === 'level') return [{ index: s.fromIndex, price: s.price }, { index: s.toIndex, price: s.price }]
    if (s.kind === 'line') return [s.from, s.to]
    if (s.kind === 'dot') return [s.at]
    if (s.kind === 'curve') return s.points
    return []
  })
  if (!points.length) return null
  const indexes = points.map((p) => p.index)
  return { index: (Math.min(...indexes) + Math.max(...indexes)) / 2, price: Math.max(...points.map((p) => p.price)) }
}

// The lines worth drawing: a pattern's levels and trendlines (not a flagpole, or price's own swings).
function keyLines(shapes: Shape[]): Line[] {
  const swings = areSwings(shapes)
  return shapes.flatMap((s): Line[] => {
    if (s.kind === 'level') return [{ kind: 'level', price: s.price }]
    if (s.kind === 'line' && !swings && !/pole/i.test(s.label ?? '')) return [{ kind: 'trend', from: s.from, to: s.to }]
    return []
  })
}

// A falling channel usually keeps falling, until price breaks out of the top.
// Then the break decides the call, and the lesson has to say so.
function brokeAgainst(key: string | null, call: Bias): Scenario['broke'] {
  const usual = key ? entryByKey(key)!.bias : 'neutral'
  if (usual === 'neutral' || call === 'neutral' || usual === call) return null
  return call === 'bullish' ? 'above' : 'below'
}

function fromCard(card: ChartCard, focus: string | null, rng: Rng): Scenario | null {
  const candles = card.candles
  const last = candles.length - 1
  const atr = averageTrueRange(candles, last)
  const findingKeys = card.setup.chartFindings.map((f) => findEntry(f.name)?.key).filter((k): k is string => !!k)
  const scanned = findChartPatterns(candles).flatMap((m) => [m.pattern.key, ...m.near])
  const focusKind = focus ? entryByKey(focus)?.kind : null

  // The chart pattern question.
  const about = mainFinding(card)
  const patternKey = focusKind === 'chart' ? focus! : ((about && findEntry(about.name)?.key) ?? findingKeys[0] ?? null)
  if (focusKind === 'chart' && !findingKeys.includes(focus!)) return null
  const pattern = patternKey ? { key: patternKey, options: choices(patternKey, [...findingKeys, ...scanned], rng) } : null

  // The signal candle question.
  const signal = findSignalPatterns(candles)[0]
  if (focusKind === 'candle' && signal?.pattern.key !== focus) return null
  const sameSpot = signal ? findCandlePatterns(candles, [signal.end]).map((m) => m.pattern.key) : []
  const candle = signal ? { key: signal.pattern.key, from: signal.start, to: signal.end, options: choices(signal.pattern.key, sameSpot, rng) } : null

  const main = card.setup.chartFindings.find((f) => findEntry(f.name)?.key === patternKey) ?? about
  // The scanner often finds two or three patterns on a real chart. Mark up just
  // the one being asked about: drawn all at once, they bury it.
  const marked = card.source === 'real' && main ? [main] : card.setup.chartFindings
  const others = card.setup.chartFindings.filter((f) => !marked.includes(f))
  const shapes: Shape[] = [...marked.flatMap((f) => f.shapes), ...(signal ? [{ kind: 'candles', fromIndex: signal.start, toIndex: signal.end } as Shape] : [])]
  const tagAt = tagSpot(main?.shapes ?? [])
  return {
    focus,
    candles,
    future: card.future,
    volume: illustrativeVolume([...candles, ...card.future], rng.int(1, 1e9)),
    bias: card.setup.bias,
    trend: trendOf(candles),
    pattern,
    broke: brokeAgainst(patternKey, card.setup.bias),
    candle,
    lines: marked.flatMap((f) => keyLines(f.shapes)),
    otherLines: others.flatMap((f) => keyLines(f.shapes)),
    shapes,
    tag: patternKey && tagAt ? { at: tagAt, text: entryByKey(patternKey)?.name ?? main.name } : null,
    atr,
    story: card.setup.story,
    name: card.setup.name,
    real: null,
    realVolume: false,
  }
}

// When no swipe-card setup draws a chart pattern, build the chart from its
// example outline instead (shorter, but still freshly drawn and checked).
function fromDrawing(key: string, rng: Rng): Scenario | null {
  const entry = entryByKey(key)!
  const d = drawPattern(key, rng)
  if (!d.ok) return null
  const future = followThrough({ candles: d.candles, shapes: d.shapes }, entry.bias, rng.int(1, 1e6))
  return {
    focus: key,
    candles: d.candles,
    future,
    volume: illustrativeVolume([...d.candles, ...future], rng.int(1, 1e9)),
    bias: entry.bias,
    trend: trendOf(d.candles),
    pattern: { key, options: choices(key, d.detected, rng) },
    broke: null,
    candle: null,
    lines: keyLines(d.shapes),
    otherLines: [],
    shapes: d.shapes,
    tag: tagSpot(d.shapes) && { at: tagSpot(d.shapes)!, text: entry.name },
    atr: averageTrueRange(d.candles, d.candles.length - 1),
    story: entry.meaning,
    name: entry.name,
    real: null,
    realVolume: false,
  }
}

// A scenario for practicing one pattern (`focus`), or a mixed one (null).
export function makeScenario(focus: string | null, seed: number): Scenario {
  const rng = makeRng(seed)
  const entry = focus ? entryByKey(focus) : undefined
  for (let attempt = 0; attempt < 14; attempt++) {
    const cardSeed = rng.int(1, 2 ** 31)
    let made: Scenario | null = null
    if (!entry) {
      const s = rng.pick(SETUPS)
      made = fromCard(generateCard(1, cardSeed, 'medium', { key: s.key, bias: s.neutral ? 'neutral' : rng.chance(0.5) ? 'bullish' : 'bearish' }), null, rng)
    } else if (entry.kind === 'chart') {
      const options = ticketsFor(entry.key)
      made = options.length ? fromCard(generateCard(1, cardSeed, 'medium', rng.pick(options)), entry.key, rng) : fromDrawing(entry.key, rng)
    } else {
      // Finish a real setup with this candlestick pattern: a reversal setup for a
      // reversal candle, a breakout for a continuation one, a range for indecision.
      const spec = CANDLE_RECIPES[entry.key]
      const fits = SETUPS.filter((s) => (entry.bias === 'neutral' ? s.neutral : !s.neutral && s.signals.includes(spec.recipe)))
      const pool = fits.length ? fits : SETUPS.filter((s) => !s.neutral && s.signals.some((k) => REVERSAL_SIGNALS.includes(k)))
      const s = rng.pick(pool)
      const card = generateCard(1, cardSeed, 'medium', { key: s.key, bias: s.neutral ? 'neutral' : entry.bias }, { signal: spec.recipe })
      made = fromCard(card, entry.key, rng)
    }
    if (made) return made
  }
  // Very unlikely: fall back to a mixed scenario rather than nothing.
  return makeScenario(null, seed + 1)
}

// ---------------------------------------------------------------------------
// Real-world scenarios: real price history from well-known stocks. There's no
// built-in answer key, so the scanner reads each chart (as for the real swipe
// cards) and only charts where it found a chart pattern are used.
// ---------------------------------------------------------------------------

interface RealEntry {
  window: RealWindow
  card: ChartCard
  patterns: string[] // chart patterns the scanner found
  signal: string | null // the signal candle at the end, if any
}

const realPools = new WeakMap<RealWindow[], RealEntry[]>()

function realPool(windows: RealWindow[]): RealEntry[] {
  let pool = realPools.get(windows)
  if (!pool) {
    pool = windows.filter((w) => !hasFreakWick(w)).map((window) => {
      const read = makeRealCard(window, 1)
      // Ask about a pattern that agrees with the chart's overall read first.
      const agree = (f: { bias: Bias }) => (f.bias === read.setup.bias ? 0 : 1)
      const card = { ...read, setup: { ...read.setup, chartFindings: [...read.setup.chartFindings].sort((a, b) => agree(a) - agree(b)) } }
      return {
        window,
        card,
        patterns: card.setup.chartFindings.map((f) => findEntry(f.name)?.key).filter((k): k is string => !!k),
        signal: findSignalPatterns(card.candles)[0]?.pattern.key ?? null,
      }
    })
    realPools.set(windows, pool)
  }
  return pool
}

// The real charts that fit: ones the scanner reads clearly one way (a murky
// real chart makes a confusing lesson), and for a pattern's practice, ones
// where it found that pattern; otherwise any with a chart pattern to name.
export function realChoices(windows: RealWindow[], focus: string | null): RealEntry[] {
  const entry = focus ? entryByKey(focus) : null
  return realPool(windows).filter(({ card, patterns, signal }) => {
    if (card.setup.bias === 'neutral') return false
    if (!entry) return patterns.length > 0
    // The chart as a whole has to agree with the pattern: naming a bullish one
    // and then being told to sell would teach it backwards.
    const found = card.setup.chartFindings.find((f) => findEntry(f.name)?.key === entry.key)
    const bias = entry.kind === 'chart' ? found?.bias : signal === entry.key ? entry.bias : undefined
    return bias === 'neutral' || bias === card.setup.bias
  })
}

// The nth real chart of a run: the run's seed shuffles the charts that fit,
// so a run doesn't repeat one until it has used them all. Famous moves come
// up a little more often.
export function makeRealScenario(windows: RealWindow[], focus: string | null, runSeed: number, nth: number): Scenario | null {
  const fits = realChoices(windows, focus)
  if (!fits.length) return null
  const rng = makeRng(runSeed)
  const deck = fits.flatMap((e) => (e.window.famous ? [e, e] : [e]))
  for (let k = deck.length - 1; k > 0; k--) {
    const j = rng.int(0, k)
    ;[deck[k], deck[j]] = [deck[j], deck[k]]
  }
  const unique = deck.filter((e, k) => deck.indexOf(e) === k)
  const pick = unique[nth % unique.length]
  // Practicing one chart pattern: have the wrap-up explain that one.
  const card = entryByKey(focus ?? '')?.kind === 'chart' ? makeRealCard(pick.window, 1, focus!) : pick.card
  const s = fromCard(card, focus, makeRng(runSeed + nth * 7919))
  if (!s) return null
  const bars = pick.window.bars
  const hasVolume = bars.every((b) => (b[4] ?? 0) > 0)
  return {
    ...s,
    volume: hasVolume ? bars.map((b) => b[4]) : s.volume,
    realVolume: hasVolume,
    real: { ...pick.card.real!, famous: !!pick.window.famous },
  }
}

// ---------------------------------------------------------------------------
// Grading
// ---------------------------------------------------------------------------

// Does a line you drew sit on one of the key lines? Within 0.7 of a normal
// day's range on average, over the stretch they share (at least 3 candles).
export function lineMatches(yours: Line, truth: Line, atr: number, last: number): boolean {
  const span = (l: Line): [number, number] => (l.kind === 'level' ? [0, last] : [Math.min(l.from.index, l.to.index), Math.max(l.from.index, l.to.index)])
  const [a0, a1] = span(truth)
  const [b0, b1] = yours.kind === 'level' ? [0, last] : [Math.min(yours.from.index, yours.to.index), last] // your trendlines carry on to the right
  const from = Math.ceil(Math.max(a0, b0))
  const to = Math.floor(Math.min(a1, b1))
  if (to - from < 2) return false
  let total = 0
  for (let i = from; i <= to; i++) total += Math.abs(lineAt(yours, i) - lineAt(truth, i))
  return total / (to - from + 1) < 0.7 * atr
}

// Which key lines you found, how many of yours belong to another pattern on
// the chart, and which found nothing.
export function gradeLines(s: Scenario, drawn: Line[]) {
  const last = s.candles.length - 1
  const on = (truths: Line[]) => (d: Line) => truths.some((t) => lineMatches(d, t, s.atr, last))
  const found = s.lines.map((t) => drawn.some((d) => lineMatches(d, t, s.atr, last)))
  const extra = drawn.filter((d) => !on(s.lines)(d))
  const stray = extra.filter((d) => !on(s.otherLines)(d))
  return { found, others: extra.length - stray.length, stray, share: s.lines.length ? found.filter(Boolean).length / s.lines.length : 1 }
}

export const rightCall = (bias: Bias): Call => (bias === 'bullish' ? 'buy' : bias === 'bearish' ? 'sell' : 'skip')

export interface Answers {
  trend?: Trend
  pattern?: string
  lines?: Line[]
  candle?: string
  call?: Call
}

// Points per question (lines can score part of a point), and the total out of 1.
export function scoreScenario(s: Scenario, a: Answers) {
  const parts: { step: string; points: number }[] = []
  if (s.trend) parts.push({ step: 'trend', points: a.trend === s.trend ? 1 : 0 })
  if (s.pattern) parts.push({ step: 'pattern', points: a.pattern === s.pattern.key ? 1 : 0 })
  if (s.lines.length) parts.push({ step: 'lines', points: gradeLines(s, a.lines ?? []).share })
  if (s.candle) parts.push({ step: 'candle', points: a.candle === s.candle.key ? 1 : 0 })
  parts.push({ step: 'call', points: a.call === rightCall(s.bias) ? 1 : 0 })
  const total = parts.reduce((sum, p) => sum + p.points, 0) / parts.length
  return { parts, total }
}

