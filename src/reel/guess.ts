import type { Candle } from '../types'
import type { RealWindow } from '../lib/realCards'
import { COLORS } from '../theme'
import { cameraRange, drawCandles, drawFuture, drawGrid, rangeOf, scaleOf, type Scale, type View } from './chart'
import { around, during, ease, INK, lerp, W, type Box, type Ctx } from './kit'
import { CARD, chartBox, drawBackdrop, drawButtons, drawCard, drawCountdown, drawEnding, drawHeadline, drawTopRow, END_LENGTH, type Ending, type Line } from './parts'
import type { Cue, Reel } from './reel'

// "Buy, sell or skip?": a real stock on a real day. The chart draws itself,
// a three-second countdown runs, then the next month plays out and the stock
// is named. Every number comes from the price data.

export interface GuessOptions {
  hook?: string // the opening line (otherwise made from what price had done)
  series?: string
  ending?: Partial<Ending>
}

const SEEN = 60

export const candlesOf = (w: RealWindow): Candle[] => w.bars.map(([open, high, low, close], i) => ({ time: i, open, high, low, close }))

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const longDate = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number)
  return `${MONTHS[month - 1]} ${day}, ${year}`
}

export const signed = (pct: number) => `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(0)}%`
const color = (pct: number) => (pct >= 0 ? COLORS.up : COLORS.down)

// What the chart did, in percent: over the three months you can see, the
// next day, and the month after.
export function moves(w: RealWindow) {
  const close = (i: number) => w.bars[i][3]
  const change = (from: number, to: number) => (close(to) / close(from) - 1) * 100
  return { before: change(0, SEEN - 1), nextDay: change(SEEN - 1, SEEN), after: change(SEEN - 1, w.bars.length - 1) }
}

export function hookFor(w: RealWindow): string {
  const { before } = moves(w)
  const n = Math.abs(before).toFixed(0)
  if (before <= -25) return `This stock just fell ${n}%\nin three months.\nBuy the dip?`
  if (before >= 25) return `This stock is up ${n}%\nin three months.\nToo late to buy?`
  return 'Real stock. Real day.\nWhat’s your call?'
}

