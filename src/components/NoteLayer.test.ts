import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { annotate, measureOf } from '../lib/annotate'
import { candleExample, chartExample } from '../lib/examples'
import { overlap, type Box } from '../lib/labels'
import { LIBRARY, type LibraryEntry } from '../lib/library'
import { ExitDrill } from '../pages/learn/ExitDrill'
import { HeroChart } from '../pages/learn/PatternChart'

// There's no browser here to measure the page, so the chart is told how wide it is.
const chart = vi.hoisted(() => ({ width: 346 }))
vi.mock('./chartScale', async (original) => ({ ...(await original<typeof import('./chartScale')>()), useWidth: () => chart.width, questionChartHeight: () => 320 }))
afterEach(() => void vi.restoreAllMocks())

const PHONE = 346
const COMPUTER = 700
const AXIS = 56

// What a drawn page has on its chart.
function read(html: string) {
  const elements = (tag: string) =>
    [...html.matchAll(new RegExp(`<${tag} ([^>]*?)/?>(?:([^<]*)</${tag}>)?`, 'g'))].map(([, attributes, text]) => ({ text, get: (name: string) => attributes.match(new RegExp(`(?:^| )${name}="([^"]*)"`))?.[1] ?? '' }))
  const words = elements('text')
    .filter((t) => t.get('paint-order') === 'stroke')
    .map(({ text, get }) => {
      const size = Number(get('font-size'))
      const wide = text.length * size * 0.72
      return { text, color: get('fill'), box: { x: Number(get('x')) - wide / 2, y: Number(get('y')) - size * 0.75, width: wide, height: size * 0.75 } as Box }
    })
  const numbers = elements('circle').map(({ get }): Box => ({ x: Number(get('cx')) - 9, y: Number(get('cy')) - 9, width: 18, height: 18 }))
  const lines = elements('line')
    .filter((l) => l.get('stroke-linecap') === 'round')
    .map(({ get }) => ({ color: get('stroke'), ends: ['x1', 'y1', 'x2', 'y2'].map((k) => Number(get(k))) }))
  return { words, numbers, lines }
}

// The closest any of these lines gets to a box, and where.
function nearest(box: Box, lines: number[][]): { gap: number; y: number } | null {
  const spots = lines.flatMap(([x1, y1, x2, y2]) =>
    Array.from({ length: 101 }, (_, k) => {
      const [x, y] = [x1 + ((x2 - x1) * k) / 100, y1 + ((y2 - y1) * k) / 100]
      return { gap: Math.hypot(Math.max(box.x - x, 0, x - box.x - box.width), Math.max(box.y - y, 0, y - box.y - box.height)), y }
    }),
  )
  return spots.length ? spots.reduce((best, spot) => (spot.gap < best.gap ? spot : best)) : null
}

function draw(entry: LibraryEntry, width: number) {
  chart.width = width
  const example = (entry.kind === 'candle' ? candleExample(entry.key) : chartExample(entry.key))!
  const html = renderToStaticMarkup(createElement(HeroChart, { entry, example, height: entry.kind === 'chart' ? 400 : 330 }))
  const { notes } = annotate(example.shapes, example.candles, entry.bias, { arrow: entry.kind === 'chart', measure: measureOf(entry.key) })
  return { ...read(html), notes }
}

describe('the words and lines on a lesson’s chart', () => {
  it.each([PHONE, COMPUTER])('says everything there is to say, at %i px', (width) => {
    for (const entry of LIBRARY) {
      const { words, notes } = draw(entry, width)
      const wanted = notes.flatMap((n) => (n.kind === 'hline' || n.kind === 'line' ? (n.label ?? []) : n.kind === 'marker' ? (n.caption ?? []) : []))
      expect(words.map((w) => w.text).sort(), entry.name).toEqual(wanted.map((w) => w.toUpperCase()).sort())
    }
  })

  it.each([PHONE, COMPUTER])('keeps words apart, off the numbers and on the chart, at %i px', (width) => {
    for (const entry of LIBRARY) {
      const { words, numbers } = draw(entry, width)
      for (const [k, { text, box }] of words.entries()) {
        const name = `${entry.name}: ${text}`
        expect(box.x, name).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width, name).toBeLessThanOrEqual(width - AXIS)
        for (const other of [...words.slice(k + 1).map((w) => w.box), ...numbers]) expect(overlap(box, other), name).toBe(0)
      }
    }
  })

  it('draws every line from end to end', () => {
    for (const entry of LIBRARY) {
      const { lines, notes } = draw(entry, PHONE)
      expect(lines.length, entry.name).toBe(notes.filter((n) => n.kind === 'hline' || n.kind === 'line').length)
      for (const { ends: [x1, y1, x2, y2] } of lines) {
        expect(Math.hypot(x2 - x1, y2 - y1), entry.name).toBeGreaterThan(12)
        for (const n of [x1, y1, x2, y2]) expect(Number.isFinite(n), entry.name).toBe(true)
      }
    }
  })
})

describe('the chart in the stop loss drill', () => {
  it('leaves the lines you drag, and their tags, clear of words that name something else', () => {
    chart.width = PHONE
    const nothing = () => {}
    for (let k = 0; k < 120; k++) {
      vi.spyOn(Math, 'random').mockReturnValue((k * 0.618 + 0.137) % 1) // the chart it deals
      const html = renderToStaticMarkup(createElement(ExitDrill, { onRoundDone: nothing, onRunDone: nothing, onExit: nothing }))
      const { words, numbers, lines } = read(html)
      const levels = [
        ...[...html.matchAll(/role="slider"[^>]*style="top:([\d.]+)px[^"]*height:([\d.]+)px"/g)].map((m) => ({ y: Number(m[1]) + Number(m[2]) / 2, tag: 34 })),
        { y: Number(html.match(/style="top:([\d.]+)px;right:8px[^"]*">Entry</)![1]), tag: 48 },
      ]
      expect(levels, `chart ${k}`).toHaveLength(3)
      const plot = PHONE - AXIS
      for (const { y, tag } of levels) {
        const tagBox = { x: plot - 8 - tag, y: y - 11, width: tag, height: 22 }
        for (const box of numbers) expect(overlap(box, tagBox), `chart ${k}`).toBe(0)
        for (const { text, box } of words) {
          expect(overlap(box, tagBox), `chart ${k}: ${text}`).toBe(0)
          expect(overlap(box, { x: 0, y: y - 0.75, width: plot, height: 1.5 }), `chart ${k}: ${text}`).toBe(0)
        }
      }
      // A word is right beside the line it names, or past its numbers. Never past one of those lines too.
      for (const { text, color, box } of words) {
        const near = nearest(box, lines.filter((l) => l.color === color).map((l) => l.ends))
        if (!near || near.gap < 15) continue
        const middle = box.y + box.height / 2
        expect(levels.filter(({ y }) => y > Math.min(near.y, middle) && y < Math.max(near.y, middle)), `chart ${k}: ${text}`).toEqual([])
      }
    }
  })
})
