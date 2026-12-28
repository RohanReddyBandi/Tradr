import type { Bias, Candle, ChartPoint, Shape } from '../types'
import { makeRng } from './random'
import { averageTrueRange } from './trade'

// Turns a pattern's markup into the textbook style the Learn tab draws:
// support in blue, resistance and necklines in amber, numbered swing points,
// a measured-move target, a breakout arrow, and a line at the decision point.
// Also makes the illustrative volume bars Learn charts show.

export type Role = 'support' | 'resistance' | 'neckline' | 'trend' | 'pole' | 'target'

export type Note =
  | { kind: 'hline'; price: number; from: number; to: number; role: Role; label?: string }
  | { kind: 'line'; from: ChartPoint; to: ChartPoint; role: Role; label?: string }
  | { kind: 'marker'; at: ChartPoint; n?: number; place: 'above' | 'below'; caption?: string } // a number when there's more than one
  | { kind: 'curve'; points: ChartPoint[] }
  | { kind: 'box'; from: number; to: number; label?: string; bias: Bias }
  | { kind: 'arrow'; at: ChartPoint; dir: 'up' | 'down' }
  | { kind: 'vline'; index: number }
  | { kind: 'tag'; at: ChartPoint; text: string } // the pattern's name, written on the chart

const SUPPORT = /support|floor|range low|bottom line/i
const RESISTANCE = /resistance|ceiling|range high|top line/i
const NECKLINE = /neckline|rim/i
const POLE = /pole/i
const LEG = /^move (up|down)$|^panic$|^frenzy$/i
// Dot labels that just count ("1st low", "Touch 2") add nothing to a numbered marker.
const COUNTING = /^\d+(st|nd|rd|th)\s|\s\d+$/i

const along = (from: ChartPoint, to: ChartPoint) => (i: number) =>
  to.index === from.index ? to.price : from.price + ((to.price - from.price) * (i - from.index)) / (to.index - from.index)

// Is price mostly above a line over its span (so the line is a floor) or below it?
function sideOf(candles: Candle[], at: (i: number) => number, from: number, to: number): 'support' | 'resistance' {
  let above = 0
  let below = 0
  for (let i = Math.max(0, Math.round(from)); i <= Math.min(candles.length - 1, Math.round(to)); i++) {
    if (candles[i].close >= at(i)) above++
    else below++
  }
  return above >= below ? 'support' : 'resistance'
}

function roleOf(label: string | undefined, candles: Candle[], at: (i: number) => number, from: number, to: number): Role {
  if (label && POLE.test(label)) return 'pole'
  if (label && NECKLINE.test(label)) return 'neckline'
  if (label && /new support/i.test(label)) return 'support'
  if (label && /new resistance/i.test(label)) return 'resistance'
  if (label && SUPPORT.test(label)) return 'support'
  if (label && RESISTANCE.test(label)) return 'resistance'
  return sideOf(candles, at, from, to)
}

// Are these lines price's own swings, joined end to end (a zigzag, a V), rather
// than the edges of a pattern?
export function areSwings(shapes: Shape[]): boolean {
  const lines = shapes.filter((s): s is Extract<Shape, { kind: 'line' }> => s.kind === 'line')
  if (lines.length === 1) return LEG.test(lines[0].label ?? '')
  return lines.length > 1 && lines.every((l, k) => k === 0 || (l.from.index === lines[k - 1].to.index && l.from.price === lines[k - 1].to.price))
}

// The words to print by a line: its role, unless the pattern gave it a better name.
function lineLabel(role: Role, label: string | undefined) {
  if (label && !SUPPORT.test(label) && !RESISTANCE.test(label)) return label
  return role === 'support' ? 'Support' : role === 'resistance' ? 'Resistance' : label
}

export interface Annotated {
  notes: Note[]
  target: number | null // where a measured move would take price
  breakout: number | null // the line it's measured from
}

// How far a pattern is expected to carry price, the textbook way: take its
// height and lay it off from the line price breaks. What counts as the height
// depends on the pattern.
export type Measure =
  | 'neckline' // from the neckline (or rim, or key level) to the far end of the pattern
  | 'width' // from one side of the pattern to the other, at its widest
  | 'channel' // the same, but only once price has left: until then the trade is a bounce inside it
  | 'trendline' // the furthest price got from the trendline before breaking it
  | 'pole' // the length of the flagpole

