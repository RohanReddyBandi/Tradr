import { describe, expect, it } from 'vitest'
import type { Candle } from '../types'
import { findChartPatterns, pickChartPatterns, type ChartPatternMatch } from './chartPatterns'
import { generateCard, pathThrough } from './generator'
import { makeRng } from './random'
import type { RealData } from './realCards'
import { SCANNER_MATCHES } from './setups'

// Candles that trace straight lines through [index, price] points, with no
// randomness: each candle opens at the last close and has small fixed wicks.
// `gaps` shifts every candle from an index on, leaving a gap before it.
function shape(points: [number, number][], gaps: [number, number][] = []): Candle[] {
  const closes = pathThrough(points.map(([at, price]) => ({ at, price })), makeRng(1), 0)
  const candles = closes.map((close, i) => {
    const open = i === 0 ? close : closes[i - 1]
    return { time: i, open, close, high: Math.max(open, close) + 0.3, low: Math.min(open, close) - 0.3 }
  })
  for (const [at, jump] of gaps) {
    for (const c of candles.slice(at)) Object.assign(c, { open: c.open + jump, close: c.close + jump, high: c.high + jump, low: c.low + jump })
  }
  return candles
}

// The same shape upside down (a double bottom becomes a double top).
const mirror = (points: [number, number][]): [number, number][] => points.map(([i, p]) => [i, 200 - p])
const mirrorGaps = (gaps: [number, number][]): [number, number][] => gaps.map(([i, jump]) => [i, -jump])

const names = (candles: Candle[]) => findChartPatterns(candles).map((m) => m.pattern.name)

const SHAPES: [string, [number, number][]][] = [
  ['Double bottom', [[0, 130], [15, 100], [23, 115], [31, 100.5], [36, 108]]],
  ['Triple bottom', [[0, 140], [12, 100], [18, 112], [24, 100.3], [30, 112], [36, 100.2], [40, 107]]],
  ['Inverse head and shoulders', [[0, 125], [10, 100], [16, 110], [22, 92], [28, 110.5], [34, 100.5], [40, 112]]],
  ['Ascending triangle', [[0, 90], [10, 110], [16, 96], [22, 110], [28, 103], [34, 110], [38, 106]]],
  ['Symmetrical triangle', [[0, 105], [10, 120], [16, 90], [22, 114], [28, 97], [34, 109], [38, 104]]],
  ['Rising wedge', [[0, 96], [10, 110], [16, 104], [22, 116], [28, 112], [34, 119], [40, 113.5]]],
  ['Ascending channel', [[0, 100], [10, 112], [16, 106], [22, 118], [28, 112], [34, 124], [38, 118]]],
  ['Horizontal channel', [[0, 106], [8, 110], [16, 100.2], [24, 110.3], [32, 100.1], [40, 109.8], [44, 104]]],
  ['Bull flag', [[0, 98], [20, 100], [28, 125], [31, 120], [34, 123], [37, 118], [40, 121], [43, 117], [44, 122]]],
  ['Bullish pennant', [[0, 98], [18, 100], [26, 126], [29, 114], [32, 124], [35, 116.5], [38, 122], [41, 118], [44, 120.5], [46, 119.5], [47, 120.2]]],
  ['Cup and handle', [[0, 120], [4, 121], [10, 110], [16, 103], [22, 101], [28, 103], [34, 110], [40, 120.5], [44, 116], [46, 118]]],
  ['Higher highs and higher lows', [[0, 100], [6, 108], [10, 104], [16, 112], [20, 108], [26, 116], [30, 112], [35, 119]]],
  ['Support level', [[0, 110], [8, 100], [16, 110], [24, 100.3], [32, 110], [40, 101.5], [42, 101]]],
  ['Breakout', [[0, 100], [8, 110], [16, 100], [24, 110.2], [32, 101], [40, 109.8], [44, 106], [47, 109], [48, 113]]],
  ['False breakdown', [[0, 110], [8, 100], [16, 110], [24, 100.2], [32, 109], [40, 101], [44, 98], [45, 97.5], [46, 101.5]]],
  ['Rounding bottom', [[0, 124], [6, 114], [12, 106], [18, 101.5], [24, 100], [30, 101.5], [36, 106], [42, 113], [46, 117]]],
  ['V-bottom', [[0, 118], [16, 122], [24, 100], [31, 117], [33, 116]]],
  ['Diamond bottom', [[0, 128], [8, 100], [14, 112], [21, 97], [28, 119], [35, 92], [42, 110], [48, 100], [53, 108], [56, 104]]],
  ['Broadening formation', [[0, 105], [6, 110], [12, 100], [18, 113], [24, 97], [30, 116], [36, 94], [40, 104]]],
  ['Descending broadening wedge', [[0, 122], [6, 120], [12, 112], [18, 118], [24, 104], [30, 116], [36, 96], [40, 104]]],
  ['Bullish rectangle', [[0, 90], [14, 108], [20, 101], [26, 108.2], [32, 101.2], [38, 108], [44, 104]]],
  ['Rising trendline', [[0, 98], [6, 108], [10, 103], [17, 114], [22, 107], [28, 117], [34, 111], [40, 121], [43, 117]]],
  ['Bullish change of character', [[0, 118], [5, 124], [11, 110], [17, 118], [23, 104], [30, 121]]],
  ['Volatility squeeze', [[0, 100], [6, 112], [12, 100], [18, 112], [24, 100], [30, 112], [36, 104], [38, 106], [46, 106]]],
  ['Downtrend line break', [[0, 112], [6, 122], [12, 106], [18, 118], [24, 103], [30, 114], [36, 100], [44, 112]]],
  ['Selling climax', [[0, 130], [30, 118], [37, 104], [38, 106]]],
  ['Bullish Fibonacci pullback', [[0, 100], [4, 99], [16, 115], [24, 106.5], [25, 107.5]]],
]

