// The basics for drawing videos and share images on a <canvas>: the frame
// size, timing, and text. Every scene is a plain function of time, so frame
// 200 looks the same however you get to it: playing, scrubbing, or exporting.

export type Ctx = CanvasRenderingContext2D

// Phone-shaped, the size TikTok, Reels, Shorts and Stories all use.
export const W = 1080
export const H = 1920

// The apps lay their own buttons and captions over a video: a bar along the
// top, a column of icons on the lower right, and the caption along the bottom.
// Anything that has to be read stays inside this.
export const SAFE = { left: 72, right: 1008, top: 172, bottom: 1500 }

export const SANS = '"Geist Variable", system-ui, sans-serif'
export const MONO = '"Geist Mono Variable", ui-monospace, monospace'
export const INK = { text: '#f4f4f4', soft: '#b5b5b5', muted: '#8f8f8f', dim: '#5f5f5f' }

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

// ---------------------------------------------------------------------------
// Time
// ---------------------------------------------------------------------------

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
// How far through a stretch of time we are: 0 before it, 1 after it.
export const during = (t: number, start: number, length: number) => clamp((t - start) / length)

export const ease = {
  out: (t: number) => 1 - (1 - t) ** 3,
  outHard: (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)),
  in: (t: number) => t * t * t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  // Goes a little past the end and settles back, like something landing.
  land: (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

// Plain text, or pieces in different colors.
export type Rich = string | { text: string; color?: string }[]

export interface TextStyle {
  size: number
  weight?: number
  color?: string
  font?: string
  align?: 'left' | 'center' | 'right'
  leading?: number // line height, as a multiple of the size
  tracking?: number // space between letters, as a multiple of the size
  alpha?: number
}

interface Word {
  text: string
  color: string
  width: number
}

function setFont(ctx: Ctx, style: TextStyle) {
  ctx.font = `${style.weight ?? 500} ${style.size}px ${style.font ?? SANS}`
  // Older Safari doesn't have letterSpacing; the text is just a touch wider there.
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${((style.tracking ?? 0) * style.size).toFixed(2)}px`
}

export function measure(ctx: Ctx, text: string, style: TextStyle) {
  setFont(ctx, style)
  return ctx.measureText(text).width
}

const plain = (rich: Rich) => (typeof rich === 'string' ? [{ text: rich }] : rich)

// Break text into lines no wider than `width`, then narrow them as far as
// possible without adding a line, so the last one is never a lonely word.
function wrap(ctx: Ctx, rich: Rich, width: number, style: TextStyle): Word[][] {
  setFont(ctx, style)
  const color = style.color ?? INK.text
  const words = plain(rich).flatMap((part) =>
    part.text.split(/(\n)|\s+/).flatMap((text): (Word | 'break')[] =>
      text === '\n' ? ['break'] : text ? [{ text, color: part.color ?? color, width: ctx.measureText(text).width }] : [],
    ),
  )
  const space = ctx.measureText(' ').width
  const fill = (limit: number) => {
    const lines: Word[][] = [[]]
    let used = 0
    for (const word of words) {
      if (word === 'break') {
        lines.push([])
        used = 0
        continue
      }
      const line = lines[lines.length - 1]
      const next = used + (line.length ? space : 0) + word.width
      if (line.length && next > limit) {
        lines.push([word])
        used = word.width
      } else {
        line.push(word)
        used = next
      }
    }
    return lines
  }
  const lines = fill(width)
  let narrow = width
  let best = lines
  for (let limit = width - 20; limit > width * 0.4; limit -= 20) {
    const tried = fill(limit)
    if (tried.length > lines.length || words.some((w) => w !== 'break' && w.width > limit)) break
    narrow = limit
    best = tried
  }
  return narrow < width ? best : lines
}

// The biggest size, up to the style's own, at which the text is no taller than
// `height` and none of its words is wider than `width`.
export function fitSize(ctx: Ctx, rich: Rich, width: number, style: TextStyle, height: number): number {
  const fits = (size: number) => {
    const lines = wrap(ctx, rich, width, { ...style, size })
    return (lines.length - 1) * size * (style.leading ?? 1.12) + size <= height && lines.flat().every((word) => word.width <= width)
  }
  let size = style.size
  while (size > 40 && !fits(size)) size -= 2
  return size
}

export interface TextBlock {
  height: number
  lines: number
  width: number
}

// Draws wrapped text with its first line's top at `y`. With `appear` (0 to 1)
// the words rise into place one after another.
export function drawText(ctx: Ctx, rich: Rich, x: number, y: number, width: number, style: TextStyle, appear = 1): TextBlock {
  const lines = wrap(ctx, rich, width, style)
  const leading = style.size * (style.leading ?? 1.12)
  const space = ctx.measureText(' ').width
  const count = lines.reduce((n, l) => n + l.length, 0)
  const align = style.align ?? 'left'
  let widest = 0
  let k = 0
  ctx.save()
  setFont(ctx, style)
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const base = ctx.globalAlpha * (style.alpha ?? 1)
  lines.forEach((line, row) => {
    const total = line.reduce((sum, w) => sum + w.width, 0) + space * Math.max(0, line.length - 1)
    widest = Math.max(widest, total)
    let cx = align === 'center' ? x + (width - total) / 2 : align === 'right' ? x + width - total : x
    for (const word of line) {
      // Each word starts a beat after the one before, and they all finish by appear = 1.
      const p = appear >= 1 ? 1 : ease.out(clamp(appear * (1 + 0.16 * count) - 0.16 * k))
      ctx.globalAlpha = base * p
      ctx.fillStyle = word.color
      ctx.fillText(word.text, cx, y + row * leading + style.size * 0.8 + (1 - p) * style.size * 0.35)
      cx += word.width + space
      k++
    }
  })
  ctx.restore()
  return { height: lines.length * leading, lines: lines.length, width: widest }
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

export function roundRect(ctx: Ctx, box: Box, radius: number) {
  const r = Math.min(radius, box.w / 2, box.h / 2)
  ctx.beginPath()
  ctx.moveTo(box.x + r, box.y)
  ctx.arcTo(box.x + box.w, box.y, box.x + box.w, box.y + box.h, r)
  ctx.arcTo(box.x + box.w, box.y + box.h, box.x, box.y + box.h, r)
  ctx.arcTo(box.x, box.y + box.h, box.x, box.y, r)
  ctx.arcTo(box.x, box.y, box.x + box.w, box.y, r)
  ctx.closePath()
}

export function fade(ctx: Ctx, alpha: number, draw: () => void) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= clamp(alpha)
  draw()
  ctx.restore()
}

// Draw something scaled and turned around a point.
export function around(ctx: Ctx, cx: number, cy: number, { scale = 1, turn = 0, dx = 0, dy = 0 }: { scale?: number; turn?: number; dx?: number; dy?: number }, draw: () => void) {
  ctx.save()
  ctx.translate(cx + dx, cy + dy)
  ctx.rotate(turn)
  ctx.scale(scale, scale)
  ctx.translate(-cx, -cy)
  draw()
  ctx.restore()
}

// A tick or a cross, drawn as strokes (not every font has them).
export function drawMark(ctx: Ctx, kind: 'tick' | 'cross', cx: number, cy: number, size: number, color: string, drawn = 1) {
  const s = size / 2
  const paths: [number, number][][] =
    kind === 'tick'
      ? [
          [
            [-s, 0.05 * s],
            [-0.28 * s, 0.72 * s],
            [s, -0.7 * s],
          ],
        ]
      : [
          [
            [-0.8 * s, -0.8 * s],
            [0.8 * s, 0.8 * s],
          ],
          [
            [0.8 * s, -0.8 * s],
            [-0.8 * s, 0.8 * s],
          ],
        ]
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = size * 0.17
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([size * 3])
  ctx.lineDashOffset = size * 3 * (1 - clamp(drawn))
  for (const path of paths) {
    ctx.beginPath()
    path.forEach(([px, py], i) => (i ? ctx.lineTo(cx + px, cy + py) : ctx.moveTo(cx + px, cy + py)))
    ctx.stroke()
  }
  ctx.restore()
}

// Load the app's fonts before drawing with them (a canvas won't wait for them).
export async function loadFonts() {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all([700, 500].flatMap((weight) => [document.fonts.load(`${weight} 40px ${SANS}`), document.fonts.load(`${weight} 40px ${MONO}`)]))
}
