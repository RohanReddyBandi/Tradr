import type { Candle, Decision, RealInfo } from '../types'
import { BRAND } from '../brand'
import type { Breakdown } from '../lib/analyze'
import { GRADE_LABEL, isGoodGrade } from '../lib/analyze'
import type { ChartCard } from '../types'
import { COLORS } from '../theme'
import { cameraRange, drawCandles, drawFuture, drawGrid, drawLevel, mixRange, rangeOf, scaleOf, type View } from './chart'
import { longDate } from './guess'
import { around, clamp, during, ease, fade, INK, lerp, type Box, type Ctx, type Rich } from './kit'
import { CARD, chartBox, drawBackdrop, drawCard, drawEnding, drawHeadline, drawPlayer, drawStamp, drawTopRow, END_LENGTH, type Line } from './parts'
import type { Cue, Reel } from './reel'

// A player's own trade, told in about ten seconds: the chart, their call, the
// stop and target they set, and how it went. It's written in the first person,
// because they're the one posting it.

export interface TradeStory {
  player: { name: string; avatar: number }
  candles: Candle[]
  future: Candle[]
  decision: Decision
  levels: { stop: number; target: number } | null
  exit: { index: number; price: number; reason: 'stop' | 'target' | 'end' } | null
  r: number | null
  pct: number // what the position made, or for a skip, how far price moved
  grade: string
  good: boolean
  name: string // the pattern, or "No clear setup"
  real: RealInfo | null
}

export function tradeStory(card: ChartCard, b: Breakdown, player: TradeStory['player']): TradeStory {
  return {
    player,
    candles: card.candles,
    future: card.future,
    decision: b.decision,
    levels: b.plan && { stop: b.plan.stop, target: b.plan.target },
    exit: b.result && b.result.exit,
    r: b.result ? b.result.r : null,
    pct: b.plan ? (b.pnl / b.plan.size) * 100 : b.movePct,
    grade: GRADE_LABEL[b.grade],
    good: isGoodGrade(b.grade),
    name: card.setup.name,
    real: card.real ?? null,
  }
}