// Gap patterns: [name, points, gaps].
const GAP_SHAPES: [string, [number, number][], [number, number][]][] = [
  ['Island bottom', [[0, 120], [20, 104], [26, 103], [33, 106]], [[21, -4], [26, 5]]],
  ['Exhaustion gap down', [[0, 130], [24, 104], [26, 103], [32, 110]], [[25, -4]]],
  ['Breakaway gap up', [[0, 95], [8, 100], [12, 103], [16, 100], [20, 103], [24, 100.5], [28, 102.5], [30, 103.5], [34, 106]], [[31, 3]]],
  ['Runaway gap up', [[0, 90], [30, 120], [36, 127]], [[31, 3]]],
]

// Each bullish shape, flipped upside down, should be found as its bearish twin.
const TWINS: Record<string, string> = {
  'Double bottom': 'Double top',
  'Triple bottom': 'Triple top',
  'Inverse head and shoulders': 'Head and shoulders',
  'Ascending triangle': 'Descending triangle',
  'Symmetrical triangle': 'Symmetrical triangle',
  'Rising wedge': 'Falling wedge',
  'Ascending channel': 'Descending channel',
  'Horizontal channel': 'Horizontal channel',
  'Bull flag': 'Bear flag',
  'Bullish pennant': 'Bearish pennant',
  'Cup and handle': 'Inverted cup and handle',
  'Higher highs and higher lows': 'Lower highs and lower lows',
  'Support level': 'Resistance level',
  Breakout: 'Breakdown',
  'False breakdown': 'False breakout',
  'Rounding bottom': 'Rounding top',
  'V-bottom': 'V-top',
  'Diamond bottom': 'Diamond top',
  'Broadening formation': 'Broadening formation',
  'Descending broadening wedge': 'Ascending broadening wedge',
  'Bullish rectangle': 'Bearish rectangle',
  'Rising trendline': 'Falling trendline',
  'Bullish change of character': 'Bearish change of character',
  'Volatility squeeze': 'Volatility squeeze',
  'Island bottom': 'Island top',
  'Exhaustion gap down': 'Exhaustion gap up',
  'Breakaway gap up': 'Breakaway gap down',
  'Runaway gap up': 'Runaway gap down',
  'Downtrend line break': 'Uptrend line break',
  'Selling climax': 'Buying climax',
  'Bullish Fibonacci pullback': 'Bearish Fibonacci pullback',
}