const MEASURES: Record<Measure, string[]> = {
  neckline: [
    'doubleBottom', 'doubleTop', 'tripleBottom', 'tripleTop', 'inverseHeadAndShoulders', 'headAndShoulders', 'cupAndHandle', 'invertedCupAndHandle',
    'bullishChangeOfCharacter', 'bearishChangeOfCharacter', 'breakawayGapUp', 'breakawayGapDown',
  ],
  width: [
    'ascendingTriangle', 'descendingTriangle', 'symmetricalTriangle', 'risingWedge', 'fallingWedge', 'diamondBottom', 'diamondTop',
    'broadeningFormation', 'ascendingBroadeningWedge', 'descendingBroadeningWedge', 'bullishRectangle', 'bearishRectangle', 'horizontalChannel', 'volatilitySqueeze',
    'breakout', 'breakdown', // out of a range
  ],
  channel: ['ascendingChannel', 'descendingChannel'],
  trendline: ['uptrendLineBreak', 'downtrendLineBreak'],
  pole: ['bullFlag', 'bearFlag', 'bullishPennant', 'bearishPennant'],
}

// How to measure a pattern, or null for the ones with no standard target
// (levels, swings, islands, spikes, and so on).
export function measureOf(key: string | null | undefined): Measure | null {
  return (Object.keys(MEASURES) as Measure[]).find((how) => key && MEASURES[how].includes(key)) ?? null
}

const MEASURED: Record<Measure, string> = {
  neckline: 'the pattern’s height',
  width: 'the pattern’s height',
  channel: 'the channel’s width',
  trendline: 'price’s widest gap from the line',
  pole: 'the flagpole’s length',
}

// What the target line is, in words.
export function targetNote(how: Measure, bias: Bias): string {
  const from = how === 'trendline' ? 'break' : bias === 'bearish' ? 'breakdown' : 'breakout'
  return `Target: ${MEASURED[how]}, measured from the ${from}`
}

// Work out the target. Null when price has already covered the distance, or it
// would land somewhere that makes no sense.
function measuredMove(notes: Note[], candles: Candle[], up: boolean, last: number, how: Measure) {
  interface Edge {
    role: Role
    from: number
    to: number
    at: (i: number) => number
  }
  const edges = notes.flatMap((n): Edge[] => {
    if (n.kind === 'hline') return [{ role: n.role, from: n.from, to: Math.max(n.to, last), at: () => n.price }]
    if (n.kind !== 'line') return []
    const [from, to] = [Math.min(n.from.index, n.to.index), Math.max(n.from.index, n.to.index)]
    // Past its end, a line holds its last price: that's where it was broken.
    return [{ role: n.role, from, to, at: (i) => along(n.from, n.to)(Math.min(i, to)) }]
  })
  const near = edges.filter((e) => e.role === (up ? 'resistance' : 'support'))
  const necks = edges.filter((e) => e.role === 'neckline')
  // The side price breaks through: the neckline, or else the latest line on that side.
  const barrier = (how === 'neckline' && necks.length ? necks : near.length ? near : necks).sort((a, b) => b.to - a.to || b.from - a.from)[0]
  if (!barrier) return null

  // Where it broke: the first candle of the run that's now beyond the line.
  const beyond = (i: number) => (up ? candles[i].close > barrier.at(i) : candles[i].close < barrier.at(i))
  if (how === 'channel' && !beyond(last)) return null
  let broke = last
  if (beyond(last)) while (broke - 1 > barrier.from && beyond(broke - 1)) broke--
  const breakout = barrier.at(broke)

  const heights: number[] = []
  if (how === 'pole') {
    const pole = notes.find((n): n is Extract<Note, { kind: 'line' }> => n.kind === 'line' && n.role === 'pole')
    if (pole) heights.push(Math.abs(pole.to.price - pole.from.price))
  } else if (how === 'width' || how === 'channel') {
    const far = edges.filter((e) => e.role === (up ? 'support' : 'resistance'))
    for (let i = Math.ceil(barrier.from); i <= Math.min(barrier.to, last); i++) {
      for (const e of far) if (i >= e.from && i <= e.to) heights.push(Math.abs(barrier.at(i) - e.at(i)))
    }
  } else {
    // From the line to the furthest price got from it. A level counts for the
    // whole pattern, even when it's only drawn from partway through.
    const starts = notes.flatMap((n) => (n.kind === 'hline' ? [n.from] : n.kind === 'line' ? [n.from.index, n.to.index] : n.kind === 'marker' ? [n.at.index] : []))
    const start = barrier.at(barrier.from) === barrier.at(last) ? Math.min(...starts) : barrier.from
    for (let i = Math.max(0, Math.round(start)); i <= last; i++) heights.push(up ? barrier.at(i) - candles[i].low : candles[i].high - barrier.at(i))
  }
  const height = Math.max(0, ...heights)
  const target = up ? breakout + height : breakout - height

  const { close } = candles[last]
  const prices = candles.flatMap((c) => [c.low, c.high])
  const ahead = up ? target - close : close - target
  if (target <= 0 || ahead < 0.5 * averageTrueRange(candles, last) || ahead > 1.6 * (Math.max(...prices) - Math.min(...prices))) return null
  return { breakout, target }
}

