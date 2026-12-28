import type { Candle } from '../types'
import type { Note, Role } from '../lib/annotate'
import { COLORS, LEARN } from '../theme'
import { clamp, drawText, ease, lerp, measure, MONO, roundRect, SANS, type Box, type Ctx } from './kit'

// The app's charts, drawn on a canvas so they can be animated and saved as a
// video or a picture. Same colors and markup as the charts on the pages.

export interface Range {
  min: number
  max: number
}

export interface View {
  box: Box
  range: Range
  slots: number // candle positions across
  from?: number // the first position in view (can be a fraction, while the camera moves)
  axis?: boolean // price labels on the right
}

export interface Scale {
  x: (index: number) => number
  y: (price: number) => number
  slot: number
  plot: number // width of the drawing area, without the price labels
}

const AXIS = 78 // px kept for the price labels

export function scaleOf({ box, range, slots, from = 0, axis }: View): Scale {
  const plot = box.w - (axis ? AXIS : 0)
  const slot = plot / slots
  return {
    slot,
    plot,
    x: (i) => box.x + (i - from + 0.5) * slot,
    y: (p) => box.y + ((range.max - p) / (range.max - range.min)) * box.h,
  }
}

const padded = (lo: number, hi: number, pad: number): Range => {
  const room = (hi - lo) * pad || Math.abs(hi) * 0.02 || 1
  return { min: lo - room, max: hi + room }
}

export function rangeOf(candles: Candle[], extra: number[] = [], pad = 0.08): Range {
  const prices = [...candles.flatMap((c) => [c.low, c.high]), ...extra]
  return padded(Math.min(...prices), Math.max(...prices), pad)
}

export const mixRange = (a: Range, b: Range, t: number): Range => ({ min: lerp(a.min, b.min, t), max: lerp(a.max, b.max, t) })

// The range that fits the first `shown` candles (which can be a fraction), so
// the chart glides out to make room as each new one arrives.
export function followRange(candles: Candle[], shown: number, extra: number[] = [], pad = 0.08): Range {
  const whole = Math.max(1, Math.floor(shown))
  const now = rangeOf(candles.slice(0, whole), extra, pad)
  if (whole >= candles.length) return now
  return mixRange(now, rangeOf(candles.slice(0, whole + 1), extra, pad), ease.out(clamp(shown - whole)))
}

// The same for a camera that also moves along the chart: fits the candles
// between `from` and `shown`, gliding as either one changes.
export function cameraRange(candles: Candle[], from: number, shown: number, pad = 0.1, extra: number[] = []): Range {
  const left = clamp(Math.floor(from), 0, candles.length - 2)
  const at = (start: number) => followRange(candles.slice(start), Math.max(1, shown - start), extra, pad)
  return mixRange(at(left), at(Math.min(left + 1, candles.length - 2)), clamp(from - left))
}

// Round numbers for the price labels.
function ticks({ min, max }: Range, count = 5) {
  const raw = (max - min) / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw
  const out: number[] = []
  for (let p = Math.ceil(min / step) * step; p <= max; p += step) out.push(p)
  return out
}

export function drawGrid(ctx: Ctx, view: View, scale: Scale, alpha = 1) {
  const { box, range } = view
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = '#242424'
  ctx.lineWidth = 2
  ctx.setLineDash([12, 12])
  for (const price of ticks(range)) {
    const y = scale.y(price)
    if (y < box.y + 6 || y > box.y + box.h - 6) continue
    // Fade labels near the edges, so they don't pop in and out as the range moves.
    const edge = clamp(Math.min(y - box.y, box.y + box.h - y) / 46)
    ctx.globalAlpha = alpha * edge
    ctx.beginPath()
    ctx.moveTo(box.x, y)
    ctx.lineTo(box.x + scale.plot, y)
    ctx.stroke()
    if (view.axis) {
      const text = Number.isInteger(price) || price >= 100 ? price.toFixed(0) : price.toFixed(1)
      drawText(ctx, text, box.x + scale.plot, y - 14, AXIS, { size: 27, font: MONO, weight: 400, color: '#8a8a8a', align: 'right' })
    }
  }
  ctx.restore()
}

