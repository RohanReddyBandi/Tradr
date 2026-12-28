import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { priceScale } from '../../components/chartScale'
import { exitRange, makeExitChart, textbookExits } from '../../lib/exits'
import { overlap, type Box } from '../../lib/labels'
import { ExitLines } from './ExitCharts'

const PHONE = 290
const COMPUTER = 640
const SEEDS = Array.from({ length: 60 }, (_, k) => k * 101)

// `mine` puts the stop and target this many times as far out as the textbook ones, which are then dotted.
function draw(seed: number, plot: number, mine?: { stop: number; target: number }) {
  const { candles, future, direction, entry } = makeExitChart(seed)
  const textbook = textbookExits(candles, direction)
  const { swing, obstacle } = textbook
  const [stop, target] = (['stop', 'target'] as const).map((k) => entry + (textbook[k] - entry) * (mine?.[k] ?? 1))
  const all = [...candles, ...future]
  const { min, max } = exitRange(all, [stop, target, textbook.stop, textbook.target])
  const scale = priceScale(all.length, plot, 330, min, max)
  const lines = createElement(ExitLines, { scale, plot, candles: all, from: candles.length - 1, direction, entry, stop, target, swing, obstacle, ghost: mine ? textbook : null })
  const words = [...renderToStaticMarkup(createElement('svg', null, lines)).matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].map(([, x, y, text]) => ({
    text,
    box: { x: Number(x), y: Number(y) - 8, width: text.length * 6.6, height: 8 } as Box,
  }))
  const at = { TP: target, SL: stop, Entry: entry, ...(obstacle && { [direction === 'long' ? 'Resistance' : 'Support']: obstacle.price }) }
  const levels = Object.fromEntries(Object.entries(at).map(([name, price]) => [name, scale.y(price)]))
  const dot = swing && { x: scale.x(swing.index) - 5, y: scale.y(swing.price) - 5, width: 10, height: 10 }
  return { words, dot, obstacle, start: scale.x(candles.length - 1) - scale.slot / 2, long: direction === 'long', levels, dotted: mine ? [scale.y(textbook.stop), scale.y(textbook.target)] : [] }
}

describe('the words on a stop loss and take profit chart', () => {
  it.each([PHONE, COMPUTER])('names every line, on the chart and clear of each other, at %i px', (plot) => {
    for (const seed of SEEDS) {
      const { words, obstacle, long } = draw(seed, plot)
      const names = words.map((w) => w.text.replace(/ .*[\d.]+.*$/, ''))
      const wanted = ['TP', 'SL', 'Entry', long ? 'Swing low' : 'Swing high', ...(obstacle ? [long ? 'Resistance' : 'Support'] : [])]
      expect(names.sort(), `seed ${seed}`).toEqual(wanted.sort())
      for (const [k, { text, box }] of words.entries()) {
        expect(box.x, `seed ${seed}: ${text}`).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, `seed ${seed}: ${text}`).toBeLessThanOrEqual(plot)
        for (const other of words.slice(k + 1)) expect(overlap(box, other.box), `seed ${seed}: ${text} and ${other.text}`).toBe(0)
      }
    }
  })

  it.each([PHONE, COMPUTER])('puts no other line between a word and its own, at %i px', (plot) => {
    for (const seed of SEEDS) {
      for (const mine of [undefined, { stop: 0.25, target: 1.2 }, { stop: 0.6, target: 0.5 }, { stop: 2.2, target: 1.05 }]) {
        const { words, dot, levels, dotted } = draw(seed, plot, mine)
        for (const { text, box } of words) {
          if (dot) expect(overlap(box, dot), `seed ${seed}, ${JSON.stringify(mine)}: ${text} on the swing’s dot`).toBe(0)
          const own = levels[text.split(' ')[0]]
          if (own === undefined) continue // the swing's name goes by its dot
          const middle = box.y + box.height / 2
          const others = [...Object.values(levels).filter((y) => Math.abs(y - own) > 1.5), ...dotted.filter((y) => Math.abs(y - own) > 6)] // (one running right beside it doesn't count)
          const between = others.filter((y) => y > Math.min(own, middle) && y < Math.max(own, middle))
          expect(between, `seed ${seed}, ${JSON.stringify(mine)}: ${text}`).toEqual([])
        }
      }
    }
  })

  // In front of its line is the last resort: it lands on the candles before the trade.
  it('keeps yours over or under its line when the textbook’s runs right beside it', () => {
    const seeds = Array.from({ length: 200 }, (_, k) => k * 101)
    const inFront = seeds.filter((seed) => {
      const { words, start } = draw(seed, PHONE, { stop: 1.04, target: 0.97 })
      return words.some(({ text, box }) => /^(TP|SL)/.test(text) && box.x + box.width < start)
    })
    expect(inFront.length).toBeLessThanOrEqual(seeds.length * 0.04)
  })

  it('leaves the prices to the axis when there’s no room for them', () => {
    const target = (plot: number) => draw(SEEDS[0], plot).words.find((w) => w.text.startsWith('TP'))!.text
    expect(target(COMPUTER)).toMatch(/^TP \d+\.\d\d · /)
    expect(target(PHONE)).toMatch(/^TP [+−]\d/)
  })
})
