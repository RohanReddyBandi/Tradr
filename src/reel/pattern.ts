import { annotate, measureOf, type Measure, type Note } from '../lib/annotate'
import { chartExample } from '../lib/examples'
import { entryByKey, type LibraryEntry } from '../lib/library'
import { examplesOf, followThrough, patternSize } from '../lib/patternStudy'
import { SPOT } from '../lib/spotting'
import { aOrAn, the } from '../lib/words'
import { COLORS } from '../theme'
import { cameraRange, drawCandles, drawFuture, drawGrid, drawNotes, mixRange, rangeOf, scaleOf, type View } from './chart'
import { clamp, drawText, during, ease, fade, INK, lerp, SAFE, type Box } from './kit'
import { drawBackdrop, drawCard, drawEnding, drawHeadline, drawTopRow, END_LENGTH, PLAY_FREE, type Ending, type Line } from './parts'
import type { Cue, Reel } from './reel'

// "Learn the bull flag": one pattern, taught in about twenty seconds. The
// chart draws itself, each thing to look for is written and marked on the
// chart in turn, price plays out to the target, and then the trap.

export interface PatternOptions {
  hook?: string
  ending?: Partial<Ending>
  seed?: number // candlesticks: which drawing of it to use
}

const BIG: Box = { x: SAFE.left, y: 574, w: SAFE.right - SAFE.left, h: 900 }

const firstSentence = (text: string) => text.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? text
// Long enough to read, short enough to keep watching.
const readTime = (text: string) => clamp(0.9 + text.length / 24, 1.8, 4)

// Which step a mark belongs to: the first one whose words mention it.
const MENTIONS: Record<string, RegExp> = {
  neckline: /neckline|rim|between them/i,
  pole: /pole|rally|surge|plunge|sharp|fast/i,
  marker: /high|low|peak|top|bottom|shoulder|head|swing|bounce|dip|turn|twice|times|once/i,
  support: /floor|support|lows|lower line|bottom line|rising|channel|flag|lines|edge|range|bounc/i,
  resistance: /ceiling|resistance|highs|upper line|top line|falling|channel|flag|lines|edge|range|pushed back/i,
  curve: /round|curve|cup|bowl|slow|u-shape/i,
}
function stepFor(note: Note, steps: string[]) {
  const kind = note.kind === 'hline' || note.kind === 'line' ? (note.role === 'trend' ? 'support' : note.role) : note.kind
  const found = MENTIONS[kind] ? steps.findIndex((text) => MENTIONS[kind].test(text)) : 0
  return found >= 0 ? found : kind === 'marker' ? 0 : steps.length - 1
}

// How far the target is, to finish "a move up about as...".
const HOW_FAR: Record<Measure, string> = {
  neckline: 'tall as the pattern',
  width: 'tall as the pattern',
  channel: 'wide as the channel',
  trendline: 'far as price had strayed from the line',
  pole: 'long as the flagpole',
}

// The opening line, if you don't write one.
export const patternHook = (name: string) => `Learn ${the(name)} in 20 seconds.`

