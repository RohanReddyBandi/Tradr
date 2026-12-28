import type { Candle } from '../types'
import { ADDRESS, BRAND } from '../brand'
import { avatarAt } from '../lib/avatars'
import { COLORS } from '../theme'
import { generateCard } from '../lib/generator'
import { drawCandles, rangeOf, scaleOf } from './chart'
import { around, clamp, drawMark, drawText, during, ease, fade, fitSize, H, INK, lerp, measure, MONO, roundRect, SAFE, W, type Box, type Ctx, type Rich } from './kit'

// The pieces every scene shares: the backdrop, the logo row, the headline,
// the swipe card with its buttons, and the ending that says where to play.

// ---------------------------------------------------------------------------
// Backdrop, logo, headline
// ---------------------------------------------------------------------------

export function drawBackdrop(ctx: Ctx) {
  ctx.fillStyle = COLORS.base
  ctx.fillRect(0, 0, W, H)
}

// The app's mark: a green candle and a red one. `size` is its height.
export function drawLogo(ctx: Ctx, x: number, y: number, size: number) {
  const u = size / 22
  for (const [cx, top, color] of [
    [6, 7, COLORS.up],
    [16, 8, COLORS.down],
  ] as const) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 1.6 * u
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x + cx * u, y + 3 * u)
    ctx.lineTo(x + cx * u, y + 19 * u)
    ctx.stroke()
    roundRect(ctx, { x: x + (cx - 2.5) * u, y: y + top * u, w: 5 * u, h: 8 * u }, 1.2 * u)
    ctx.fill()
    ctx.restore()
  }
}

// Logo and name on the left, what kind of video this is on the right.
export function drawTopRow(ctx: Ctx, series: string, alpha = 1) {
  fade(ctx, alpha, () => {
    drawLogo(ctx, SAFE.left - 6, SAFE.top - 4, 54)
    drawText(ctx, BRAND.name, SAFE.left + 56, SAFE.top - 1, 400, { size: 44, weight: 700, tracking: -0.02 })
    drawText(ctx, series, SAFE.right - 520, SAFE.top + 6, 520, { size: 30, weight: 500, color: INK.muted, align: 'right' })
  })
}

export interface Line {
  at: number // when it arrives
  text: Rich
  figure?: { text: string; color: string } // a number, drawn very large above the words
  size?: number
  width?: number
  instant?: boolean // already there when it starts (the opening line: the first frame is what people see in their feed)
}

const HEAD_TOP = SAFE.top + 92

// The words at the top, no bigger than fits above the chart (`room`). Each line replaces the one before it.
export function drawHeadline(ctx: Ctx, lines: Line[], t: number, end = Infinity, room: Box = CARD) {
  const now = lines.findLastIndex((l) => t >= l.at)
  if (now < 0 || t >= end) return
  const line = lines[now]
  const next = Math.min(lines[now + 1]?.at ?? Infinity, end)
  const leave = during(t, next - 0.14, 0.14)
  const since = t - line.at
  fade(ctx, 1 - leave, () => {
    let y = HEAD_TOP - leave * 24
    if (line.figure) {
      const { text, color } = line.figure
      const p = clamp(since / 0.26)
      fade(ctx, p * 2, () => around(ctx, SAFE.left, y + 100, { scale: lerp(1.5, 1, ease.out(p)) }, () => drawText(ctx, text, SAFE.left - 6, y - 14, 900, { size: 196, weight: 800, color, tracking: -0.05, leading: 1 })))
      y += 184
    }
    const width = line.width ?? SAFE.right - SAFE.left
    const style = { size: line.size ?? (line.figure ? 66 : 88), weight: 700, tracking: -0.035, leading: 1.06 }
    const size = fitSize(ctx, line.text, width, style, room.y - 28 - HEAD_TOP - (line.figure ? 184 : 0))
    drawText(ctx, line.text, SAFE.left, y, width, { ...style, size }, line.instant ? 1 : during(since, line.figure ? 0.12 : 0, 0.5))
  })
}

