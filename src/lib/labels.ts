// Finds room for the words drawn on a chart, so they don't cover each other.
// Each label lists the places it would like, best first, and gets the one that
// hides the least. Covering another label counts for a lot, a candle for a little.

export interface Box {
  x: number // left edge
  y: number // top edge
  width: number
  height: number
}

export interface Label {
  key: string
  spots: Box[] // best first
  optional?: boolean // leave it out rather than cover something
  bare?: boolean // plain words with nothing behind them, so a line mustn't run through
}

interface Room {
  width: number
  height: number
  taken: Box[] // things a label must stay off
  candles: Box[] // things it's better to stay off
  lines?: Box[] // things only bare words must stay off
}

const GAP = 3 // breathing room around a label
const LABEL_COST = 30
const RANK_COST = 12 // so a label only moves when it's worth it

export function placeLabels(labels: Label[], { width, height, taken, candles, lines = [] }: Room): Map<string, Box> {
  const busy = [...taken]
  const placed = new Map<string, Box>()
  for (const { key, spots, optional, bare } of labels) {
    const inTheWay = bare ? [...busy, ...lines] : busy
    let best: { box: Box; crowding: number; cost: number } | null = null
    for (const [rank, spot] of spots.entries()) {
      const box = { ...spot, x: clamp(spot.x, 2, width - spot.width - 2), y: clamp(spot.y, 2, height - spot.height - 2) }
      const crowding = inTheWay.reduce((sum, b) => sum + overlap(box, b, GAP), 0)
      const cost = crowding * LABEL_COST + candles.reduce((sum, c) => sum + overlap(box, c), 0) + rank * RANK_COST
      if (!best || cost < best.cost) best = { box, crowding, cost }
    }
    if (!best || (optional && best.crowding > 0)) continue
    placed.set(key, best.box)
    busy.push(best.box)
  }
  return placed
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

// How much of `a`, plus a margin, `b` covers (in square pixels).
export function overlap(a: Box, b: Box, margin = 0): number {
  const across = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + margin
  const down = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + margin
  return across > 0 && down > 0 ? across * down : 0
}

// About how wide some text is. Close enough to keep labels apart.
export const textWidth = (text: string, size: number) => text.length * size * 0.56