export function patternReel(key: string, options: PatternOptions = {}): Reel {
  const entry = entryByKey(key) as LibraryEntry
  const chart = entry.kind === 'chart'
  const { candles, shapes } = chart ? chartExample(key)! : examplesOf(key, options.seed ?? 3, 1)[0]
  const last = candles.length - 1
  const measure = chart ? measureOf(key) : null
  const { notes: all, target } = annotate(shapes, candles, entry.bias, chart ? { arrow: true, measure } : {})
  const future = followThrough({ candles, shapes }, entry.bias, 5, target)
  const everything = [...candles, ...future]
  const up = entry.bias === 'bullish'

  // The markup comes in with the steps, left to right; the target and the
  // arrow wait for the ending.
  const where = (n: Note) => (n.kind === 'hline' ? n.from : n.kind === 'line' ? Math.min(n.from.index, n.to.index) : n.kind === 'marker' || n.kind === 'arrow' ? n.at.index : n.kind === 'box' ? n.from : n.kind === 'curve' ? n.points[0].index : 0)
  const late = (n: Note) => n.kind === 'arrow' || (n.kind === 'hline' && n.role === 'target')
  const notes = all.filter((n) => n.kind !== 'vline' && n.kind !== 'tag').map((n) => (n.kind === 'box' ? { ...n, label: entry.name } : n))
  const early = notes.filter((n) => !late(n)).sort((a, b) => where(a) - where(b))

  const steps = (SPOT[key] ?? [entry.meaning]).slice(0, 3)
  const DRAWN = 2.7
  let clock = DRAWN + 0.25
  const stepAt = steps.map((text) => {
    const at = clock
    clock += readTime(text)
    return at
  })
  const GO = clock
  const PLAYED = GO + 0.5 + future.length * 0.13
  const TRAP = PLAYED + 0.9
  const trap = firstSentence(entry.trap)
  const END = TRAP + readTime(trap) + 0.4

  // Mark each thing as its step talks about it; steps share their time between
  // the marks that belong to them.
  const stepOf = new Map(early.map((n) => [n, stepFor(n, steps)] as const))
  const noteAt = new Map<Note, number>()
  early.forEach((n) => {
    const step = stepOf.get(n)!
    const mates = early.filter((m) => stepOf.get(m) === step)
    noteAt.set(n, stepAt[step] + 0.25 + mates.indexOf(n) * 0.3)
  })
  notes.filter(late).forEach((n) => noteAt.set(n, GO + 0.1))

  const title: Line = { at: 0, text: options.hook ?? patternHook(entry.name), instant: true }
  const lines: Line[] = [
    title,
    ...steps.map((text, k): Line => ({ at: stepAt[k], text, size: text.length > 62 ? 66 : 76 })),
    {
      at: GO,
      text:
        entry.bias === 'neutral'
          ? 'On its own it points neither way. Wait for price to pick a side.'
          : target && measure
            ? `Traders look for a move ${up ? 'up' : 'down'} about as ${HOW_FAR[measure]}.`
            : `Traders take it as a sign price could head ${up ? 'higher' : 'lower'}.`,
      size: 72,
    },
    { at: TRAP, text: [{ text: 'The trap:', color: COLORS.marker }, { text: trap }], size: trap.length > 70 ? 62 : 72 },
  ]
  const ending: Ending = { line: `Now spot ${aOrAn(entry.name)} on a real chart.`, where: PLAY_FREE, ...options.ending }

  const shown = (t: number) => (t < GO + 0.5 ? lerp(last * (chart ? 0.45 : 0.6), candles.length, clamp(t / DRAWN)) : candles.length + (t - GO - 0.5) / 0.13)
  const whole = rangeOf(candles, [], 0.14)
  const full = rangeOf(everything, target ? [target] : [], 0.1)

  function draw(ctx: CanvasRenderingContext2D, t: number, cover = false) {
    if (t >= END) return drawEnding(ctx, t - END, ending)
    drawBackdrop(ctx)
    drawTopRow(ctx, chart ? 'Chart patterns' : 'Candlesticks')
    drawHeadline(ctx, cover ? [title] : lines, t, END)
    const n = Math.min(everything.length, shown(t))
    const open = ease.inOut(during(t, GO, 0.6))
    drawCard(ctx, BIG, { left: entry.name, pill: { bullish: 'Bullish', bearish: 'Bearish', neutral: 'Neutral' }[entry.bias], pillColor: { bullish: COLORS.up, bearish: COLORS.down, neutral: INK.soft }[entry.bias] }, () => {
      const box: Box = { x: BIG.x + 30, y: BIG.y + 120, w: BIG.w - 60, h: BIG.h - 170 }
      const settle = ease.inOut(during(t, DRAWN - 1.2, 1.2))
      // A candlestick is all about its shape, so the camera goes in close for it.
      const close = chart ? 0 : ease.inOut(during(t, stepAt[1] ?? DRAWN, 0.8)) * (1 - open)
      const from = lerp(0, last - patternSize(key) - 0.9, close)
      const to = lerp(lerp(lerp(Math.max(24, Math.min(n, candles.length) + 3), candles.length + 3, settle), last + 1.9, close), everything.length + 1.5, open)
      const settled = mixRange(cameraRange(candles, 0, Math.min(n, candles.length), 0.14), whole, settle)
      const range = mixRange(mixRange(settled, cameraRange(candles, Math.max(0, from), candles.length, 0.22), close), full, open)
      const view: View = { box, range, slots: to - from, from }
      const scale = scaleOf(view)
      drawGrid(ctx, view, scale)
      drawFuture(ctx, view, scale, last, open)
      ctx.save()
      ctx.beginPath()
      ctx.rect(box.x, BIG.y + 100, box.w, BIG.h - 110)
      ctx.clip()
      drawCandles(ctx, scale, everything, n)
      ctx.restore()
      drawNotes(ctx, view, scale, notes, everything, (k) => during(t, noteAt.get(notes[k]) ?? 0, 0.7))
    })
    if (cover) return
    // One number per step, so you know how much is left.
    fade(ctx, during(t, stepAt[0], 0.3) * (1 - during(t, GO, 0.3)), () => {
      const now = stepAt.findLastIndex((at) => t >= at)
      steps.forEach((_, k) => drawText(ctx, String(k + 1), SAFE.right - 40 * (steps.length - k), BIG.y - 56, 40, { size: 30, weight: 700, color: k === now ? INK.text : INK.dim, align: 'right' }))
    })
  }

  const pitch = (i: number) => {
    const c = everything[Math.min(everything.length - 1, i)]
    return ((c.close - full.min) / (full.max - full.min)) * 15 - 5
  }
  const cues: Cue[] = [
    ...Array.from({ length: 20 }, (_, k): Cue => {
      const at = 0.05 + (k / 20) * (DRAWN - 0.1)
      return { at, sound: 'tick', pitch: pitch(Math.round(shown(at))), gain: 0.45 }
    }),
    ...notes.map((n): Cue => ({ at: noteAt.get(n)! + 0.05, sound: n.kind === 'marker' ? 'pop' : 'draw', gain: 0.8 })),
    ...Array.from({ length: Math.floor(future.length / 1) }, (_, k): Cue => ({ at: GO + 0.5 + k * 0.13, sound: 'tick', pitch: pitch(candles.length + k), gain: 0.5 })),
    ...(target ? [{ at: PLAYED + 0.05, sound: up ? 'win' : 'lose' } as Cue] : []),
    { at: END + 0.55, sound: 'swipe' },
    { at: END + 1.2, sound: 'swipe' },
  ]
  // The cover: everything marked up, under the lesson's name.
  const cover = GO - 0.3
  return { length: END + END_LENGTH, draw, cues, cover, drawCover: (ctx) => draw(ctx, cover, true) }
}
