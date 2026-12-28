import { BRAND } from '../brand'
import { annotate } from '../lib/annotate'
import { AVATARS } from '../lib/avatars'
import { chartExample } from '../lib/examples'
import { generateCard } from '../lib/generator'
import { LIBRARY, slugOf, type LibraryEntry } from '../lib/library'
import { examplesOf, patternSize } from '../lib/patternStudy'
import { drawCandles, drawGrid, drawNotes, rangeOf, scaleOf } from '../reel/chart'
import { around, drawText, fitSize, INK, loadFonts, roundRect, type Ctx } from '../reel/kit'
import { drawAvatar, drawLogo, drawStamp } from '../reel/parts'
import { COLORS } from '../theme'

// The app's icons, and the pictures a link shows when it's shared. They're
// drawn here instead of kept in a design file, so they always match the app:
//   npm run art

export interface Art {
  file: string
  width: number
  height: number
  draw: (ctx: Ctx) => void | Promise<void>
}

const fill = (ctx: Ctx, w: number, h: number) => {
  ctx.fillStyle = COLORS.base
  ctx.fillRect(0, 0, w, h)
}

// The two candles in the middle of a square. `share` is how much of it they take up.
function mark(ctx: Ctx, size: number, share: number) {
  fill(ctx, size, size)
  const s = size * share
  // The candles sit from 3.5 to 18.5 across, and 3 to 19 down, on a 22-wide grid.
  drawLogo(ctx, size / 2 - s / 2, size / 2 - s / 2, s)
}

const LINK = { w: 1200, h: 630 }

// One swipe card, tilted, with a chart on it.
function card(ctx: Ctx, cx: number, cy: number, turn: number, seed: number, key: string, bias: 'bullish' | 'bearish', stamp?: 'buy' | 'sell') {
  const box = { x: cx - 185, y: cy - 235, w: 370, h: 470 }
  around(ctx, cx, cy, { turn }, () => {
    roundRect(ctx, box, 36)
    ctx.fillStyle = COLORS.card
    ctx.fill()
    ctx.strokeStyle = '#2c2c2c'
    ctx.lineWidth = 2.5
    ctx.stroke()
    const { candles } = generateCard(1, seed, 'easy', { key, bias })
    drawText(ctx, 'Ticker hidden', box.x + 28, box.y + 28, 300, { size: 19, color: INK.muted })
    const view = { box: { x: box.x + 24, y: box.y + 76, w: box.w - 48, h: box.h - 178 }, range: rangeOf(candles), slots: candles.length }
    drawCandles(ctx, scaleOf(view), candles, candles.length)
    drawText(ctx, 'What’s your call?', box.x + 28, box.y + box.h - 62, box.w - 56, { size: 28, weight: 700, tracking: -0.02 })
    if (stamp) around(ctx, box.x + 120, box.y + 116, { scale: 0.62 }, () => drawStamp(ctx, stamp, box.x + 120, box.y + 116, 1))
  })
}

function name(ctx: Ctx) {
  drawLogo(ctx, 66, 74, 54)
  drawText(ctx, BRAND.name, 128, 77, 400, { size: 44, weight: 700, tracking: -0.02 })
}

function words(ctx: Ctx, title: string, line: string, size = 88) {
  name(ctx)
  drawText(ctx, title, 72, 196, 680, { size, weight: 700, tracking: -0.035, leading: 1.04 })
  drawText(ctx, line, 72, 470, 560, { size: 32, color: INK.soft, leading: 1.35, tracking: -0.01 })
}

