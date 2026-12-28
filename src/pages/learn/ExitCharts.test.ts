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

function draw(seed: number, plot: number) {
  const { candles, future, direction, entry } = makeExitChart(seed)
  const { stop, target, swing, obstacle } = textbookExits(candles, direction)
  const all = [...candles, ...future]
  const { min, max } = exitRange(all, [stop, target])
  const scale = priceScale(all.length, plot, 330, min, max)
  const lines = createElement(ExitLines, { scale, plot, candles: all, from: candles.length - 1, direction, entry, stop, target, swing, obstacle })
  const words = [...renderToStaticMarkup(createElement('svg', null, lines)).matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([^<]*)<\/text>/g)].map(([, x, y, text]) => ({
    text,
    box: { x: Number(x), y: Number(y) - 8, width: text.length * 6.6, height: 8 } as Box,
  }))
  return { words, obstacle, long: direction === 'long' }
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

  it('leaves the prices to the axis when there’s no room for them', () => {
    const target = (plot: number) => draw(SEEDS[0], plot).words.find((w) => w.text.startsWith('TP'))!.text
    expect(target(COMPUTER)).toMatch(/^TP \d+\.\d\d · /)
    expect(target(PHONE)).toMatch(/^TP [+−]\d/)
  })
})