// A ring that empties as the seconds run out, with the seconds in the middle.
export function drawCountdown(ctx: Ctx, cx: number, cy: number, left: number, total: number) {
  const second = Math.ceil(left)
  const into = second - left // 0 when the number has just changed
  ctx.save()
  ctx.lineWidth = 12
  ctx.strokeStyle = '#232323'
  ctx.beginPath()
  ctx.arc(cx, cy, 76, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = INK.text
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, 76, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(left / total))
  ctx.stroke()
  ctx.restore()
  around(ctx, cx, cy, { scale: lerp(1.35, 1, ease.out(clamp(into / 0.22))) }, () => drawText(ctx, String(Math.max(1, second)), cx - 80, cy - 46, 160, { size: 92, weight: 800, align: 'center', tracking: 0 }))
}

// ---------------------------------------------------------------------------
// The swipe card
// ---------------------------------------------------------------------------

export const CARD: Box = { x: SAFE.left, y: 574, w: SAFE.right - SAFE.left, h: 738 }
// Where the chart sits inside a card.
export const chartBox = (card: Box): Box => ({ x: card.x + 30, y: card.y + 112, w: card.w - 60, h: card.h - 252 })

export interface CardText {
  left: string // "Real stock · Daily"
  pill: string // "Ticker hidden"
  pillColor?: string
  price?: number
  priceLabel?: string
  right?: string // "What's your call?"
  figure?: { text: string; color: string } // or how far price has moved
}

export function drawCard(ctx: Ctx, card: Box, text: CardText, inside: () => void) {
  roundRect(ctx, card, 52)
  ctx.fillStyle = COLORS.card
  ctx.fill()
  ctx.strokeStyle = '#242424'
  ctx.lineWidth = 3
  ctx.stroke()
  drawText(ctx, text.left, card.x + 42, card.y + 42, 600, { size: 30, color: INK.soft })
  drawPill(ctx, text.pill, card.x + card.w - 38, card.y + 32, text.pillColor)
  ctx.save()
  roundRect(ctx, card, 52)
  ctx.clip()
  inside()
  ctx.restore()
  const foot = card.y + card.h
  if (text.price !== undefined) {
    drawText(ctx, (text.priceLabel ?? 'Last close').toUpperCase(), card.x + 44, foot - 106, 400, { size: 23, weight: 500, color: INK.muted, tracking: 0.08 })
    drawText(ctx, text.price.toFixed(2), card.x + 44, foot - 74, 400, { size: 54, weight: 500, font: MONO, tracking: -0.03 })
  }
  if (text.right) drawText(ctx, text.right, card.x + card.w - 644, foot - 68, 600, { size: 42, weight: 700, align: 'right', tracking: -0.02 })
  if (text.figure) drawText(ctx, text.figure.text, card.x + card.w - 644, foot - 96, 600, { size: 80, weight: 700, color: text.figure.color, align: 'right', tracking: -0.04 })
}

function drawPill(ctx: Ctx, text: string, right: number, y: number, color?: string) {
  const style = { size: 27, weight: color ? 700 : 500, color: color ?? INK.soft }
  const w = measure(ctx, text, style) + 52
  roundRect(ctx, { x: right - w, y, w, h: 52 }, 26)
  if (color) {
    ctx.fillStyle = '#161616'
    ctx.fill()
  }
  ctx.strokeStyle = color ?? '#303030'
  ctx.lineWidth = color ? 3 : 2.5
  ctx.stroke()
  drawText(ctx, text, right - w, y + 12, w, { ...style, align: 'center' })
}

