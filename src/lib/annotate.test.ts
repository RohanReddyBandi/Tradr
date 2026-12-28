import { describe, expect, it } from 'vitest'
import { annotate, illustrativeVolume, measureOf, targetNote } from './annotate'
import { chartExample } from './examples'
import { LIBRARY, entryByKey } from './library'
import { drawPattern } from './patternStudy'
import { makeRng } from './random'
import { makeScenario } from './scenarios'
import { howToTrade } from './spotting'

describe('annotate', () => {
  it('labels a double bottom the textbook way', () => {
    const ex = chartExample('doubleBottom')!
    const { notes, target, breakout } = annotate(ex.shapes, ex.candles, 'bullish', { arrow: true, measure: measureOf('doubleBottom') })
    const roles = notes.flatMap((n) => (n.kind === 'hline' ? [n.role] : []))
    expect(roles).toContain('support')
    expect(roles).toContain('neckline')
    expect(notes.filter((n) => n.kind === 'marker').map((n) => (n.kind === 'marker' ? n.n : 0))).toEqual([1, 2])
    // The target is the neckline plus the pattern's height.
    expect(breakout).not.toBeNull()
    expect(target!).toBeGreaterThan(breakout!)
    expect(notes.some((n) => n.kind === 'arrow' && n.dir === 'up')).toBe(true)
  })

  it('numbers the swings only when there’s more than one to count', () => {
    for (const { key, bias } of LIBRARY.filter((e) => e.kind === 'chart')) {
      const ex = chartExample(key)!
      const dots = annotate(ex.shapes, ex.candles, bias).notes.filter((n) => n.kind === 'marker')
      expect(dots.map((d) => d.n), key).toEqual(dots.length === 1 ? [undefined] : dots.map((_, k) => k + 1))
      for (const d of dots) expect(d.n ?? d.caption, `a dot that says nothing on ${key}`).toBeTruthy()
    }
  })

  it('aims a bearish target down', () => {
    const ex = chartExample('headAndShoulders')!
    const { target } = annotate(ex.shapes, ex.candles, 'bearish', { measure: measureOf('headAndShoulders') })
    expect(target!).toBeLessThan(ex.candles[ex.candles.length - 1].close)
  })

  it('draws no target or arrow unless asked, or for a neutral read', () => {
    const ex = chartExample('horizontalChannel')!
    const measure = measureOf('horizontalChannel')
    expect(annotate(ex.shapes, ex.candles, 'neutral', { arrow: true, measure }).target).toBeNull()
    const plain = annotate(ex.shapes, ex.candles, 'bullish')
    expect(plain.target).toBeNull()
    expect(plain.notes.some((n) => n.kind === 'arrow')).toBe(false)
  })

  // The zigzag of an uptrend is price's own path. Coloring each leg as support
  // or resistance made it change style halfway.
  it('draws swings in one plain style, not as support and resistance', () => {
    for (const key of ['higherHighsHigherLows', 'lowerHighsLowerLows', 'vTop', 'vBottom', 'buyingClimax', 'sellingClimax', 'bullishFibPullback']) {
      for (let seed = 100; seed < 104; seed++) {
        const d = drawPattern(key, makeRng(seed))
        const roles = annotate(d.shapes, d.candles, entryByKey(key)!.bias).notes.flatMap((n) => (n.kind === 'line' ? [n.role] : []))
        expect(new Set(roles), `${key}, seed ${seed}`).toEqual(new Set(['trend']))
      }
    }
    // A diamond's edges do meet at its points, but they're still edges.
    const d = drawPattern('diamondTop', makeRng(100))
    expect(annotate(d.shapes, d.candles, 'bearish').notes.flatMap((n) => (n.kind === 'line' ? [n.role] : [])).sort()).toEqual(['resistance', 'resistance', 'support', 'support'])
  })

  it('draws the line a breakout breaks', () => {
    for (const [key, role] of [['breakout', 'resistance'], ['breakdown', 'support']]) {
      const d = drawPattern(key, makeRng(100))
      const line = annotate(d.shapes, d.candles, entryByKey(key)!.bias).notes.find((n) => n.kind === 'line')
      expect(line, key).toMatchObject({ role })
    }
  })

  it('makes one positive volume bar per candle', () => {
    const ex = chartExample('bullFlag')!
    const volume = illustrativeVolume(ex.candles)
    expect(volume).toHaveLength(ex.candles.length)
    expect(volume.every((v) => v > 0)).toBe(true)
  })
})