const SAID: Record<Decision, string> = { buy: 'I bought this chart.', sell: 'I shorted this chart.', skip: 'I skipped this chart.' }
const signed = (v: number, digits: number) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(digits)}`
const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')

export function tradeReel(s: TradeStory): Reel {
  const seen = s.candles.length
  const everything = [...s.candles, ...s.future]
  const entry = s.candles[seen - 1].close
  const { decision, exit, levels } = s
  // The replay runs a little past the exit, or to the end if there wasn't one.
  const days = exit && exit.reason !== 'end' ? Math.min(s.future.length, exit.index + 4) : s.future.length
  const outAt = exit ? exit.index + 1 : days

  const DRAWN = 1.7
  const CALL = 1.45 // the stamp lands
  const PLAN = 2.05
  const GO = levels ? 3.35 : 2.6
  const START = GO + 0.45
  const perDay = clamp(2.8 / days, 0.09, 0.2)
  const OUT = START + outAt * perDay
  const DONE = START + days * perDay
  const RESULT = Math.max(OUT, DONE - 0.5) + 0.15
  const NAME = RESULT + 1.75
  const END = NAME + 1.7

  const shown = (t: number) => (t < START ? lerp(seen * 0.4, seen, ease.inOut(clamp(t / DRAWN))) : Math.min(seen + days, seen + (t - START) / perDay))

  const won = s.pct >= 0
  const tone = decision === 'skip' ? INK.text : won ? COLORS.up : COLORS.down
  const how: Rich = !exit
    ? 'is how far price moved without me.'
    : exit.reason === 'target'
      ? `Target hit on day ${exit.index + 1}.`
      : exit.reason === 'stop'
        ? `Stopped out on day ${exit.index + 1}.`
        : 'Closed after 30 days.'
  const what: Rich = s.real
    ? [{ text: `It was ${s.real.name.replace(/ \(.*\)$/, '')},\n` }, { text: `${longDate(s.real.decision)}.`, color: INK.soft }]
    : /^no |chop|range/i.test(s.name)
      ? 'There was no clear setup here.'
      : [{ text: `It was ${article(s.name)}` }, { text: `${s.name.toLowerCase()}.` }]
  const lines: Line[] = [
    { at: 0, text: SAID[decision], instant: true },
    ...(levels ? [{ at: PLAN, text: [{ text: 'Stop here.', color: COLORS.down }, { text: 'Target here.', color: COLORS.up }] as Rich }] : []),
    { at: GO, text: 'Then the next month played out.' },
    { at: RESULT, figure: { text: `${signed(s.pct, 1)}%`, color: tone }, text: s.r !== null ? [{ text: `${signed(s.r, 1)}R.`, color: tone }, { text: how as string }] : how, size: 58 },
    { at: NAME, text: what, size: 80 },
  ]

  // Far-off levels would squash the chart, so only nearby ones are in frame.
  const usual = rangeOf(s.candles, [], 0)
  const tall = usual.max - usual.min
  const near = levels ? [levels.stop, levels.target].filter((p) => p > usual.min - tall * 0.9 && p < usual.max + tall * 0.9) : []
  const inFrame = (p: number) => near.includes(p)
  // How much of the chart is in view for the replay: a quick trade gets a closer look.
  const ahead = Math.max(days + 1.5, 13)
  const behind = clamp(Math.round(ahead * 1.25), 16, Math.min(36, seen - 1))

  function draw(ctx: Ctx, t: number) {
    if (t >= END) return drawEnding(ctx, t - END, { line: 'Same chart. Can you beat me?', where: BRAND.site.replace(/^https?:\/\//, '') })
    drawBackdrop(ctx)
    drawTopRow(ctx, s.real ? 'Real stock, real day' : 'Practice trade')
    drawHeadline(ctx, lines, t, END)

    const n = shown(t)
    const day = Math.max(0, Math.min(days, Math.floor(n - seen + 0.5)))
    const last = everything[seen + day - 1]
    const move = ((last.close - entry) / entry) * 100 * (decision === 'sell' ? -1 : 1)
    drawCard(
      ctx,
      CARD,
      {
        left: `${seen} days of prices`,
        pill: t >= NAME && s.real ? s.real.ticker : 'Ticker hidden',
        pillColor: t >= NAME && s.real ? COLORS.up : undefined,
        price: day ? last.close : everything[Math.min(seen, Math.max(1, Math.round(n))) - 1].close,
        priceLabel: day ? `Day ${day}` : 'Entry',
        figure: day && t < RESULT ? { text: `${signed(move, 1)}%`, color: move >= 0 ? COLORS.up : COLORS.down } : undefined,
      },
      () => {
        const box: Box = chartBox(CARD)
        const settle = ease.inOut(during(t, DRAWN - 0.7, 0.7))
        const planned = ease.inOut(during(t, PLAN - 0.1, 0.5))
        // Room for the month ahead opens up with the plan, so its lines have somewhere to go.
        const open = ease.inOut(during(t, levels ? PLAN - 0.15 : GO, 0.6))
        const from = lerp(0, seen - behind, open)
        const to = lerp(lerp(Math.max(26, Math.min(n, seen) + 3), seen + 3, settle), seen + ahead, open)
        // Fits whatever is in view, plus the stop and target once they're drawn.
        const range = mixRange(cameraRange(everything, from, n, 0.08), cameraRange(everything, from, n, 0.08, near), planned)
        const view: View = { box, range, slots: to - from, from, axis: true }
        const scale = scaleOf(view)
        drawGrid(ctx, view, scale)
        drawFuture(ctx, view, scale, seen - 1, open)
        if (levels) {
          const start = Math.max(from + 2, seen - 1)
          const tagged = (p: number, color: string, tag: string, delay: number) => inFrame(p) && drawLevel(ctx, view, scale, p, { color, tag, from: start, drawn: during(t, PLAN + delay, 0.5) })
          tagged(levels.stop, COLORS.down, 'SL', 0)
          tagged(levels.target, COLORS.up, 'TP', 0.35)
          drawLevel(ctx, view, scale, entry, { color: '#d9d9d9', from: start, dash: false, drawn: during(t, PLAN - 0.25, 0.4) })
        }
        ctx.save()
        ctx.beginPath()
        ctx.rect(box.x, box.y - 14, scale.plot + 2, box.h + 28)
        ctx.clip()
        // Anything after you were out is dimmed: it happened without you.
        const live = seen + outAt
        drawCandles(ctx, scale, everything, Math.min(n, live), { from: Math.floor(from) })
        if (n > live) drawCandles(ctx, scale, everything, n, { from: live, dim: 0.55 })
        ctx.restore()
        if (exit && t >= OUT) drawExit(ctx, scale.x(seen + exit.index), scale.y(exit.price), tone, during(t, OUT, 0.35))
      },
    )
    if (t < GO + 0.2) fade(ctx, 1 - during(t, GO, 0.2), () => drawStamp(ctx, decision, decision === 'sell' ? CARD.x + CARD.w - 230 : CARD.x + 230, CARD.y + 250, during(t, CALL, 0.22), decision === 'sell' ? 0.16 : -0.16))
    drawPlayer(ctx, CARD.y + CARD.h + 36, s.player, { text: s.grade, color: s.good ? COLORS.up : '#f5a524', by: during(t, RESULT + 0.5, 0.3) })
  }

  const all = rangeOf(everything)
  const pitch = (i: number) => ((everything[Math.min(everything.length - 1, i)].close - all.min) / (all.max - all.min)) * 16 - 5
  const cues: Cue[] = [
    ...Array.from({ length: 14 }, (_, k): Cue => {
      const at = 0.05 + (k / 14) * (DRAWN - 0.15)
      return { at, sound: 'tick', pitch: pitch(Math.round(shown(at))), gain: 0.45 }
    }),
    { at: CALL + 0.06, sound: 'pop', pitch: decision === 'sell' ? -5 : 2 },
    ...(levels ? [{ at: PLAN, sound: 'draw' } as Cue, { at: PLAN + 0.35, sound: 'draw' } as Cue] : []),
    ...Array.from({ length: Math.min(days, 30) }, (_, k): Cue => ({ at: START + (k + 0.5) * perDay, sound: 'tick', pitch: pitch(seen + k), gain: 0.5 })),
    { at: RESULT, sound: decision === 'skip' ? 'go' : won ? 'win' : 'lose' },
    { at: END + 0.55, sound: 'swipe' },
    { at: END + 1.2, sound: 'swipe' },
  ]
  return { length: END + END_LENGTH, draw, cues, cover: NAME - 0.25 }
}

// Where the trade closed: a ring that lands on the exit price.
function drawExit(ctx: Ctx, x: number, y: number, color: string, landed: number) {
  around(ctx, x, y, { scale: lerp(2, 1, ease.land(clamp(landed))) }, () => {
    ctx.save()
    ctx.globalAlpha *= clamp(landed * 2)
    ctx.beginPath()
    ctx.arc(x, y, 17, 0, Math.PI * 2)
    ctx.fillStyle = COLORS.card
    ctx.fill()
    ctx.lineWidth = 7
    ctx.strokeStyle = color
    ctx.stroke()
    ctx.restore()
  })
}