// Sell, Skip, Buy, as on the app's deck. `lit` picks one out; `beat` (0 to 1)
// makes them swell a little, in time with a countdown.
export type Button = 'sell' | 'skip' | 'buy'
export function drawButtons(ctx: Ctx, y: number, { alpha = 1, beat = 0, lit = null, litBy = 0 }: { alpha?: number; beat?: number; lit?: Button | null; litBy?: number } = {}) {
  const gap = 26
  const skip = 150
  const wide = (SAFE.right - SAFE.left - skip - gap * 2) / 2
  const all: { id: Button; text: string; box: Box; color: string }[] = [
    { id: 'sell', text: 'Sell', box: { x: SAFE.left, y, w: wide, h: 128 }, color: COLORS.down },
    { id: 'skip', text: 'Skip', box: { x: SAFE.left + wide + gap, y, w: skip, h: 128 }, color: INK.soft },
    { id: 'buy', text: 'Buy', box: { x: SAFE.right - wide, y, w: wide, h: 128 }, color: COLORS.up },
  ]
  for (const b of all) {
    const on = lit === b.id ? litBy : 0
    const off = lit && lit !== b.id ? litBy : 0
    fade(ctx, alpha * (1 - off * 0.72), () =>
      around(ctx, b.box.x + b.box.w / 2, b.box.y + b.box.h / 2, { scale: 1 + beat * 0.03 + ease.land(on) * 0.05 * Math.sign(on) }, () => {
        roundRect(ctx, b.box, b.id === 'skip' ? 64 : 40)
        ctx.fillStyle = b.color
        ctx.save()
        ctx.globalAlpha *= lerp(b.id === 'skip' ? 0.08 : 0.12, 1, on)
        ctx.fill()
        ctx.restore()
        ctx.save()
        ctx.strokeStyle = b.color
        ctx.globalAlpha *= lerp(0.38, 1, on)
        ctx.lineWidth = 3
        ctx.stroke()
        ctx.restore()
        const color = on > 0.5 ? '#04120b' : b.color
        drawText(ctx, b.text, b.box.x, b.box.y + 39, b.box.w, { size: b.id === 'skip' ? 40 : 50, weight: 700, color, align: 'center' })
      }),
    )
  }
}

// The BUY / SELL stamp that lands on a card, like the ones in the app.
export function drawStamp(ctx: Ctx, kind: Button, cx: number, cy: number, landed: number, turn = -0.16) {
  if (landed <= 0) return
  const color = kind === 'buy' ? COLORS.up : kind === 'sell' ? COLORS.down : INK.soft
  const text = kind.toUpperCase()
  const w = measure(ctx, text, { size: 84, weight: 800, tracking: 0.06 }) + 74
  fade(ctx, landed * 1.6, () =>
    around(ctx, cx, cy, { scale: lerp(1.7, 1, ease.land(clamp(landed))), turn }, () => {
      roundRect(ctx, { x: cx - w / 2, y: cy - 66, w, h: 132 }, 24)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'
      ctx.fill()
      ctx.strokeStyle = color
      ctx.lineWidth = 8
      ctx.stroke()
      drawText(ctx, text, cx - w / 2 + 4, cy - 42, w, { size: 84, weight: 800, color, align: 'center', tracking: 0.06 })
    }),
  )
}

// ---------------------------------------------------------------------------
// The player
// ---------------------------------------------------------------------------

export function drawAvatar(ctx: Ctx, id: number, x: number, y: number, size: number) {
  const { back, shapes } = avatarAt(id)
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 64, size / 64)
  roundRect(ctx, { x: 0, y: 0, w: 64, h: 64 }, 18)
  ctx.fillStyle = back
  ctx.fill()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const s of shapes) {
    const path = new Path2D(s.d)
    if (s.fill) {
      ctx.fillStyle = s.fill
      ctx.fill(path)
    }
    if (s.stroke) {
      ctx.strokeStyle = s.stroke
      ctx.lineWidth = s.width ?? 2
      ctx.stroke(path)
    }
  }
  ctx.restore()
}

// Whose trade this is, with the grade once it's in.
export function drawPlayer(ctx: Ctx, y: number, player: { name: string; avatar: number }, grade?: { text: string; color: string; by: number }) {
  drawAvatar(ctx, player.avatar, SAFE.left, y, 124)
  drawText(ctx, player.name, SAFE.left + 152, y + 40, 480, { size: 50, weight: 700, tracking: -0.02 })
  if (!grade || grade.by <= 0) return
  const style = { size: 42, weight: 700, color: grade.color }
  const w = measure(ctx, grade.text, style) + 72
  const box: Box = { x: SAFE.right - w, y: y + 20, w, h: 86 }
  fade(ctx, grade.by * 2, () =>
    around(ctx, box.x + w / 2, box.y + 43, { scale: lerp(1.3, 1, ease.land(clamp(grade.by))) }, () => {
      roundRect(ctx, box, 43)
      ctx.strokeStyle = grade.color
      ctx.lineWidth = 4
      ctx.stroke()
      drawText(ctx, grade.text, box.x, box.y + 22, w, { ...style, align: 'center' })
    }),
  )
}

