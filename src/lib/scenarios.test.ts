import { describe, expect, it } from 'vitest'
import { LIBRARY, entryByKey, findEntry } from './library'
import { gradeLines, lineMatches, makeRealScenario, makeScenario, realChoices, rightCall, scoreScenario, trendOf } from './scenarios'
import { generateCard } from './generator'
import type { RealData, RealWindow } from './realCards'
import { findCandlePatterns } from './candlePatterns'
import { findChartPatterns } from './chartPatterns'

describe('scenarios', () => {
  it('builds one about every pattern in the library', () => {
    for (const e of LIBRARY) {
      const s = makeScenario(e.key, 17)
      expect(s.focus, e.key).toBe(e.key)
      if (e.kind === 'chart') {
        expect(s.pattern?.key, e.key).toBe(e.key)
      } else {
        expect(s.candle?.key, e.key).toBe(e.key)
        expect(findCandlePatterns(s.candles, [s.candle!.to]).map((m) => m.pattern.key)).toContain(e.key)
      }
    }
  })

  it('offers four different choices with exactly one the detectors back', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = makeScenario(null, seed)
      if (s.pattern) {
        expect(new Set(s.pattern.options).size).toBe(4)
        expect(s.pattern.options).toContain(s.pattern.key)
        const scanned = findChartPatterns(s.candles).map((m) => m.pattern.key)
        expect(s.pattern.options.filter((k) => k !== s.pattern!.key && scanned.includes(k))).toEqual([])
      }
      if (s.candle) {
        expect(new Set(s.candle.options).size).toBe(4)
        const there = findCandlePatterns(s.candles, [s.candle.to]).map((m) => m.pattern.key)
        expect(s.candle.options.filter((k) => k !== s.candle!.key && there.includes(k))).toEqual([])
      }
    }
  })

  it('usually has lines to draw and a trend to call', () => {
    const many = Array.from({ length: 60 }, (_, i) => makeScenario(null, i + 100))
    expect(many.filter((s) => s.lines.length > 0).length).toBeGreaterThan(45)
    expect(many.filter((s) => s.trend !== null).length).toBeGreaterThan(30)
  })

  it('knows where to write the pattern name on every chart pattern scenario', () => {
    for (const e of LIBRARY.filter((x) => x.kind === 'chart')) {
      const s = makeScenario(e.key, 21)
      expect(s.tag, e.key).not.toBeNull()
      expect(s.tag!.text).toBe(e.name)
      expect(s.tag!.at.index).toBeGreaterThanOrEqual(0)
      expect(s.tag!.at.index).toBeLessThan(s.candles.length)
    }
  })

  it('grades drawn lines against the key lines', () => {
    const s = makeScenario('doubleBottom', 5)
    expect(s.lines.length).toBeGreaterThan(0)
    const perfect = gradeLines(s, s.lines)
    expect(perfect.share).toBe(1)
    expect(perfect.stray).toHaveLength(0)
    const far = gradeLines(s, [{ kind: 'level', price: Math.max(...s.candles.map((c) => c.high)) * 3 }])
    expect(far.share).toBe(0)
    expect(far.stray).toHaveLength(1)
    expect(lineMatches({ kind: 'level', price: 100 }, { kind: 'level', price: 100.2 }, 1, 50)).toBe(true)
  })

  it('scores a perfect read as 1', () => {
    const s = makeScenario('headAndShoulders', 9)
    const score = scoreScenario(s, { trend: s.trend ?? undefined, pattern: s.pattern?.key, lines: s.lines, candle: s.candle?.key, call: rightCall(s.bias) })
    expect(score.total).toBe(1)
    expect(scoreScenario(s, {}).total).toBe(0)
  })

  it('reads the trend the way you would, and only when it’s clear', () => {
    // A chart that goes through these prices, evenly spaced.
    const through = (...stops: number[]) =>
      Array.from({ length: 60 }, (_, i) => {
        const at = (i / 59) * (stops.length - 1)
        const k = Math.min(stops.length - 2, Math.floor(at))
        const close = stops[k] + (stops[k + 1] - stops[k]) * (at - k)
        return { time: i, open: close - 0.3, close, high: close + 0.6, low: close - 0.9 }
      })
    expect(trendOf(through(100, 150))).toBe('up')
    expect(trendOf(through(150, 120, 130, 100))).toBe('down')
    expect(trendOf(through(100, 120, 100, 120, 100, 120, 105))).toBe('sideways')
    // Up and all the way back, a deep V, and a climb that mostly came undone: anyone could argue.
    expect(trendOf(through(100, 150, 102))).toBeNull()
    expect(trendOf(through(150, 100, 148))).toBeNull()
    expect(trendOf(through(100, 150, 115))).toBeNull()
  })

  it('never calls a trend that the two sides of the chart disagree with', () => {
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
    for (let seed = 1; seed <= 250; seed++) {
      const { trend, candles, name } = makeScenario(null, seed)
      const height = Math.max(...candles.map((c) => c.high)) - Math.min(...candles.map((c) => c.low))
      const climbed = (mean(candles.slice(-3).map((c) => c.close)) - mean(candles.slice(0, 3).map((c) => c.close))) / height
      if (trend === 'up') expect(climbed, `${seed} ${name}`).toBeGreaterThan(0.3)
      if (trend === 'down') expect(climbed, `${seed} ${name}`).toBeLessThan(-0.3)
      if (trend === 'sideways') expect(Math.abs(climbed), `${seed} ${name}`).toBeLessThan(0.3)
    }
  })
})

