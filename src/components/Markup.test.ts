import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { analyze, findingsToDraw } from '../lib/analyze'
import { textbookExits } from '../lib/exits'
import { makeDealer } from '../lib/generator'
import { around, isPast, overlap } from '../lib/labels'
import { makeRng } from '../lib/random'
import type { Projector } from './CandleChart'
import { Markup } from './Markup'

const SIZE = 298 // a phone's chart

// The stop and target lines on a finished card, yours and the best ones, and where their
// names went. And the ring where you got out, with the tags that could cover it.
function finished(number: number) {
  const rng = makeRng(number)
  const card = makeDealer(() => rng.range(0, 1))(number)
  const direction = card.setup.bias === 'bearish' ? 'short' : 'long'
  const entry = card.candles[card.candles.length - 1].close
  const textbook = textbookExits(card.candles, direction)
  const out = (price: number, times: number) => entry + (price - entry) * times
  const plan = { direction, entry, size: 1000, stop: out(textbook.stop, rng.range(0.4, 1.3)), target: out(textbook.target, rng.range(0.6, 1.2)) } as const
  const b = analyze(card, direction === 'short' ? 'sell' : 'buy', plan, 1000)
  const all = [...card.candles, ...card.future]
  const best = b.best!
  const prices = [...all.flatMap((c) => [c.low, c.high]), plan.stop, plan.target, best.stop, best.target ?? best.stop]
  const [min, max] = [Math.min(...prices), Math.max(...prices)]
  const slot = SIZE / (all.length + 3)
  const project: Projector = {
    width: SIZE,
    height: SIZE,
    x: (i) => (i + 1.5) * slot,
    y: (p) => SIZE * 0.12 + ((max - p) / (max - min)) * SIZE * 0.76,
    toPrice: () => 0,
    toIndex: () => 0,
  }
  const exit = { index: card.candles.length + b.result!.exit.index, price: b.result!.exit.price }
  const html = renderToStaticMarkup(
    createElement(Markup, {
      project,
      candles: all,
      entryIndex: card.candles.length - 1,
      shownCount: all.length,
      exitColor: '#fff',
      findings: findingsToDraw(card, b.findings, null),
      scanned: b.scanned,
      showFindings: true,
      activeId: null,
      levels: plan,
      best,
      exit,
      mine: null,
      mineFocus: null,
    }),
  )
  const lines = { TP: plan.target, SL: plan.stop, ...(best.target !== null && { 'Best TP': best.target }), 'Best SL': best.stop }
  const levels = Object.entries(lines).map(([name, price]) => {
    const words = [...html.matchAll(/ y="([\d.-]+)"[^>]*>([^<]+)</g)].find(([, , text]) => text.replace(/ [\d.]+$/, '') === name)
    return { name, line: project.y(price)!, middle: Number(words![1]) - 4 }
  })
  const tags = [...html.matchAll(/<rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.]+)" height="(18)" rx="5"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), width: Number(m[3]), height: Number(m[4]) }))
  return { levels, tags, moved: best.target !== null, ring: around(project.x(exit.index)!, project.y(exit.price)!, 6) }
}

const cards = Array.from({ length: 250 }, (_, k) => finished(k + 1))

describe('the stop and target on a result chart', () => {
  it('are named beside their own lines, not each other’s', () => {
    const swapped = cards.flatMap(({ levels }, k) => levels.filter(({ line, middle }) => isPast(line, middle, levels.map((l) => l.line))).map(({ name }) => `card ${k + 1}: ${name}`))
    // Now and then four lines are so close together that one of them has nowhere better.
    expect(swapped.length, swapped.join(', ')).toBeLessThanOrEqual(cards.length * 4 * 0.01)
  })

  it('have no best target when price never went your way', () => {
    expect(cards.filter((c) => !c.moved).length).toBeGreaterThan(0)
    expect(cards.every(({ tags, moved }) => tags.length === (moved ? 2 : 1))).toBe(true)
  })

  it('leave the ring where you got out in view', () => {
    const covered = cards.flatMap(({ tags, ring }, k) => (tags.some((tag) => overlap(tag, ring) > 8) ? [`card ${k + 1}`] : []))
    expect(covered.length, covered.join(', ')).toBeLessThanOrEqual(cards.length * 0.02)
  })
})
