import { useEffect, useState, type RefObject } from 'react'
import type { Candle, Shape } from '../types'
import type { Box } from '../lib/labels'

// Turning chart positions into pixels for the plain SVG charts (ChartLayers.tsx).
// `x` turns a candle position into pixels, `y` a price.
export interface Scale {
  x: (index: number) => number
  y: (price: number) => number
  slot: number // horizontal room per candle, in pixels
  toPrice: (y: number) => number // the other way: pixels down to a price
  toIndex: (x: number) => number // and pixels across to a candle position (can be in between)
}

// A price-to-pixel scale that fits the candles (and any extra prices) into a box.
export function fitScale(candles: Candle[], width: number, height: number, extra: number[] = [], pad = 8): Scale {
  const prices = [...candles.flatMap((c) => [c.low, c.high]), ...extra]
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const room = (max - min) * 0.06 || 1
  return priceScale(candles.length, width, height, min - room, max + room, pad)
}

// A scale with a fixed price range (so it doesn't jump while you drag).
// `count` is how many candle slots fit across; it can include a fraction of
// a slot of empty space.
export function priceScale(count: number, width: number, height: number, min: number, max: number, pad = 8): Scale {
  const slot = (width - pad * 2) / count
  return {
    slot,
    x: (index) => pad + (index + 0.5) * slot,
    y: (price) => pad + ((max - price) / (max - min)) * (height - pad * 2),
    toPrice: (py) => max - ((py - pad) / (height - pad * 2)) * (max - min),
    toIndex: (px) => (px - pad) / slot - 0.5,
  }
}

// Every price a shape reaches, so a chart can make room for it.
export function shapePrices(shapes: Shape[]): number[] {
  return shapes.flatMap((s) => {
    if (s.kind === 'level') return [s.price]
    if (s.kind === 'line') return [s.from.price, s.to.price]
    return []
  })
}

// The width of an element in pixels, kept up to date as it resizes. Drawing
// at the real size keeps lines and handles the same size on every screen.
export function useWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])
  return width
}

// The space the candles take up, for words to keep clear of (lib/labels.ts).
export const candleBoxes = (candles: Candle[], { x, y, slot }: Scale): Box[] =>
  candles.flatMap((c, i) => {
    const [top, bottom] = [y(Math.max(c.open, c.close)), y(Math.min(c.open, c.close))]
    return [
      { x: x(i) - slot * 0.3, y: top, width: slot * 0.6, height: bottom - top },
      { x: x(i) - 0.5, y: y(c.high), width: 1, height: y(c.low) - y(c.high) },
    ]
  })

// How tall the chart is on a screen that asks about it. On a phone the question
// goes underneath, so the chart leaves it room (less if there's something `extra` above it).
export const questionChartHeight = (extra = 0) => (window.innerWidth >= 1024 ? 420 : Math.max(300 - extra, Math.min(420, window.innerHeight - 360 - extra)))

// Where the trade lines and their tags are (TradeLines, tags on the right), for
// the words on the chart to keep clear of.
export function tradeLinesRoom(y: (price: number) => number, width: number, entry: number, levels: number[]) {
  const tag = (price: number, across: number): Box => ({ x: width - 8 - across, y: y(price) - 11, width: across, height: 22 })
  return {
    boxes: [tag(entry, 50), ...levels.map((price) => tag(price, 34))],
    lines: [entry, ...levels].map((price): Box => ({ x: 0, y: y(price) - 1.5, width, height: 3 })),
  }
}