describe('findChartPatterns on hand-drawn shapes', () => {
  for (const [name, points] of SHAPES) {
    it(`finds a ${name.toLowerCase()}`, () => expect(names(shape(points))).toContain(name))
    it(`finds its upside-down twin (${TWINS[name].toLowerCase()})`, () => expect(names(shape(mirror(points)))).toContain(TWINS[name]))
  }

  for (const [name, points, gaps] of GAP_SHAPES) {
    it(`finds a ${name.toLowerCase()}`, () => expect(names(shape(points, gaps))).toContain(name))
    it(`finds its upside-down twin (${TWINS[name].toLowerCase()})`, () =>
      expect(names(shape(mirror(points), mirrorGaps(gaps)))).toContain(TWINS[name]))
  }

  it('tells a rounded bottom from a V', () => {
    const v = names(shape([[0, 118], [16, 122], [24, 100], [31, 117], [33, 116]]))
    expect(v).toContain('V-bottom')
    expect(v).not.toContain('Rounding bottom')
    const round = names(shape([[0, 124], [6, 114], [12, 106], [18, 101.5], [24, 100], [30, 101.5], [36, 106], [42, 113], [46, 117]]))
    expect(round).not.toContain('V-bottom')
  })

  it('calls a flat range after a rally a rectangle, not just a channel', () => {
    expect(names(shape([[0, 90], [14, 108], [20, 101], [26, 108.2], [32, 101.2], [38, 108], [44, 104]]))).not.toContain('Horizontal channel')
  })

  // A falling channel, then price leaves through the top.
  const falling: [number, number][] = [[0, 140], [6, 128], [12, 134], [18, 120], [24, 126], [30, 112]]

  it('stops a channel where price breaks out of it', () => {
    const candles = shape([...falling, [40, 134]])
    const channel = findChartPatterns(candles).find((m) => m.pattern.key === 'descendingChannel')!
    expect(channel).toBeDefined()
    expect(channel.bias).toBe('bullish')
    const [upper, lower] = channel.shapes
    if (upper.kind !== 'line' || lower.kind !== 'line') throw new Error('a channel is two lines')
    const at = upper.to.index
    expect(at).toBeLessThan(candles.length - 1)
    expect(lower.to.index).toBe(at)
    // That candle is the first to close above the top line.
    const top = (i: number) => upper.from.price + ((upper.to.price - upper.from.price) * (i - upper.from.index)) / (upper.to.index - upper.from.index)
    expect(candles[at].close).toBeGreaterThan(top(at))
    expect(candles[at - 1].close).toBeLessThan(top(at - 1) + 1)
  })

  it('forgets a channel price left weeks ago', () => {
    expect(names(shape([...falling, [40, 134], [58, 150]]))).not.toContain('Descending channel')
  })

  it('does not call an ordinary pullback in a channel a climax', () => {
    expect(names(shape(SHAPES[6][1]))).not.toContain('Buying climax')
  })

  it('does not see a head and shoulders in a plain uptrend', () => {
    expect(names(shape([[0, 100], [40, 140]]))).not.toContain('Head and shoulders')
  })
})

