import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Direction } from '../lib/trade'
import type { Projector } from './CandleChart'
import { TradeLines } from './TradeLines'

const SIZE = 300
// One pixel per dollar, highest price on top.
const project: Projector = { width: SIZE, height: SIZE, x: (i) => i, y: (price) => SIZE - price, toPrice: (y) => SIZE - y, toIndex: (x) => x }

// How far down the middle of each tag is.
function tags(direction: Direction, stop: number, target: number) {
  const html = renderToStaticMarkup(createElement(TradeLines, { project, direction, entry: 150, stop, target, range: { min: 0, max: SIZE }, onChange: () => {} }))
  const entry = Number(html.match(/style="top:([\d.]+)px[^"]*">Entry</)![1])
  const [tp, sl] = [...html.matchAll(/role="slider"[^>]*style="top:([\d.]+)px[^>]*><span[^>]*style="top:([\d.-]+)px/g)].map((m) => Number(m[1]) + Number(m[2]))
  return { entry, tp, sl }
}

describe('the tags on the trade lines', () => {
  it('sit on their lines', () => {
    expect(tags('long', 100, 220)).toEqual({ entry: 150, tp: 80, sl: 200 })
    expect(tags('short', 220, 100)).toEqual({ entry: 150, tp: 200, sl: 80 })
  })

  it('stack in order, without touching, however close the lines get', () => {
    for (let near = 0.01; near < 40; near += 0.7) {
      for (const far of [0.01, near, 80]) {
        const long = tags('long', 150 - near, 150 + far)
        expect(long.entry - long.tp).toBeGreaterThan(20)
        expect(long.sl - long.entry).toBeGreaterThan(20)
        const short = tags('short', 150 + near, 150 - far)
        expect(short.entry - short.sl).toBeGreaterThan(20)
        expect(short.tp - short.entry).toBeGreaterThan(20)
      }
    }
  })
})
