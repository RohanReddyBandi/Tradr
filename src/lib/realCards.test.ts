import { describe, expect, it } from 'vitest'
import { drawRealCard, makeRealCard, readPaidOff, type RealData, type RealWindow } from './realCards'
import { analyze, findingsToDraw } from './analyze'
import { generateCard } from './generator'
import { defaultPlan } from './trade'
import { realChoices } from './scenarios'
import { inSentence } from './words'

// These tests run when the data file is there (`npm run fetch-charts` makes
// it). `eager` loads it right away.
const files = import.meta.glob<{ default: RealData }>('../data/historicalCharts.json', { eager: true })
const pool: RealWindow[] = Object.values(files)[0]?.default.windows ?? []
const hasData = pool.length > 0

describe.skipIf(!hasData)('the saved real charts', () => {
  it('has plenty of 90-day windows from many tickers', () => {
    expect(pool.length).toBeGreaterThanOrEqual(200)
    expect(new Set(pool.map((w) => w.ticker)).size).toBeGreaterThanOrEqual(40)
  })

  it('contains only sensible candles', () => {
    for (const w of pool) {
      expect(w.bars).toHaveLength(90)
      expect(w.from < w.decision && w.decision < w.to).toBe(true)
      for (const [open, high, low, close] of w.bars) {
        expect(low).toBeGreaterThanOrEqual(5)
        expect(high).toBeGreaterThanOrEqual(Math.max(open, close))
        expect(low).toBeLessThanOrEqual(Math.min(open, close))
      }
    }
  })
})

describe.skipIf(!hasData)('makeRealCard', () => {
  const cards = pool.map((w, i) => makeRealCard(w, i + 1))

  it('splits each window into 60 candles to read and 30 to replay', () => {
    for (const card of cards) {
      expect(card.candles).toHaveLength(60)
      expect(card.future).toHaveLength(30)
      expect(card.source).toBe('real')
      expect(card.real?.ticker).toBeTruthy()
    }
  })

  it('finds a clear lean on a good share of real charts, but not all of them', () => {
    const directional = cards.filter((c) => c.setup.bias !== 'neutral').length / cards.length
    console.log(`real charts with a clear read: ${Math.round(directional * 100)}%`)
    expect(directional).toBeGreaterThan(0.25)
    expect(directional).toBeLessThan(0.95)
  })

  // A flash crash leaves one long wick that squashes the rest of the chart, and
  // it can pass for a low that never was.
  it('never deals a chart with one freak wick in the part you read', () => {
    const freak = (w: RealWindow) => {
      const bars = w.bars.slice(0, 60)
      const usual = bars.reduce((sum, [, high, low]) => sum + high - low, 0) / bars.length
      return bars.some(([open, high, low, close], i) => {
        const around = [bars[i - 1], bars[i + 1]].filter(Boolean)
        return Math.min(open, close, ...around.map((b) => b[2])) - low > 3.5 * usual || high - Math.max(open, close, ...around.map((b) => b[1])) > 3.5 * usual
      })
    }
    const bad = new Set(pool.filter(freak).map((w) => `${w.ticker} ${w.decision}`))
    expect(bad.size).toBeGreaterThan(0)
    for (let n = 0; n < 400; n++) {
      const { real } = drawRealCard(pool, n)
      expect(bad).not.toContain(`${real!.ticker} ${real!.decision}`)
    }
    for (const { window: w } of realChoices(pool, null)) expect(bad).not.toContain(`${w.ticker} ${w.decision}`)
  })

  it('never labels a real chart easy', () => {
    expect(cards.every((c) => c.difficulty !== 'easy')).toBe(true)
  })

  it('can be played and graded like any other card', () => {
    const card = cards.find((c) => c.setup.bias === 'bullish')!
    const b = analyze(card, 'buy', defaultPlan(card.candles, 'long', 1000), 1000)
    expect(b.grade).toBe('good-read')
    expect(b.scanned).toEqual([]) // the scanner's read is already the findings
    expect(b.scannerAgrees).toBeNull()
    expect(b.chartText).toMatch(/real chart/)
  })
})

describe.skipIf(!hasData)('several patterns on one real chart', () => {
  const crowded = pool.map((w, i) => makeRealCard(w, i + 1)).filter((c) => c.setup.chartFindings.length > 1)

  it('lists the one the read is about first', () => {
    expect(crowded.length).toBeGreaterThan(50)
    for (const c of crowded) {
      if (c.setup.bias === 'neutral') continue
      expect(c.setup.chartFindings[0].name, c.id).toBe(c.setup.name)
      expect(c.setup.story, c.id).toContain(`It found: ${inSentence(c.setup.name)}`)
    }
  })

  it('draws one at a time: the main one, or the one you tap', () => {
    for (const c of crowded) {
      const { findings } = analyze(c, 'skip', null, 0)
      const chart = findings.filter((f) => f.type === 'chart')
      const drawn = (active: string | null) => findingsToDraw(c, findings, active).filter((f) => f.type === 'chart')
      expect(drawn(null)).toEqual([chart[0]])
      expect(drawn(chart[1].id)).toEqual([chart[1]])
      // The signal candles stay, and tapping one leaves the main pattern in place.
      const candles = findings.filter((f) => f.type === 'candle')
      expect(findingsToDraw(c, findings, null).filter((f) => f.type === 'candle')).toEqual(candles)
      if (candles[0]) expect(drawn(candles[0].id)).toEqual([chart[0]])
    }
  })

  it('leaves made-up charts as they were drawn', () => {
    const c = generateCard(1, 4242, 'medium', { key: 'falseBreak', bias: 'bullish' })
    const { findings } = analyze(c, 'skip', null, 0)
    expect(findings.filter((f) => f.type === 'chart').length).toBeGreaterThan(1)
    expect(findingsToDraw(c, findings, null)).toEqual(findings)
  })
})

describe.skipIf(!hasData)('drawRealCard', () => {
  it('deals real charts where a good read pays off about 4 times in 5', () => {
    const dealt = Array.from({ length: 400 }, (_, i) => drawRealCard(pool, i + 1)).filter((c) => c.setup.bias !== 'neutral')
    const rate = dealt.filter(readPaidOff).length / dealt.length
    expect(rate).toBeGreaterThan(0.68)
    expect(rate).toBeLessThan(0.92)
  })
})