// What a link to a pattern shows: its name, and the pattern itself, marked up
// the way its page does it. A candlestick is all about its shape, so those are
// seen from close by.
function pattern(ctx: Ctx, entry: LibraryEntry) {
  const chart = entry.kind === 'chart'
  const { candles, shapes } = chart ? chartExample(entry.key)! : examplesOf(entry.key, 3, 1)[0]
  fill(ctx, LINK.w, LINK.h)
  name(ctx)
  const column = 392
  const style = { size: 84, weight: 700, tracking: -0.035, leading: 1.04 }
  const size = fitSize(ctx, entry.name, column, style, 300)
  const { height } = drawText(ctx, entry.name, 72, 196, column, { ...style, size })
  drawText(ctx, entry.signals, 72, 196 + height + 24, column, { size: 32, color: { bullish: COLORS.up, bearish: COLORS.down, neutral: INK.soft }[entry.bias], leading: 1.3 })

  const card = { x: 506, y: 54, w: 640, h: 522 }
  roundRect(ctx, card, 36)
  ctx.fillStyle = COLORS.card
  ctx.fill()
  ctx.strokeStyle = '#2c2c2c'
  ctx.lineWidth = 2.5
  ctx.stroke()
  // The markup is made for the videos' bigger charts, so it's drawn at that size and shrunk.
  const shrink = 0.8
  const box = { x: 30, y: 58, w: card.w / shrink - 60, h: card.h / shrink - 116 }
  const from = chart ? 0 : Math.max(0, candles.length - patternSize(entry.key) - 5)
  const seen = candles.length - from
  const view = { box, from, range: rangeOf(candles.slice(from)), slots: chart ? (seen * box.w) / (box.w - 60) : seen } // room for the arrow
  const scale = scaleOf(view)
  const { notes } = annotate(shapes, candles, entry.bias, { arrow: chart })
  ctx.save()
  ctx.translate(card.x, card.y)
  ctx.scale(shrink, shrink)
  drawGrid(ctx, view, scale)
  drawCandles(ctx, scale, candles, candles.length, { from })
  drawNotes(ctx, view, scale, notes, candles, () => 1)
  ctx.restore()
}

export const patternPictures: Art[] = LIBRARY.map((entry) => ({
  file: `public/patterns/${slugOf(entry.name)}.png`,
  width: LINK.w,
  height: LINK.h,
  draw: (ctx) => pattern(ctx, entry),
}))

export const ART: Art[] = [
  { file: 'public/apple-touch-icon.png', width: 180, height: 180, draw: (ctx) => mark(ctx, 180, 0.8) },
  { file: 'public/icon-192.png', width: 192, height: 192, draw: (ctx) => mark(ctx, 192, 0.8) },
  { file: 'public/icon-512.png', width: 512, height: 512, draw: (ctx) => mark(ctx, 512, 0.8) },
  // Android crops this one to a circle or a squircle, so the candles stay well inside.
  { file: 'public/icon-maskable.png', width: 512, height: 512, draw: (ctx) => mark(ctx, 512, 0.6) },
  {
    file: 'public/og.png',
    width: LINK.w,
    height: LINK.h,
    draw(ctx) {
      fill(ctx, LINK.w, LINK.h)
      card(ctx, 1010, 340, 0.12, 77, 'double', 'bearish')
      card(ctx, 890, 330, -0.06, 31, 'flag', 'bullish', 'buy')
      words(ctx, 'Buy, sell\nor skip?', BRAND.tagline)
    },
  },
  {
    file: 'public/og-challenge.png',
    width: LINK.w,
    height: LINK.h,
    draw(ctx) {
      fill(ctx, LINK.w, LINK.h)
      card(ctx, 930, 330, 0.05, 12, 'triangle', 'bullish')
      words(ctx, 'Can you beat me\non this chart?', 'Make your call, then see how we both did.', 78)
    },
  },
  {
    file: 'public/og-profile.png',
    width: LINK.w,
    height: LINK.h,
    draw(ctx) {
      fill(ctx, LINK.w, LINK.h)
      AVATARS.slice(0, 9).forEach((_, k) => drawAvatar(ctx, k, 716 + (k % 3) * 146, 104 + Math.floor(k / 3) * 146, 124))
      words(ctx, 'See how\nI trade', 'My calls, my reads and my paper balance.')
    },
  },
  // The iPhone app's icon, and the candles on its launch screen.
  { file: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', width: 1024, height: 1024, draw: (ctx) => mark(ctx, 1024, 0.8) },
  { file: 'ios/App/App/Assets.xcassets/LaunchMark.imageset/LaunchMark@3x.png', width: 360, height: 360, draw: (ctx) => mark(ctx, 360, 1) },
]

// One picture's pixels, for the script to save.
export async function makeArt({ file, width, height, draw }: Art): Promise<{ file: string; width: number; height: number; pixels: string }> {
  await loadFonts()
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false }) as Ctx
  await draw(ctx)
  const { data } = ctx.getImageData(0, 0, width, height)
  let text = ''
  for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return { file, width, height, pixels: btoa(text) }
}