// Where a pattern's target goes: textbook rules, and never behind the price.
describe('measured moves', () => {
  const drawn = (key: string, seed = 100) => {
    const d = drawPattern(key, makeRng(seed))
    const bias = entryByKey(key)!.bias
    return { ...d, bias, ...annotate(d.shapes, d.candles, bias, { measure: measureOf(key) }) }
  }
  const lineValue = (s: { from: { index: number; price: number }; to: { index: number; price: number } }, i: number) =>
    s.from.price + ((s.to.price - s.from.price) * (i - s.from.index)) / (s.to.index - s.from.index)

  it('always puts the target ahead of price', () => {
    for (const e of LIBRARY.filter((x) => x.kind === 'chart' && x.bias !== 'neutral')) {
      for (let seed = 100; seed < 106; seed++) {
        const { candles, target, bias } = drawn(e.key, seed)
        if (target === null) continue
        const { close } = candles[candles.length - 1]
        expect(bias === 'bullish' ? target > close : target < close, `${e.key}, seed ${seed}`).toBe(true)
      }
    }
    for (let seed = 1; seed <= 150; seed++) {
      const s = makeScenario(null, seed)
      const { target } = annotate(s.shapes, s.candles, s.bias, { measure: measureOf(s.pattern?.key) })
      if (target === null) continue
      const { close } = s.candles[s.candles.length - 1]
      expect(s.bias === 'bullish' ? target > close : target < close, `${s.name}, seed ${seed}`).toBe(true)
    }
  })

  it('measures a wedge at its widest end, not where it pinches', () => {
    for (const key of ['fallingWedge', 'risingWedge']) {
      const { shapes, target, breakout } = drawn(key)
      const [a, b] = shapes.filter((s) => s.kind === 'line')
      const start = Math.max(a.from.index, b.from.index)
      const widest = Math.abs(lineValue(a, start) - lineValue(b, start))
      expect(Math.abs(target! - breakout!)).toBeCloseTo(widest, 5)
    }
  })

  it("uses a flag's pole", () => {
    const { shapes, target, breakout } = drawn('bullFlag')
    const pole = shapes.find((s) => s.kind === 'line' && /pole/i.test(s.label ?? ''))!
    expect(pole.kind === 'line' && target! - breakout!).toBeCloseTo(pole.kind === 'line' ? Math.abs(pole.to.price - pole.from.price) : 0, 5)
  })

  it('gives most of the classic patterns one', () => {
    const classic = ['doubleBottom', 'doubleTop', 'tripleBottom', 'headAndShoulders', 'inverseHeadAndShoulders', 'cupAndHandle', 'ascendingTriangle', 'descendingTriangle', 'risingWedge', 'fallingWedge', 'bullFlag', 'bearFlag', 'bullishRectangle', 'diamondTop', 'uptrendLineBreak']
    for (const key of classic) {
      const found = [100, 101, 102, 103, 104, 105].filter((seed) => drawn(key, seed).target !== null)
      expect(found.length, key).toBeGreaterThanOrEqual(5)
    }
  })

  it('says what it measures from the way the lesson does', () => {
    for (const e of LIBRARY) {
      const how = measureOf(e.key)
      if (!how || e.bias === 'neutral') continue
      const words = /breakdown|breakout/g
      const advice = new Set(howToTrade(e).match(words) ?? [])
      const note = targetNote(how, e.bias).match(words) ?? []
      for (const word of note) expect(advice.size === 0 || advice.has(word), `${e.key}: ${word}, not ${[...advice]}`).toBe(true)
    }
  })

  it('gives none to patterns without a textbook target', () => {
    for (const key of ['higherHighsHigherLows', 'lowerHighsLowerLows', 'islandTop', 'islandBottom', 'vTop', 'vBottom', 'buyingClimax', 'sellingClimax', 'supportLevel']) {
      expect(measureOf(key), key).toBeNull()
    }
    // A channel's usual trade is a bounce inside it, so it only gets one once price has left.
    expect(drawn('ascendingChannel').target).toBeNull()
  })
})
