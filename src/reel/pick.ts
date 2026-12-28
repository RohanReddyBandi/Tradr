import { annotate } from '../lib/annotate'
import { entryByKey } from '../lib/library'
import { examplesOf, nonExamples, type Specimen } from '../lib/patternStudy'
import { inSentence, isPlural, the } from '../lib/words'
import { COLORS } from '../theme'
import { drawCandles, drawGrid, drawNotes, rangeOf, scaleOf, type View } from './chart'
import { around, clamp, drawMark, drawText, during, ease, fade, INK, lerp, roundRect, SAFE, type Box, type Ctx } from './kit'
import { drawBackdrop, drawCountdown, drawEnding, drawHeadline, drawTopRow, END_LENGTH, PLAY_FREE, type Ending, type Line } from './parts'
import type { Cue, Reel } from './reel'

// "One of these is a real double bottom": two charts, three seconds, then the
// right one is marked up and the other one is explained.

export interface PickOptions {
  hook?: string
  ending?: Partial<Ending>
  seed?: number
}

const TOP: Box = { x: SAFE.left, y: 560, w: SAFE.right - SAFE.left, h: 442 }
const LOW: Box = { ...TOP, y: TOP.y + TOP.h + 28 }

// "It's a triple bottom, not a double bottom." says enough on its own.
const short = (note: string) => note.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? note

// The opening line, if you don't write one.
export const pickHook = (name: string) => (isPlural(name) ? `Only one of these shows ${inSentence(name)}. Which one?` : `One of these is a real ${inSentence(name)}. Which one?`)

export function pickReel(key: string, { hook, ending, seed = 5 }: PickOptions = {}): Reel {
  const entry = entryByKey(key)!
  const real = examplesOf(key, seed, 1)[0]
  // A near miss makes the best trap: it looks right until you check.
  const others = nonExamples(key, seed + 1)
  const fake = others.find((s) => s.kind === 'lookAlike' && s.shows && entryByKey(s.shows)?.bias === entry.bias) ?? others[0]
  const realOnTop = seed % 2 === 0
  const pair: { box: Box; tag: string; s: Specimen }[] = [
    { box: TOP, tag: 'A', s: realOnTop ? real : fake },
    { box: LOW, tag: 'B', s: realOnTop ? fake : real },
  ]
  const answer = realOnTop ? 'A' : 'B'

  const ASK = 2.6
  const COUNT = 3
  const GO = ASK + COUNT
  const WHY = GO + 2.5
  const why = short(fake.note)
  const END = WHY + clamp(1.2 + why.length / 22, 2.4, 4.2)

  const lines: Line[] = [
    { at: 0, text: hook ?? pickHook(entry.name), instant: true },
    { at: ASK, text: 'A or B?', width: 700, size: 110 },
    { at: GO, text: [{ text: answer, color: COLORS.up }, { text: `${isPlural(entry.name) ? 'shows' : 'is'} ${the(entry.name)}.` }] },
    { at: WHY, text: [{ text: `${answer === 'A' ? 'B' : 'A'}:`, color: COLORS.down }, { text: why }], size: why.length > 60 ? 62 : 76 },
  ]
  const end: Ending = { line: `Practice ${the(entry.name)} on real charts.`, where: PLAY_FREE, ...ending }

  const markup = pair.map(({ s }) =>
    annotate(s.shapes, s.candles, s.is ? entry.bias : 'neutral').notes
      // Too little room here for "Left shoulder", so the swings are only numbered.
      .filter((n) => n.kind !== 'vline' && n.kind !== 'tag' && !(n.kind === 'marker' && n.n === undefined))
      .map((n) => (n.kind === 'marker' ? { ...n, caption: undefined } : n)),
  )

  function draw(ctx: Ctx, t: number) {
    if (t >= END) return drawEnding(ctx, t - END, end)
    drawBackdrop(ctx)
    drawTopRow(ctx, 'Real or fake?')
    drawHeadline(ctx, lines, t, END, TOP)
    if (t >= ASK && t < GO) drawCountdown(ctx, 908, 372, GO - t, COUNT)
    pair.forEach(({ box, tag, s }, k) => {
      const told = ease.out(during(t, GO, 0.35))
      const off = s.is ? 0 : told
      const color = s.is ? COLORS.up : COLORS.down
      const beat = t >= ASK && t < GO ? 1 - during((t - ASK) % 1, 0, 0.35) : 0
      around(ctx, box.x + box.w / 2, box.y + box.h / 2, { scale: 1 + beat * 0.012 }, () => {
        roundRect(ctx, box, 44)
        ctx.fillStyle = COLORS.card
        ctx.fill()
        ctx.lineWidth = lerp(3, 6, told)
        ctx.strokeStyle = told > 0.4 ? color : '#242424'
        ctx.stroke()
        const inner: Box = { x: box.x + 130, y: box.y + 56, w: box.w - 164, h: box.h - 112 }
        const view: View = { box: inner, range: rangeOf(s.candles, [], 0.12), slots: s.candles.length }
        const scale = scaleOf(view)
        fade(ctx, 1 - off * 0.45, () => {
          drawGrid(ctx, view, scale, 0.7)
          drawCandles(ctx, scale, s.candles, lerp(s.candles.length * 0.72, s.candles.length, clamp((t - k * 0.12) / 1.5)))
          drawNotes(ctx, view, scale, markup[k], s.candles, (n) => during(t, (s.is ? GO + 0.25 : WHY + 0.2) + n * 0.18, 0.6), true)
        })
        // The letter, which turns into a tick or a cross.
        const cy = box.y + box.h / 2
        fade(ctx, 1 - told * 2.5, () => drawText(ctx, tag, box.x + 18, cy - 48, 100, { size: 96, weight: 800, align: 'center', color: INK.text }))
        if (told > 0.3) drawMark(ctx, s.is ? 'tick' : 'cross', box.x + 70, cy, 66, color, (told - 0.3) / 0.7)
      })
    })
  }

  const cues: Cue[] = [
    ...Array.from({ length: 18 }, (_, k): Cue => ({ at: 0.05 + (k / 18) * 1.6, sound: 'tick', pitch: (k * 7) % 12, gain: 0.35 })),
    ...[0, 1, 2].map((k): Cue => ({ at: ASK + k, sound: 'beep' })),
    { at: GO, sound: 'win' },
    { at: WHY, sound: 'pop' },
    { at: END + 0.55, sound: 'swipe' },
    { at: END + 1.2, sound: 'swipe' },
  ]
  return { length: END + END_LENGTH, draw, cues, cover: ASK - 0.3 }
}