export function guessReel(w: RealWindow, options: GuessOptions = {}): Reel {
  const candles = candlesOf(w)
  const entry = candles[SEEN - 1].close
  const { nextDay, after } = moves(w)
  const jump = Math.abs(nextDay) >= 7 // one big overnight move, not a slow month
  const rose = after >= 0
  const company = w.name.replace(/ \(.*\)$/, '') // "Facebook (now Meta)" was plain "Facebook" back then

  // When everything happens, in seconds.
  const DRAWN = 3 // all the candles you get to see are in
  const ASK = 3.2
  const COUNT = 3
  const GO = ASK + COUNT
  const first = GO + 0.75 // the next day lands
  const rest = first + (jump ? 1.7 : 0.35) // then the rest of the month
  const perDay = jump ? 0.085 : 0.115
  const DONE = rest + 29 * perDay
  const NAME = DONE + 0.45
  const END = NAME + 2.6

  const shown = (t: number) => {
    if (t < DRAWN) return lerp(17, SEEN, t / DRAWN)
    if (t < first) return SEEN
    if (t < rest) return SEEN + during(t, first, jump ? 0.2 : perDay)
    return Math.min(candles.length, SEEN + 1 + (t - rest) / perDay)
  }

  // The camera: pulls back as the chart draws itself, pushes in on the last
  // few days before the answer, then widens again as the month plays out.
  const camera = (t: number, n: number) => {
    const push = ease.inOut(during(t, GO, 0.6))
    const widen = ease.inOut(during(t, rest, DONE - rest))
    const drawing = Math.max(30, n + 3)
    return { from: lerp(lerp(0, 45, push), 36, widen), to: lerp(lerp(drawing, 69, push), candles.length + 1, widen) }
  }

  const lines: Line[] = [
    { at: 0, text: options.hook ?? hookFor(w), instant: true },
    { at: ASK, text: 'Buy, sell or skip?', width: 700 },
    { at: GO, text: jump ? 'The next morning…' : 'Here’s what happened next.' },
    jump
      ? { at: first + 0.1, figure: { text: signed(nextDay), color: color(nextDay) }, text: 'in a single day.' }
      : { at: DONE - 0.1, figure: { text: signed(after), color: color(after) }, text: 'in the next 30 trading days.' },
    { at: NAME, text: [{ text: `That was ${company},\n` }, { text: `${longDate(w.decision)}.`, color: INK.soft }], size: 80 },
  ]

  const ending: Ending = {
    line: jump ? 'No chart saw that coming. Practice the ones you can read.' : 'Think you can read the next one?',
    where: 'Play free · link in bio',
    ...options.ending,
  }

  function draw(ctx: CanvasRenderingContext2D, t: number) {
    if (t >= END) return drawEnding(ctx, t - END, ending)
    drawBackdrop(ctx)
    drawTopRow(ctx, options.series ?? 'Real stock, real day')
    drawHeadline(ctx, lines, t, END)
    if (t >= ASK && t < GO) drawCountdown(ctx, 908, 372, GO - t, COUNT)

    const n = shown(t)
    const day = Math.min(30, Math.floor(n - SEEN + 0.5))
    const last = candles[Math.min(candles.length, SEEN + Math.max(0, day)) - 1]
    const latest = candles[Math.min(SEEN, Math.round(n)) - 1].close // the price keeps up with the chart as it draws
    const pct = (last.close / entry - 1) * 100
    const named = during(t, NAME, 0.3) >= 0.5
    // The big day lands hard: a short, fading shake.
    const since = t - first
    const shake = jump && since > 0.04 && since < 0.55 ? (1 - since / 0.55) ** 2 * 18 : 0

    around(ctx, W / 2, CARD.y + CARD.h / 2, { dx: Math.sin(t * 95) * shake, dy: Math.cos(t * 71) * shake * 0.6 }, () =>
      drawCard(
        ctx,
        CARD,
        {
          left: 'Real stock · Daily',
          pill: named ? w.ticker : 'Ticker hidden',
          pillColor: named ? color(after) : undefined,
          price: day > 0 ? last.close : latest,
          priceLabel: day > 0 ? `Day ${day}` : 'Last close, split-adjusted',
          right: t < GO ? 'What’s your call?' : undefined,
          figure: day > 0 ? { text: signed(pct), color: color(pct) } : undefined,
        },
        () => {
          const box = chartBox(CARD)
          const { from, to } = camera(t, n)
          const view: View = { box, range: cameraRange(candles, from, n), slots: to - from, from, axis: true }
          const scale = scaleOf(view)
          drawGrid(ctx, view, scale)
          drawFuture(ctx, view, scale, SEEN - 1, ease.out(during(t, GO, 0.5)))
          ctx.save()
          ctx.beginPath()
          ctx.rect(box.x, box.y - 14, scale.plot + 2, box.h + 28)
          ctx.clip()
          drawEntry(ctx, scale, box, entry, during(t, GO + 0.2, 0.45))
          if (jump) drawDrop(ctx, scale, entry, candles[SEEN].close, during(t, first - 0.04, 0.22))
          drawCandles(ctx, scale, candles, n, { from: Math.floor(from) })
          ctx.restore()
        },
      ),
    )

    // The buttons swell with each second; at the end, the one that paid lights up.
    const beat = t >= ASK && t < GO ? 1 - during((t - ASK) % 1, 0, 0.35) : 0
    const paid = ease.out(during(t, NAME - 0.3, 0.35))
    drawButtons(ctx, CARD.y + CARD.h + 34, { beat, lit: paid > 0 ? (rose ? 'buy' : 'sell') : null, litBy: paid })
  }

  const all = rangeOf(candles)
  const pitch = (i: number, spread: number) => ((candles[Math.min(candles.length - 1, i)].close - all.min) / (all.max - all.min)) * spread - spread / 3
  const cues: Cue[] = [
    ...Array.from({ length: 24 }, (_, k): Cue => {
      const at = 0.06 + (k / 24) * (DRAWN - 0.1)
      return { at, sound: 'tick', pitch: pitch(Math.round(shown(at)), 15), gain: 0.5 }
    }),
    ...[0, 1, 2].map((k): Cue => ({ at: ASK + k, sound: 'beep' })),
    { at: GO, sound: 'go' },
    ...(jump ? [{ at: first + 0.03, sound: 'hit' } as Cue] : []),
    ...Array.from({ length: 15 }, (_, k): Cue => ({ at: rest + k * 2 * perDay, sound: 'tick', pitch: pitch(SEEN + 1 + k * 2, 17), gain: 0.55 })),
    { at: NAME - 0.25, sound: rose ? 'win' : 'lose' },
    { at: END + 0.55, sound: 'swipe' },
    { at: END + 1.2, sound: 'swipe' },
  ]

  return { length: END + END_LENGTH, draw, cues, cover: 2.7 }
}

// The price at the moment of the call, carried across the month that follows.
function drawEntry(ctx: Ctx, scale: Scale, box: Box, price: number, drawn: number) {
  if (drawn <= 0) return
  const x = scale.x(SEEN - 1)
  ctx.save()
  ctx.strokeStyle = '#e6e6e6'
  ctx.lineWidth = 3
  ctx.setLineDash([4, 11])
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x, scale.y(price))
  ctx.lineTo(lerp(x, box.x + scale.plot, ease.out(drawn)), scale.y(price))
  ctx.stroke()
  ctx.restore()
}

// A big overnight move is mostly empty space on the chart, so fill it in: a
// block from the last close to the next day's.
function drawDrop(ctx: Ctx, scale: Scale, from: number, to: number, drawn: number) {
  if (drawn <= 0) return
  const y1 = scale.y(from)
  const y2 = lerp(y1, scale.y(to), ease.out(drawn))
  const left = scale.x(SEEN - 0.5)
  ctx.save()
  ctx.fillStyle = to >= from ? 'rgba(61, 220, 151, 0.2)' : 'rgba(239, 91, 82, 0.22)'
  ctx.fillRect(left, Math.min(y1, y2), scale.slot, Math.abs(y2 - y1))
  ctx.restore()
}