describe('what a chart is about', () => {
  // A falling channel can hold one "higher low", but it doesn't teach an uptrend.
  it('practices a pattern on charts named after it, not ones that happen to contain it', () => {
    for (let seed = 1; seed <= 12; seed++) {
      expect(makeScenario('higherHighsHigherLows', seed).name).toBe('Pullback in an uptrend')
      expect(makeScenario('lowerHighsLowerLows', seed).name).toBe('Bounce in a downtrend')
      expect(makeScenario('supportLevel', seed).name).toBe('Support bounce')
      expect(['Range breakout', 'Breakout retest']).toContain(makeScenario('breakout', seed).name)
    }
  })

  it('asks for the pattern the chart is named after', () => {
    const asks: Record<string, string> = {
      'False breakdown': 'falseBreakdown', 'False breakout': 'falseBreakout', 'Descending channel breakout': 'descendingChannel',
      'Range breakout': 'breakout', 'Breakdown retest': 'breakdown', 'High and tight flag': 'bullFlag',
    }
    const seen = new Set<string>()
    for (let seed = 1; seed <= 600; seed++) {
      const s = makeScenario(null, seed)
      if (!asks[s.name]) continue
      expect(s.pattern?.key, s.name).toBe(asks[s.name])
      seen.add(s.name)
    }
    expect(seen.size).toBe(Object.keys(asks).length)
  })
})

describe('the key lines to draw', () => {
  it("never asks you to trace price's own swings", () => {
    for (const key of ['vTop', 'vBottom']) {
      for (let seed = 1; seed < 5; seed++) expect(makeScenario(key, seed).lines, `${key}, seed ${seed}`).toHaveLength(0)
    }
    // Four at most: the edges of a diamond.
    for (let seed = 1; seed <= 200; seed++) expect(makeScenario(null, seed).lines.length).toBeLessThanOrEqual(4)
  })
})