// The two lines of a triangle, wedge, or channel the way you'd see them: how many
// degrees each one tilts with the chart drawn as a square, and how much of the
// gap between them is left at the narrow end.
function looks(m: ChartPatternMatch, candles: Candle[]) {
  const [upper, lower] = m.shapes
  if (upper.kind !== 'line' || lower.kind !== 'line') throw new Error('it takes two lines')
  const height = Math.max(...candles.map((c) => c.high)) - Math.min(...candles.map((c) => c.low))
  const tilt = ({ from, to }: typeof upper) => (Math.atan2((to.price - from.price) / height, (to.index - from.index) / candles.length) * 180) / Math.PI
  const at = (l: typeof upper, i: number) => l.from.price + ((l.to.price - l.from.price) * (i - l.from.index)) / (l.to.index - l.from.index)
  const [from, to] = [Math.min(upper.from.index, lower.from.index), upper.to.index]
  const gaps = [at(upper, from) - at(lower, from), at(upper, to) - at(lower, to)]
  return { top: Math.round(tilt(upper)), bottom: Math.round(tilt(lower)), left: Math.min(...gaps) / Math.max(...gaps) }
}

const realFiles = import.meta.glob<{ default: RealData }>('../data/historicalCharts.json', { eager: true })
const realWindows = Object.values(realFiles)[0]?.default.windows ?? []

describe('naming two lines', () => {
  const FITS: Record<string, (look: ReturnType<typeof looks>) => boolean> = {
    ascendingTriangle: ({ top, bottom }) => Math.abs(top) <= 12 && bottom > 0, // a flat ceiling
    descendingTriangle: ({ top, bottom }) => Math.abs(bottom) <= 12 && top < 0, // a flat floor
    symmetricalTriangle: ({ top, bottom }) => top < 0 && bottom > 0 && Math.min(-top, bottom) > Math.max(-top, bottom) / 4,
    risingWedge: ({ top, bottom, left }) => top >= 10 && bottom > top && left < 0.75,
    fallingWedge: ({ top, bottom, left }) => bottom <= -10 && top < bottom && left < 0.75,
    ascendingChannel: ({ top, bottom, left }) => top > 0 && bottom > 0 && Math.abs(top - bottom) <= 16 && left > 0.4,
    descendingChannel: ({ top, bottom, left }) => top < 0 && bottom < 0 && Math.abs(top - bottom) <= 16 && left > 0.4,
    horizontalChannel: ({ top, bottom }) => Math.abs(top) < 20 && Math.abs(bottom) < 20 && Math.abs(top - bottom) <= 16,
  }

  // Real charts are where it matters: a ceiling that slips a little every day
  // looks flat day by day, but nobody would call it flat after two months.
  it.skipIf(realWindows.length === 0)('fits how they look on every real chart', () => {
    const wrong: string[] = []
    let seen = 0
    for (const w of realWindows) {
      const candles = w.bars.slice(0, 60).map(([open, high, low, close], time) => ({ time, open, high, low, close }))
      for (const m of findChartPatterns(candles)) {
        const fits = FITS[m.pattern.key]
        if (!fits) continue
        seen++
        const look = looks(m, candles)
        if (!fits(look)) wrong.push(`${w.ticker} ${w.decision} ${m.pattern.name} ${JSON.stringify(look)}`)
      }
    }
    expect(seen).toBeGreaterThan(40)
    expect(wrong).toEqual([])
  })

  const near = (points: [number, number][], key: string) => findChartPatterns(shape(points)).find((m) => m.pattern.key === key)?.near
  // Lows that climb 10 in 24 days, under a ceiling that slips by `slip` meanwhile.
  const triangle = (slip: number): [number, number][] => [[0, 106], [10, 110], [16, 94], [22, 110 - slip / 2], [28, 99], [34, 110 - slip], [36, 109 - slip]]

  it('says which other names would be fair', () => {
    expect(near(triangle(0), 'ascendingTriangle')).toEqual([])
    expect(near(triangle(1.6), 'ascendingTriangle')).toEqual(['symmetricalTriangle'])
    expect(near(triangle(3), 'symmetricalTriangle')).toEqual(['ascendingTriangle'])
    expect(near(triangle(6), 'symmetricalTriangle')).toEqual([])
  })

  it('does the same upside down', () => {
    expect(near(mirror(triangle(1.6)), 'descendingTriangle')).toEqual(['symmetricalTriangle'])
    expect(near(mirror(triangle(3)), 'symmetricalTriangle')).toEqual(['descendingTriangle'])
  })

  it('has no doubts about the textbook shapes', () => {
    for (const name of ['Ascending triangle', 'Symmetrical triangle', 'Ascending channel', 'Horizontal channel']) {
      const m = findChartPatterns(shape(SHAPES.find(([n]) => n === name)![1])).find((x) => x.pattern.name === name)!
      expect(m.near, name).toEqual([])
    }
  })
})