// ---------------------------------------------------------------------------
// The ending
// ---------------------------------------------------------------------------

export const END_LENGTH = 3.4

// Three made-up cards for the ending, always the same ones.
let deck: Candle[][] | null = null
const endDeck = () => (deck ??= [31, 77, 12].map((seed, k) => generateCard(1, seed, 'easy', { key: ['flag', 'double', 'triangle'][k], bias: k === 1 ? 'bearish' : 'bullish' }).candles))

export interface Ending {
  line: Rich // what the video asks you to do
  where: string
}

// Where to find it. The address itself, and not "link in bio": TikTok only gives
// an account a link once it has 1,000 followers.
export const PLAY_FREE = `Play free · ${ADDRESS}`

// Cards get swiped away one after another, then the name and where to find it.
export function drawEnding(ctx: Ctx, t: number, { line, where }: Ending) {
  const cards = endDeck()
  const box: Box = { x: W / 2 - 250, y: 330, w: 500, h: 590 }
  const throwAt = [0.55, 1.2]
  drawBackdrop(ctx)
  const arrive = ease.out(during(t, 0, 0.4))
  // Back to front, so the next card is already waiting underneath.
  for (let k = cards.length - 1; k >= 0; k--) {
    const gone = k < throwAt.length ? ease.in(during(t, throwAt[k], 0.42)) : 0
    if (gone >= 1) continue
    const right = k === 0
    const waiting = throwAt.reduce((n, at, i) => n + (i < k ? 1 - ease.out(during(t, at + 0.12, 0.35)) : 0), 0)
    around(ctx, W / 2, 700, { dx: (right ? 1 : -1) * gone * 1000, dy: waiting * 30 + (1 - arrive) * 60 - gone * 60, turn: (right ? 1 : -1) * gone * 0.34, scale: 1 - waiting * 0.055 }, () => {
        roundRect(ctx, box, 44)
        ctx.fillStyle = COLORS.card
        ctx.fill()
        ctx.strokeStyle = '#2a2a2a'
        ctx.lineWidth = 3
        ctx.stroke()
        const inner = { x: box.x + 34, y: box.y + 70, w: box.w - 68, h: box.h - 200 }
        const view = { box: inner, range: rangeOf(cards[k]), slots: cards[k].length }
        drawCandles(ctx, scaleOf(view), cards[k], cards[k].length)
        drawText(ctx, "What's your call?", box.x + 30, box.y + box.h - 82, box.w - 60, { size: 36, weight: 700, align: 'center', tracking: -0.02 })
        if (k < throwAt.length) drawStamp(ctx, right ? 'buy' : 'sell', right ? box.x + 150 : box.x + box.w - 150, box.y + 120, during(t, throwAt[k] - 0.18, 0.2), right ? -0.2 : 0.2)
    })
  }
  const name = ease.out(during(t, 0.35, 0.5))
  fade(ctx, name, () => {
    const width = measure(ctx, BRAND.name, { size: 118, weight: 700, tracking: -0.035 })
    const x = W / 2 - (width + 128) / 2
    drawLogo(ctx, x - 6, 1016 + (1 - name) * 30, 132)
    drawText(ctx, BRAND.name, x + 128, 1016 + (1 - name) * 30, 700, { size: 118, weight: 700, tracking: -0.035 })
  })
  drawText(ctx, line, W / 2 - 420, 1188, 840, { size: 50, weight: 500, color: INK.text, align: 'center', leading: 1.22, tracking: -0.015 }, during(t, 0.6, 0.7))
  fade(ctx, ease.out(during(t, 1.1, 0.4)), () => {
    const style = { size: 42, weight: 700, color: '#04120b' }
    const w = measure(ctx, where, style) + 96
    roundRect(ctx, { x: W / 2 - w / 2, y: 1348, w, h: 104 }, 40)
    ctx.fillStyle = COLORS.up
    ctx.fill()
    drawText(ctx, where, W / 2 - w / 2, 1376, w, { ...style, align: 'center' })
  })
  fade(ctx, during(t, 1.3, 0.4), () => drawText(ctx, 'Paper trading for practice. Not financial advice.', W / 2 - 440, 1488, 880, { size: 27, color: INK.dim, align: 'center' }))
}

export { drawMark }