// Candles up to `shown`; when it's a fraction, the newest one is still
// growing from its open. `from` skips the start of the list.
export function drawCandles(ctx: Ctx, scale: Scale, candles: Candle[], shown: number, { from = 0, dim = 0, offset = 0 }: { from?: number; dim?: number; offset?: number } = {}) {
  const width = clamp(scale.slot * 0.62, 2.5, 116)
  ctx.save()
  const base = ctx.globalAlpha
  for (let i = from; i < Math.min(candles.length, Math.ceil(shown)); i++) {
    const c = candles[i]
    const grown = clamp(shown - i)
    const p = grown >= 1 ? 1 : ease.out(grown)
    const close = lerp(c.open, c.close, p)
    const color = c.close >= c.open ? COLORS.up : COLORS.down
    const x = scale.x(i + offset)
    ctx.globalAlpha = base * (1 - dim) * Math.min(1, grown * 3)
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = clamp(scale.slot * 0.13, 2, 14)
    ctx.beginPath()
    ctx.moveTo(x, scale.y(lerp(Math.max(c.open, close), c.high, p)))
    ctx.lineTo(x, scale.y(lerp(Math.min(c.open, close), c.low, p)))
    ctx.stroke()
    const top = scale.y(Math.max(c.open, close))
    const bottom = scale.y(Math.min(c.open, close))
    roundRect(ctx, { x: x - width / 2, y: top, w: width, h: Math.max(3, bottom - top) }, Math.min(3, width * 0.18))
    ctx.fill()
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Pattern markup: the notes from annotate(), each drawn a part at a time
// ---------------------------------------------------------------------------

const ROLE_COLOR: Record<Role, string> = {
  support: LEARN.support,
  resistance: LEARN.resistance,
  neckline: LEARN.resistance,
  trend: LEARN.support,
  pole: '#b8b8b8',
  target: LEARN.target,
}

interface Taken {
  left: number
  right: number
  top: number
  bottom: number
}
const hits = (a: Taken, b: Taken) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top

const LABEL = 27 // px text size for the words on a chart
const DOT = 23 // px radius of a numbered swing point
const PLAIN_DOT = 13 // and of one with nothing to count

// `progress(k)` says how much of note k has been drawn, 0 to 1.
export function drawNotes(ctx: Ctx, view: View, scale: Scale, notes: Note[], candles: Candle[], progress: (k: number) => number, small = false) {
  const { box } = view
  const { x, y, slot } = scale
  const right = box.x + scale.plot
  const dotOf = (n: Extract<Note, { kind: 'marker' }>) => {
    const r = n.n === undefined ? PLAIN_DOT : DOT
    return { r, cx: x(n.at.index), cy: y(n.at.price) + (n.place === 'below' ? r + 16 : -(r + 16)) }
  }
  const width = (text: string) => measure(ctx, text, { size: LABEL, weight: 700, tracking: 0.05 }) + 10

  // Labels keep clear of the numbered points, the arrow, and each other. Every
  // label is placed as if everything were drawn, so nothing moves later on.
  const taken: Taken[] = notes.flatMap((n): Taken[] => {
    if (n.kind === 'marker') {
      const { r, cx, cy } = dotOf(n)
      return [{ left: cx - r - 6, right: cx + r + 6, top: cy - r - 6, bottom: cy + r + 6 }]
    }
    if (n.kind === 'arrow') {
      const cx = x(n.at.index) + Math.max(26, slot * 1.3)
      const tip = y(n.at.price)
      return [{ left: cx - 20, right: cx + 20, top: Math.min(tip, tip + (n.dir === 'up' ? 76 : -76)), bottom: Math.max(tip, tip + (n.dir === 'up' ? 76 : -76)) }]
    }
    return []
  })
  // Candles a label would sit on top of.
  const covers = (area: Taken) =>
    candles.some((c, i) => {
      const cx = x(i)
      return cx > area.left - slot / 2 && cx < area.right + slot / 2 && y(c.high) < area.bottom && y(c.low) > area.top
    })
  const place = (text: string, spots: { x: number; y: number }[]) => {
    const w = width(text)
    const areas = spots
      .map((spot) => ({ spot, area: { left: spot.x - w / 2, right: spot.x + w / 2, top: spot.y - LABEL, bottom: spot.y + 8 } }))
      .filter(({ area }) => area.left >= box.x + 4 && area.right <= right - 4 && area.top >= box.y - 30 && area.bottom <= box.y + box.h + 30 && !taken.some((t) => hits(t, area)))
    // The first spot clear of the candles too, or else the first that's clear of
    // the other markup (on a small chart, no word at all: it would hide too much).
    const best = areas.find(({ area }) => !covers(area)) ?? (small ? undefined : areas[0])
    if (!best) return null
    taken.push(best.area)
    return best.spot
  }
  const label = (text: string, spot: { x: number; y: number } | null, color: string, alpha: number) => {
    if (!spot || alpha <= 0) return
    ctx.save()
    ctx.font = `700 ${LABEL}px ${SANS}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${LABEL * 0.05}px`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.globalAlpha *= alpha
    ctx.lineJoin = 'round'
    ctx.lineWidth = 9
    ctx.strokeStyle = COLORS.card
    ctx.strokeText(text, spot.x, spot.y)
    ctx.fillStyle = color
    ctx.fillText(text, spot.x, spot.y)
    ctx.restore()
  }
  const stroke = (x1: number, y1: number, x2: number, y2: number, color: string, p: number, dash: number[], thick: number) => {
    if (p <= 0) return
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = thick
    ctx.lineCap = 'round'
    ctx.setLineDash(dash)
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(lerp(x1, x2, p), lerp(y1, y2, p))
    ctx.stroke()
    ctx.restore()
  }

  const words: (() => void)[] = []
  notes.forEach((n, k) => {
    const p = ease.inOut(clamp(progress(k)))
    const written = clamp((progress(k) - 0.55) / 0.45)
    switch (n.kind) {
      case 'hline': {
        const target = n.role === 'target'
        const color = ROLE_COLOR[n.role]
        const x1 = target ? box.x : x(n.from) - slot / 2
        const x2 = Math.min(right, x(n.to) + slot / 2)
        const py = y(n.price)
        const at = (f: number) => x1 + (x2 - x1) * f
        const text = n.label?.toUpperCase()
        const spot = text
          ? place(text, [
              ...(target ? [0.92, 0.75, 0.5, 0.25, 0.08] : [0.5, 0.3, 0.7, 0.16, 0.84]).flatMap((f) => [{ x: at(f), y: py - 18 }, { x: at(f), y: py + LABEL + 14 }]),
              { x: x1 - width(text) / 2 - 12, y: py + 9 }, // no room along the line: just before it starts
            ])
          : null
        stroke(x1, py, x2, py, color, p, target ? [5, 14] : n.role === 'support' ? [] : [22, 16], target ? 4 : 6)
        if (text) words.push(() => label(text, spot, color, written))
        break
      }
      case 'line': {
        const color = ROLE_COLOR[n.role]
        const [a, b] = n.from.index <= n.to.index ? [n.from, n.to] : [n.to, n.from]
        const at = (f: number) => ({ px: lerp(x(a.index), x(b.index), f), py: lerp(y(a.price), y(b.price), f) })
        const text = n.label?.toUpperCase()
        const aside = text ? width(text) / 2 + 22 : 0
        const spot = text
          ? place(
              text,
              [0.5, 0.3, 0.7, 0.15, 0.85].flatMap((f) => {
                const { px, py } = at(f)
                // Beside a steep line, above or below a gentle one.
                const steep = Math.abs(y(b.price) - y(a.price)) > Math.abs(x(b.index) - x(a.index)) * 1.4
                return steep ? [{ x: px - aside, y: py + 9 }, { x: px + aside, y: py + 9 }] : [{ x: px, y: py - 22 }, { x: px, y: py + LABEL + 20 }]
              }),
            )
          : null
        stroke(x(a.index), y(a.price), x(b.index), y(b.price), color, p, n.role === 'resistance' || n.role === 'neckline' ? [22, 16] : n.role === 'pole' ? [6, 14] : [], 6)
        if (text) words.push(() => label(text, spot, color, written))
        break
      }
      case 'curve': {
        const count = Math.max(2, Math.round(n.points.length * p))
        if (p <= 0) break
        ctx.save()
        ctx.strokeStyle = LEARN.support
        ctx.lineWidth = 6
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        n.points.slice(0, count).forEach((pt, i) => (i ? ctx.lineTo(x(pt.index), y(pt.price)) : ctx.moveTo(x(pt.index), y(pt.price))))
        ctx.stroke()
        ctx.restore()
        break
      }
      case 'marker': {
        const { r, cx, cy } = dotOf(n)
        const size = progress(k) <= 0 ? 0 : ease.land(clamp(progress(k) * 1.6))
        const caption = n.caption?.toUpperCase()
        const spot = caption
          ? place(caption, [
              { x: cx, y: n.place === 'below' ? cy + r + LABEL + 8 : cy - r - 14 },
              { x: cx + r + width(caption) / 2 + 8, y: cy + 10 },
              { x: cx - r - width(caption) / 2 - 8, y: cy + 10 },
            ])
          : null
        words.push(() => {
          if (size <= 0) return
          ctx.save()
          ctx.translate(cx, cy)
          ctx.scale(size, size)
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.fillStyle = LEARN.marker
          ctx.fill()
          ctx.lineWidth = 5
          ctx.strokeStyle = COLORS.card
          ctx.stroke()
          if (n.n !== undefined) {
            ctx.font = `700 27px ${SANS}`
            if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
            ctx.textAlign = 'center'
            ctx.fillStyle = '#ffffff'
            ctx.fillText(String(n.n), 0, 9.5)
          }
          ctx.restore()
          if (caption) label(caption, spot, '#cfd8ea', written)
        })
        break
      }
      case 'box': {
        const slice = candles.slice(n.from, n.to + 1)
        if (!slice.length || p <= 0) break
        const top = y(Math.max(...slice.map((c) => c.high))) - 14
        const bottom = y(Math.min(...slice.map((c) => c.low))) + 14
        const left = x(n.from) - slot / 2 - 6
        const wide = x(n.to) + slot / 2 + 6 - left
        ctx.save()
        ctx.globalAlpha *= p
        roundRect(ctx, { x: left, y: top, w: wide, h: bottom - top }, 12)
        ctx.fillStyle = 'rgba(245, 212, 94, 0.09)'
        ctx.fill()
        ctx.strokeStyle = COLORS.marker
        ctx.lineWidth = 4
        ctx.stroke()
        ctx.restore()
        if (n.label) {
          const text = n.label.toUpperCase()
          const spot = place(text, [
            { x: left + wide / 2, y: top - 16 },
            { x: left + wide / 2, y: bottom + LABEL + 12 },
            { x: left - width(text) / 2 - 10, y: (top + bottom) / 2 + 9 },
          ])
          words.push(() => label(text, spot, COLORS.marker, written))
        }
        break
      }
      case 'arrow': {
        if (p <= 0) break
        const up = n.dir === 'up'
        const cx = x(n.at.index) + Math.max(26, slot * 1.3)
        const tip = y(n.at.price) + (up ? -4 : 4)
        const tail = tip + (up ? 70 : -70)
        ctx.save()
        ctx.globalAlpha *= p
        ctx.translate(0, (1 - p) * (up ? 40 : -40))
        ctx.strokeStyle = up ? COLORS.up : COLORS.down
        ctx.lineWidth = 9
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(cx, tail)
        ctx.lineTo(cx, tip)
        ctx.moveTo(cx - 17, tip + (up ? 20 : -20))
        ctx.lineTo(cx, tip)
        ctx.lineTo(cx + 17, tip + (up ? 20 : -20))
        ctx.stroke()
        ctx.restore()
        break
      }
      default:
        break // the "now" line and name tags are drawn by the scenes themselves
    }
  })
  for (const write of words) write()
}

// The part of the chart that hadn't happened yet when you decided.
export function drawFuture(ctx: Ctx, view: View, scale: Scale, last: number, alpha: number) {
  if (alpha <= 0) return
  const { box } = view
  const x = scale.x(last + 0.5)
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)'
  ctx.fillRect(x, box.y - 18, box.x + scale.plot - x, box.h + 36)
  ctx.strokeStyle = '#6b6b6b'
  ctx.lineWidth = 3
  ctx.setLineDash([9, 11])
  ctx.beginPath()
  ctx.moveTo(x, box.y - 18)
  ctx.lineTo(x, box.y + box.h + 18)
  ctx.stroke()
  ctx.restore()
}

// A flat price line across the replay, with a tag, like the stop and target.
export function drawLevel(ctx: Ctx, view: View, scale: Scale, price: number, { color, tag, from, dash = true, drawn = 1 }: { color: string; tag?: string; from: number; dash?: boolean; drawn?: number }) {
  if (drawn <= 0) return
  const right = view.box.x + scale.plot
  const x1 = scale.x(from) - scale.slot / 2
  const y = scale.y(price)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 4.5
  if (dash) ctx.setLineDash([18, 14])
  ctx.beginPath()
  ctx.moveTo(right, y)
  ctx.lineTo(lerp(right, x1, ease.inOut(drawn)), y)
  ctx.stroke()
  ctx.setLineDash([])
  if (tag) {
    ctx.globalAlpha *= clamp(drawn * 2 - 1)
    const w = measure(ctx, tag, { size: 26, weight: 700 }) + 34
    const pill = { x: Math.max(view.box.x, x1 - w - 12), y: y - 23, w, h: 46 }
    roundRect(ctx, pill, 12)
    ctx.fillStyle = COLORS.card
    ctx.fill()
    ctx.lineWidth = 3
    ctx.stroke()
    drawText(ctx, tag, pill.x, pill.y + 9, w, { size: 26, weight: 700, color, align: 'center' })
  }
  ctx.restore()
}

