import { BRAND } from '../brand'
import { formatR } from '../format'
import type { PublicProfile } from '../lib/profileLink'
import { COLORS } from '../theme'
import { around, clamp, drawText, during, ease, fade, INK, lerp, measure, roundRect, SAFE, type Box, type Ctx } from './kit'
import { CARD, drawAvatar, drawBackdrop, drawTopRow } from './parts'
import type { Cue, Reel } from './reel'

// A player's profile as a picture for a story (or a few seconds of video):
// who they are, how often they read a chart right, and their paper balance.

const START = 10_000
const dollars = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`

export function profileReel(p: PublicProfile): Reel {
  const LENGTH = 6
  const up = p.balance >= START
  const tone = up ? COLORS.up : COLORS.down
  const card: Box = { ...CARD, y: 700, h: 470 }
  const change = ((p.balance - START) / START) * 100

  const facts = [
    { value: p.cards.toLocaleString('en-US'), label: p.cards === 1 ? 'card played' : 'cards played' },
    ...(p.bestR !== null ? [{ value: formatR(p.bestR), label: 'best trade' }] : []),
    { value: String(p.mastered), label: p.mastered === 1 ? 'pattern mastered' : 'patterns mastered' },
  ]

  function draw(ctx: Ctx, t: number) {
    drawBackdrop(ctx)
    drawTopRow(ctx, 'Paper trader')
    drawAvatar(ctx, p.avatar, SAFE.left, 284, 176)
    drawText(ctx, p.name, SAFE.left + 214, 326, 720, { size: p.name.length > 13 ? 66 : 88, weight: 700, tracking: -0.035, leading: 1.06 })

    // The number that matters most: how often the read was right.
    const count = ease.out(during(t, 0.15, 1.1))
    if (p.goodReads !== null) {
      const figure = `${Math.round(p.goodReads * count)}%`
      drawText(ctx, figure, SAFE.left - 6, 504, 700, { size: 172, weight: 800, tracking: -0.05, leading: 1 })
      const w = measure(ctx, `${p.goodReads}%`, { size: 172, weight: 800, tracking: -0.05 })
      drawText(ctx, 'of my calls\nwere good reads', SAFE.left + w + 30, 542, 560, { size: 46, weight: 500, color: INK.soft, leading: 1.18, tracking: -0.01 })
    } else drawText(ctx, 'I just started reading charts.', SAFE.left, 540, 900, { size: 66, weight: 700, tracking: -0.03 })

    roundRect(ctx, card, 52)
    ctx.fillStyle = COLORS.card
    ctx.fill()
    ctx.strokeStyle = '#242424'
    ctx.lineWidth = 3
    ctx.stroke()
    drawText(ctx, 'Paper balance', card.x + 44, card.y + 42, 500, { size: 32, color: INK.soft })
    drawText(ctx, dollars(lerp(START, p.balance, count)), card.x + 42, card.y + 88, 640, { size: 76, weight: 600, tracking: -0.035 })
    if (Math.abs(change) >= 0.05) drawText(ctx, `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}%`, card.x + card.w - 444, card.y + 106, 400, { size: 52, weight: 600, color: tone, align: 'right', tracking: -0.02 })
    if (p.curve.length > 1) line(ctx, p.curve, { x: card.x + 48, y: card.y + 226, w: card.w - 96, h: card.h - 284 }, ease.inOut(during(t, 0.2, 1.4)))
    else drawText(ctx, 'My first trade goes here.', card.x + 44, card.y + 290, card.w - 88, { size: 38, color: INK.dim, align: 'center' })

    const wide = (SAFE.right - SAFE.left) / facts.length
    facts.forEach((f, k) =>
      fade(ctx, during(t, 0.7 + k * 0.15, 0.4), () => {
        drawText(ctx, f.value, SAFE.left + wide * k, card.y + card.h + 44, wide, { size: 62, weight: 700, tracking: -0.03 })
        drawText(ctx, f.label, SAFE.left + wide * k, card.y + card.h + 116, wide, { size: 31, color: INK.muted })
      }),
    )

    const where = BRAND.site.replace(/^https?:\/\//, '')
    const style = { size: 36, weight: 700, color: '#04120b' }
    const w = measure(ctx, where, style) + 80
    roundRect(ctx, { x: SAFE.left, y: 1398, w, h: 88 }, 34)
    ctx.fillStyle = COLORS.up
    ctx.fill()
    drawText(ctx, where, SAFE.left, 1423, w, { ...style, align: 'center' })
  }

  // The balance over time, drawn left to right with a dot at its end.
  function line(ctx: Ctx, values: number[], box: Box, drawn: number) {
    const at = (k: number) => ({ x: box.x + (k / (values.length - 1)) * box.w, y: box.y + (1 - values[k]) * box.h })
    const reach = drawn * (values.length - 1)
    const whole = Math.floor(reach)
    const tip = whole >= values.length - 1 ? at(values.length - 1) : { x: lerp(at(whole).x, at(whole + 1).x, reach - whole), y: lerp(at(whole).y, at(whole + 1).y, reach - whole) }
    ctx.save()
    ctx.strokeStyle = tone
    ctx.lineWidth = 7
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (let k = 0; k <= whole; k++) ctx.lineTo(at(k).x, at(k).y)
    ctx.lineTo(tip.x, tip.y)
    ctx.stroke()
    ctx.restore()
    around(ctx, tip.x, tip.y, { scale: clamp(drawn * 4) }, () => {
      ctx.beginPath()
      ctx.arc(tip.x, tip.y, 14, 0, Math.PI * 2)
      ctx.fillStyle = tone
      ctx.fill()
      ctx.lineWidth = 6
      ctx.strokeStyle = COLORS.card
      ctx.stroke()
    })
  }

  const cues: Cue[] = [
    ...p.curve.map((v, k): Cue => ({ at: 0.25 + (k / Math.max(1, p.curve.length - 1)) * 1.3, sound: 'tick', pitch: v * 14 - 4, gain: 0.5 })),
    { at: 1.75, sound: up ? 'win' : 'pop' },
  ]
  return { length: LENGTH, draw, cues, cover: LENGTH - 0.1 }
}
