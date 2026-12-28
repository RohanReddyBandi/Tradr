import { describe, expect, it } from 'vitest'
import { findChartPatterns } from './chartPatterns'
import { chartExample } from './examples'
import { entryByKey, LIBRARY } from './library'
import { detect, examplesOf, lookAlikes, nonExamples, twinOf } from './patternStudy'
import { howToTrade, SPOT } from './spotting'

describe('studying a pattern', () => {
  it('has a spotting checklist for every pattern', () => {
    for (const e of LIBRARY) expect(SPOT[e.key]?.length, e.key).toBeGreaterThanOrEqual(3)
  })

  it('says what each pattern points to, not just bullish or bearish (its tag says that)', () => {
    for (const e of LIBRARY) expect(e.signals.toLowerCase(), e.key).not.toBe(e.bias)
  })

  it('pairs patterns with their upside-down twins', () => {
    expect(twinOf('doubleBottom')).toBe('doubleTop')
    expect(twinOf('doubleTop')).toBe('doubleBottom')
    expect(twinOf('hammer')).toBe('shootingStar')
    expect(twinOf('doji')).toBeNull()
    expect(lookAlikes('headAndShoulders')).toContain('tripleTop')
  })

  it('draws real examples of every pattern', () => {
    for (const e of LIBRARY) {
      const examples = examplesOf(e.key, 7)
      expect(examples.length, e.key).toBe(3)
      for (const x of examples) expect(detect(x.candles, e.kind), e.key).toContain(e.key)
    }
  })

  it('never teaches with a chart that could pass for something else', () => {
    const charts = LIBRARY.filter((e) => e.kind === 'chart')
    const doubts = charts.flatMap((e) =>
      [chartExample(e.key)!, ...examplesOf(e.key, 7), ...examplesOf(e.key, 23)].flatMap((x) => {
        const match = findChartPatterns(x.candles).find((m) => m.pattern.key === e.key)
        // A rectangle is a horizontal channel too, by definition.
        const near = match?.near.filter((k) => !(e.key.endsWith('Rectangle') && k === 'horizontalChannel'))
        return near?.length === 0 ? [] : [`${e.key}: ${near ?? 'not seen'}`]
      }),
    )
    expect(doubts).toEqual([])
  })

  it('finds look-alikes for every pattern that nobody could fairly call it', () => {
    const thin: string[] = []
    for (const e of LIBRARY) {
      const misses = nonExamples(e.key, 11)
      for (const m of misses) expect(detect(m.candles, e.kind), `${e.key}: ${m.note}`).not.toContain(e.key)
      if (misses.length < 2) thin.push(`${e.key}:${misses.length}`)
    }
    expect(thin).toEqual([])
  })
})

describe('how to trade it', () => {
  const adviceFor = (key: string) => howToTrade(entryByKey(key)!)
  const mentions = (words: string) => LIBRARY.filter((e) => howToTrade(e).includes(words)).map((e) => e.key)

  it('has a side and a stop for every pattern', () => {
    for (const e of LIBRARY) {
      const advice = howToTrade(e)
      expect(advice, e.key).toMatch(e.key === 'broadeningFormation' ? /leave it alone/ : /\bstop\b/)
      if (e.bias !== 'neutral') {
        const [says, never] = e.bias === 'bullish' ? [/\bbuy\b/i, /\bsell\b/i] : [/\bsell\b/i, /\bbuy\b/i]
        expect(advice, e.key).toMatch(says)
        expect(advice, e.key).not.toMatch(never)
      }
    }
  })

  it('only talks about parts the pattern has', () => {
    expect(mentions('the neckline')).toEqual(['doubleBottom', 'doubleTop', 'tripleBottom', 'tripleTop', 'inverseHeadAndShoulders', 'headAndShoulders'])
    expect(mentions('the opposite line')).toEqual(['ascendingChannel', 'descendingChannel'])
    expect(mentions('the pole')).toEqual(['bullFlag', 'bearFlag', 'bullishPennant', 'bearishPennant'])
  })

  it('knows which gaps are meant to fill', () => {
    expect(adviceFor('breakawayGapUp')).toMatch(/while the gap holds/)
    expect(adviceFor('exhaustionGapDown')).toMatch(/for the gap to be filled/)
  })

  it('tells reversal candles from continuation ones', () => {
    expect(adviceFor('hammer')).toMatch(/next candle to confirm/)
    expect(adviceFor('morningStar')).toMatch(/third candle is the confirmation/)
    expect(adviceFor('risingThreeMethods')).toMatch(/trend is carrying on/)
  })
})

describe('play it out', () => {
  it('moves the way the pattern leans, and reaches a given target', async () => {
    const { followThrough } = await import('./patternStudy')
    const { chartExample } = await import('./examples')
    const example = chartExample('doubleBottom')!
    const last = example.candles[example.candles.length - 1].close
    expect(followThrough(example, 'bullish').at(-1)!.close).toBeGreaterThan(last)
    expect(followThrough(example, 'bearish').at(-1)!.close).toBeLessThan(last)
    const goal = last * 1.2
    expect(followThrough(example, 'bullish', 5, goal).at(-1)!.close).toBeGreaterThan(goal * 0.98)
  })
})
