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
  arrow?: (at: Box) => Box // the arrow from it to what it names, which others must stay off too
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
const ROUNDS = 3

export function placeLabels(labels: Label[], room: Room): Map<string, Box> {
  const placed = new Map<string, Box>()
  // Each one picks a place, first come, first served. Then they pick again now that
  // they can see where the others went, so an early one can make way for a late one.
  for (let round = 0; round < ROUNDS; round++) {
    for (const label of labels) {
      placed.delete(label.key)
      const others = labels.flatMap(({ key, arrow }) => {
        const at = placed.get(key)
        return at ? [at, ...(arrow ? [arrow(at)] : [])] : []
      })
      const box = bestSpot(label, others, room)
      if (box) placed.set(label.key, box)
    }
  }
  return placed
}

function bestSpot({ spots, optional, bare, arrow }: Label, others: Box[], { width, height, taken, candles, lines = [] }: Room): Box | null {
  const inTheWay = [...taken, ...others]
  let best: { box: Box; cost: number } | null = null
  for (const [rank, spot] of spots.entries()) {
    const box = { ...spot, x: clamp(spot.x, 2, width - spot.width - 2), y: clamp(spot.y, 2, height - spot.height - 2) }
    let crowding = inTheWay.reduce((sum, b) => sum + overlap(box, b, GAP), 0)
    if (bare) crowding += lines.reduce((sum, b) => sum + overlap(box, b, 1), 0)
    if (arrow) crowding += others.reduce((sum, b) => sum + overlap(arrow(box), b), 0)
    if (optional && crowding > 0) continue
    const cost = crowding * LABEL_COST + candles.reduce((sum, c) => sum + overlap(box, c), 0) + rank * RANK_COST
    if (!best || cost < best.cost) best = { box, cost }
  }
  return best?.box ?? null
}

// The space around a point.
export const around = (x: number, y: number, r: number): Box => ({ x: x - r, y: y - r, width: r * 2, height: r * 2 })

export type Segment = [x1: number, y1: number, x2: number, y2: number]

// The space along a slanted line, as a run of small boxes.
export function slanted([x1, y1, x2, y2]: Segment, r: number): Box[] {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 4) || 1
  return Array.from({ length: steps + 1 }, (_, k) => around(x1 + ((x2 - x1) * k) / steps, y1 + ((y2 - y1) * k) / steps, r))
}

// Whether one of these lines comes between a word and the line it names, so it
// would read as the other one's name. (Heights on the chart, in pixels.)
export const isPast = (own: number, middle: number, lines: number[]) =>
  lines.some((l) => Math.abs(l - own) > 1.5 && l > Math.min(own, middle) && l < Math.max(own, middle))

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

// How much of `a`, plus a margin, `b` covers (in square pixels).
export function overlap(a: Box, b: Box, margin = 0): number {
  const across = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) + margin
  const down = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) + margin
  return across > 0 && down > 0 ? across * down : 0
}

// "Old resistance, new support" is too long for most phones, so it can go on two lines.
export function twoLines(text: string): [string, string] | null {
  if (text.length < 12 || !text.includes(' ')) return null
  const comma = text.indexOf(', ')
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index)
  const middle = spaces.reduce((best, at) => (Math.abs(at - text.length / 2) < Math.abs(best - text.length / 2) ? at : best))
  const at = comma > 0 ? comma + 1 : middle
  return [text.slice(0, at), text.slice(at + 1)]
}

// About how wide some text is. Close enough to keep labels apart.
export const textWidth = (text: string, size: number) => text.length * size * 0.56
