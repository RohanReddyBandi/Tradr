import type { Candle } from '../types'
import type { Box } from './labels'
import { entryByKey } from './library'
import type { Drawing } from './userMarkup'

// The words in your own drawings: where each one goes on the chart.

type Scale = (value: number) => number
export type DrawingStatus = (k: number) => 'good' | 'bad' | null // how each drawing was graded

export const priceTagWidth = (price: number) => price.toFixed(2).length * 6.6 + 10

// Candle tags sit above their candle, stacked when they'd overlap.
export function candleTags(drawings: Drawing[], candles: Candle[], x: Scale, y: Scale, width: number, status?: DrawingStatus) {
  const placed: { left: number; right: number; lane: number }[] = []
  return drawings.flatMap((d, k) => {
    if (d.kind !== 'candle' || !candles[d.index]) return []
    const mark = status?.(k)
    const text = `${mark === 'good' ? '✓ ' : mark === 'bad' ? '✗ ' : ''}${entryByKey(d.key)?.name ?? d.key}`
    const w = text.length * 6.2 + 14
    const left = Math.min(Math.max(x(d.index) - w / 2, 2), width - w - 2)
    let lane = 0
    while (placed.some((p) => p.lane === lane && left < p.right + 4 && left + w > p.left - 4)) lane++
    placed.push({ left, right: left + w, lane })
    return [{ k, index: d.index, text, w, left, bottom: y(candles[d.index].high) - 8 - lane * 21, mark }]
  })
}

// The space all of them take up, so other labels can stay off it.
export function drawingLabels(drawings: Drawing[], candles: Candle[], x: Scale, y: Scale, width: number, status?: DrawingStatus): Box[] {
  const prices = drawings.flatMap((d) => {
    if (d.kind !== 'level') return []
    const w = priceTagWidth(d.price)
    return [{ x: width - w - 2, y: y(d.price) - 9, width: w, height: 18 }]
  })
  return [...prices, ...candleTags(drawings, candles, x, y, width, status).map((t) => ({ x: t.left, y: t.bottom - 18, width: t.w, height: 18 }))]
}