describe('real-world scenarios', () => {
  // Stand-ins for real price history (the real file isn't in the repo): generated
  // charts packed the way the fetch script saves real ones, with volume.
  const windows: RealWindow[] = []
  for (let seed = 900; windows.length < 12; seed += 31) {
    const card = generateCard(1, seed, 'medium')
    if (card.candles.length < 60 || card.future.length < 30) continue
    const i = windows.length
    const bars = [...card.candles.slice(-60), ...card.future.slice(0, 30)].map((c) => [c.open, c.high, c.low, c.close, 1_000_000 + i])
    windows.push({ ticker: `T${i}`, name: `Test ${i}`, from: '2021-01-04', decision: '2021-03-31', to: '2021-05-12', famous: i === 0, bars })
  }

  it('reads a real chart with the scanner, and says which stock it was', () => {
    const s = makeRealScenario(windows, null, 7, 0)!
    expect(s).not.toBeNull()
    expect(s.real?.ticker).toMatch(/^T\d+$/)
    expect(s.candles).toHaveLength(60)
    expect(s.future).toHaveLength(30)
    expect(s.pattern).not.toBeNull() // only charts with a pattern to name are used
    expect(s.realVolume).toBe(true)
    expect(s.volume).toHaveLength(90)
  })

  it("doesn't repeat a chart in a run until it has used them all", () => {
    const fits = realChoices(windows, null).length
    const seen = Array.from({ length: fits }, (_, n) => makeRealScenario(windows, null, 11, n)!.real!.ticker)
    expect(new Set(seen).size).toBe(fits)
  })

  it('only uses charts where the scanner found the pattern being practiced', () => {
    const key = realChoices(windows, null)[0].patterns[0]
    for (let n = 0; n < 4; n++) expect(makeRealScenario(windows, key, 3, n)!.pattern?.key).toBe(key)
  })

  // The scanner often finds two or three patterns on a real chart. Drawing them
  // all buries the one you were asked about.
  it('marks up only the pattern it asks about', () => {
    const many = realChoices(windows, null).filter((e) => e.card.setup.chartFindings.length > 1)
    expect(many.length).toBeGreaterThan(0)
    for (let n = 0; n < realChoices(windows, null).length; n++) {
      const s = makeRealScenario(windows, null, 5, n)!
      const entry = realChoices(windows, null).find((e) => e.window.ticker === s.real!.ticker)!
      const asked = entry.card.setup.chartFindings.find((f) => findEntry(f.name)?.key === s.pattern!.key)!
      expect(s.shapes.filter((sh) => sh.kind !== 'candles')).toEqual(asked.shapes)
      expect(s.name).toBe(asked.name)
    }
  })

  // "Is that ceiling flat, or slipping a little?" If both answers are fair, only
  // one of them can be on the list.
  it('never offers a second name that fits', () => {
    const real = Object.values(import.meta.glob<{ default: RealData }>('../data/historicalCharts.json', { eager: true }))[0]?.default.windows ?? []
    const made = [...windows, ...real]
    let close = 0
    for (let n = 0; n < realChoices(made, null).length; n++) {
      const s = makeRealScenario(made, null, 9, n)!
      const { near } = findChartPatterns(s.candles).find((m) => m.pattern.key === s.pattern!.key)!
      close += near.length
      expect(s.pattern!.options.filter((k) => near.includes(k)), `${s.real!.ticker} ${s.real!.decision}`).toEqual([])
    }
    expect(close).toBeGreaterThan(0)
  })

  it("doesn't mark a line wrong when it belongs to another pattern on the chart", () => {
    let checked = 0
    for (let n = 0; n < realChoices(windows, null).length; n++) {
      const s = makeRealScenario(windows, null, 5, n)!
      if (!s.lines.length) continue
      for (const line of s.otherLines) {
        if (s.lines.some((l) => lineMatches(line, l, s.atr, s.candles.length - 1))) continue // it's an asked-for line too
        const graded = gradeLines(s, [line])
        expect(graded.stray).toHaveLength(0)
        expect(graded.others).toBe(1)
        expect(graded.share).toBe(0) // it isn't one of the lines asked for, either
        checked++
      }
    }
    expect(checked).toBeGreaterThan(0)
  })

  // A falling channel is taught as bearish, but a break out of its top is a buy.
  // The lesson has to say why, and it has to be true.
  it('says so when price broke out of the pattern the other way', () => {
    const breakouts: RealWindow[] = []
    for (let seed = 40; breakouts.length < 8; seed++) {
      const card = generateCard(1, seed, 'medium', { key: 'channel', bias: seed % 2 ? 'bullish' : 'bearish' })
      const i = breakouts.length
      if (card.candles.length < 60) continue
      const bars = [...card.candles.slice(-60), ...card.future.slice(0, 30)].map((c) => [c.open, c.high, c.low, c.close, 1000])
      breakouts.push({ ticker: `B${i}`, name: `Break ${i}`, from: '2021-01-04', decision: '2021-03-31', to: '2021-05-12', bars })
    }
    let against = 0
    for (let n = 0; n < realChoices(breakouts, null).length; n++) {
      const s = makeRealScenario(breakouts, null, 3, n)!
      const usual = entryByKey(s.pattern!.key)!.bias
      if (usual === 'neutral' || usual === s.bias) {
        expect(s.broke).toBeNull()
        continue
      }
      against++
      expect(s.broke).toBe(s.bias === 'bullish' ? 'above' : 'below')
      expect(s.story).toContain(`price broke ${s.broke} it`)
      const edges = s.shapes.flatMap((sh) => (sh.kind === 'line' ? [sh.to.price] : []))
      const { close } = s.candles[s.candles.length - 1]
      expect(s.broke === 'above' ? close > Math.max(...edges) : close < Math.min(...edges)).toBe(true)
    }
    expect(against).toBeGreaterThan(2)
  })

  it("never practices a pattern on a chart that reads the other way", () => {
    for (const e of LIBRARY.filter((x) => x.kind === 'chart')) {
      for (const { card } of realChoices(windows, e.key)) {
        const own = card.setup.chartFindings.find((f) => findEntry(f.name)?.key === e.key)!
        expect(['neutral', card.setup.bias], `${e.key} on a ${card.setup.bias} chart`).toContain(own.bias)
      }
    }
    for (const e of LIBRARY.filter((x) => x.kind === 'candle')) {
      for (const { card } of realChoices(windows, e.key)) expect(['neutral', card.setup.bias], `${e.key} on a ${card.setup.bias} chart`).toContain(e.bias)
    }
  })
})