interface Options {
  last?: number // the decision point: the last candle you can see
  arrow?: boolean // point the way the pattern leans
  measure?: Measure | null // draw a target, worked out this way
}

export function annotate(shapes: Shape[], candles: Candle[], bias: Bias, { last = candles.length - 1, arrow = false, measure = null }: Options = {}): Annotated {
  const notes: Note[] = []
  const swings = areSwings(shapes)
  const dots = shapes.filter((s): s is Extract<Shape, { kind: 'dot' }> => s.kind === 'dot').sort((a, b) => a.at.index - b.at.index)

  for (const s of shapes) {
    if (s.kind === 'level') {
      const role = roleOf(s.label, candles, () => s.price, s.fromIndex, s.toIndex)
      notes.push({ kind: 'hline', price: s.price, from: s.fromIndex, to: s.toIndex, role, label: lineLabel(role, s.label) })
    } else if (s.kind === 'line') {
      const at = along(s.from, s.to)
      const role = swings ? 'trend' : roleOf(s.label, candles, at, Math.min(s.from.index, s.to.index), Math.max(s.from.index, s.to.index))
      notes.push({ kind: 'line', from: s.from, to: s.to, role, label: s.label })
    } else if (s.kind === 'curve') {
      notes.push({ kind: 'curve', points: s.points })
    } else if (s.kind === 'candles') {
      notes.push({ kind: 'box', from: s.fromIndex, to: s.toIndex, bias })
    }
  }
  for (const [k, d] of dots.entries()) {
    notes.push({ kind: 'marker', at: d.at, n: dots.length > 1 ? k + 1 : undefined, place: d.place, caption: d.label && !COUNTING.test(d.label) ? d.label : undefined })
  }

  const up = bias === 'bullish'
  const move = measure && bias !== 'neutral' ? measuredMove(notes, candles, up, last, measure) : null
  if (move) notes.push({ kind: 'hline', price: move.target, from: 0, to: last + 40, role: 'target', label: 'Target' })
  if (arrow && bias !== 'neutral') {
    const c = candles[last]
    notes.push({ kind: 'arrow', at: { index: last, price: up ? c.low : c.high }, dir: up ? 'up' : 'down' })
  }
  notes.push({ kind: 'vline', index: last + 0.5 })
  return { notes, target: move?.target ?? null, breakout: move?.breakout ?? null }
}

// Made-up but believable volume for each candle: busier on big candles and
// gaps, quieter in tight stretches. Learn charts only; it's illustration.
export function illustrativeVolume(candles: Candle[], seed = 1): number[] {
  const rng = makeRng(seed)
  const ranges = candles.map((c) => c.high - c.low)
  const typical = ranges.reduce((a, b) => a + b, 0) / Math.max(1, ranges.length) || 1
  return candles.map((c, i) => {
    const gap = i > 0 && (c.low > candles[i - 1].high || c.high < candles[i - 1].low) ? 1.6 : 1
    return (0.45 + 0.35 * rng.next()) * (0.5 + 0.9 * (ranges[i] / typical)) * gap
  })
}