describe('pickChartPatterns', () => {
  it('keeps one pattern per family and drops repeats', () => {
    const picked = pickChartPatterns(findChartPatterns(shape(SHAPES[6][1]))) // ascending channel
    const families = picked.map((m) => m.pattern.family)
    expect(new Set(families).size).toBe(families.length)
    expect(families).not.toContain('structure') // the channel already shows the trend
  })
})

// The generator knows which pattern it built, so it can grade the scanner.
describe('findChartPatterns on generated charts', () => {
  // Once a triangle's two lines have met, there's no triangle left to break out of.
  it('never draws a triangle, wedge, or channel past where its lines meet', () => {
    let seen = 0
    for (let seed = 1; seed <= 240; seed++) {
      const { candles } = generateCard(1, 9000 + seed, seed % 2 ? 'medium' : 'hard')
      const last = candles.length - 1
      for (const m of findChartPatterns(candles)) {
        const [upper, lower] = m.shapes
        if (!/triangle|wedge|channel|rectangle|broadening/i.test(m.pattern.name) || upper.kind !== 'line' || lower.kind !== 'line') continue
        seen++
        expect(upper.to.price, `${m.pattern.name}, seed ${9000 + seed}`).toBeGreaterThan(lower.to.price)
        // Lines that stop early stop at the breakout, and price is still out.
        expect(upper.to.index).toBe(lower.to.index)
        if (upper.to.index < last) {
          const { close } = candles[last]
          expect(close > upper.to.price || close < lower.to.price, `${m.pattern.name}, seed ${9000 + seed}`).toBe(true)
        }
      }
    }
    expect(seen).toBeGreaterThan(50)
  })

  const EXPECTED = SCANNER_MATCHES

  const recall = (difficulty: 'easy' | 'medium' | 'hard') => {
    const hits: Record<string, [number, number]> = {}
    for (let i = 0; i < 1200; i++) {
      const card = generateCard(i + 1, i * 7919 + 17, difficulty)
      const expected = EXPECTED[card.setup.key]
      if (!expected) continue
      const matches = findChartPatterns(card.candles)
      const hit = matches.some((m) => expected.includes(m.pattern.key) && (m.bias === card.setup.bias || m.bias === 'neutral'))
      const [h, n] = hits[card.setup.key] ?? [0, 0]
      hits[card.setup.key] = [h + (hit ? 1 : 0), n + 1]
    }
    return Object.fromEntries(Object.entries(hits).map(([k, [h, n]]) => [k, Math.round((h / n) * 100)]))
  }

  it('recognises what the generator built on medium cards', () => {
    const scores = recall('medium')
    console.log('medium recall %', scores)
    for (const score of Object.values(scores)) expect(score).toBeGreaterThanOrEqual(60)
  })

  it('does a bit worse on hard cards, as it should', () => {
    const scores = recall('hard')
    console.log('hard recall %', scores)
    const average = Object.values(scores).reduce((a, b) => a + b, 0) / Object.values(scores).length
    expect(average).toBeGreaterThanOrEqual(50)
  })
})
