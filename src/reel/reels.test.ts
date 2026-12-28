import { beforeAll, describe, expect, it } from 'vitest'
import historical from '../data/historicalCharts.json'
import { analyze } from '../lib/analyze'
import { makeDealer } from '../lib/generator'
import { LIBRARY } from '../lib/library'
import { makeRng } from '../lib/random'
import { makeRealCard, type RealWindow } from '../lib/realCards'
import { defaultPlan } from '../lib/trade'
import { isPlural, the } from '../lib/words'
import type { ChartCard, Decision } from '../types'
import { fileName, reelFor, usualHook } from '../studio/episodes'
import { captionFor, LINEUP } from '../studio/lineup'
import type { Ctx } from './kit'
import { CARD, drawHeadline } from './parts'
import { patternHook } from './pattern'
import { pickHook } from './pick'
import type { Reel } from './reel'
import { tradeReel, tradeStory } from './trade'

const windows = (historical as unknown as { windows: RealWindow[] }).windows

beforeAll(() => {
  // Pictures are drawn from path strings; the stand-in canvas only needs the name.
  if (!('Path2D' in globalThis)) Object.assign(globalThis, { Path2D: class {} })
})

// A stand-in canvas. It draws nothing, but it notices a coordinate that isn't
// a number, a negative radius, and a save() that never gets its restore().
function fakeCanvas() {
  const texts: string[] = []
  let lowest = 0 // how far down the page any words reach
  let depth = 0
  const state: Record<string, unknown> = { globalAlpha: 1, font: '10px x' }
  const ctx = new Proxy(state, {
    get(target, key: string) {
      if (key in target) return target[key]
      if (key === 'measureText')
        return (text: string) => {
          const size = Number(String(target.font).match(/([\d.]+)px/)?.[1] ?? 10)
          const width = text.length * size * 0.55
          return { width, actualBoundingBoxAscent: size * 0.7, actualBoundingBoxDescent: size * 0.2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, fontBoundingBoxAscent: size, fontBoundingBoxDescent: size * 0.25 }
        }
      return (...args: unknown[]) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${key} got ${args.join(', ')}`)
        if ((key === 'arc' && (args[2] as number) < 0) || (key === 'arcTo' && (args[4] as number) < 0)) throw new Error(`${key} with a negative radius`)
        if (key === 'save') depth++
        if (key === 'restore' && --depth < 0) throw new Error('restore without a save')
        if (key === 'fillText') {
          texts.push(args[0] as string)
          lowest = Math.max(lowest, (args[2] as number) + 0.22 * Number(String(target.font).match(/([\d.]+)px/)![1]))
        }
        if (key.startsWith('create')) return { addColorStop() {} }
      }
    },
    set(target, key: string, value) {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new Error(`${key} set to ${value}`)
      target[key] = value
      return true
    },
  }) as unknown as Ctx
  return { ctx, texts, depth: () => depth, lowest: () => lowest }
}

// Draws a video from start to finish and checks its sounds and its cover.
function watch(reel: Reel, step = 0.5) {
  const canvas = fakeCanvas()
  for (let t = 0; t < reel.length; t += step) {
    reel.draw(canvas.ctx, t)
    expect(canvas.depth(), `save and restore at ${t}s`).toBe(0)
  }
  expect(reel.cover).toBeGreaterThanOrEqual(0)
  expect(reel.cover).toBeLessThan(reel.length)
  for (const cue of reel.cues) {
    expect(cue.at).toBeGreaterThanOrEqual(0)
    expect(cue.at).toBeLessThan(reel.length)
  }
  return canvas.texts.join(' ')
}

describe('the videos', () => {
  it('keep every opening line above the chart, however long the name', () => {
    for (const { name } of LIBRARY)
      for (const text of [patternHook(name), pickHook(name)]) {
        const canvas = fakeCanvas()
        drawHeadline(canvas.ctx, [{ at: 0, text, instant: true }], 0)
        expect(canvas.lowest(), text).toBeLessThan(CARD.y)
        expect(canvas.texts.join(' '), text).toBe(text)
      }
  })

  it('teach every pattern in the library', () => {
    for (const entry of LIBRARY) {
      const reel = reelFor(`pattern:${entry.key}`, windows)
      expect(reel.length, entry.name).toBeGreaterThan(12)
      expect(reel.length, entry.name).toBeLessThan(30)
      const said = watch(reel, 1.1)
      expect(said, entry.name).toContain('trap:')
      expect(said).not.toMatch(/undefined|NaN|colour/)
    }
  })

  it('put the name of the lesson on its cover', () => {
    for (const { key, name } of LIBRARY) {
      const { ctx, texts, depth } = fakeCanvas()
      reelFor(`pattern:${key}`, windows).drawCover!(ctx)
      expect(texts.join(' '), name).toContain(patternHook(name))
      expect(depth()).toBe(0)
    }
  })

  it('ask about every chart pattern, with the right answer on either side', () => {
    for (const entry of LIBRARY.filter((e) => e.kind === 'chart')) {
      for (const seed of [5, 6]) {
        const said = watch(reelFor(`pick:${entry.key}:${seed}`, windows), 1.3)
        // Even seeds put the real one on top.
        expect(said, `${entry.name} ${seed}`).toContain(`${seed % 2 ? 'B' : 'A'} ${isPlural(entry.name) ? 'shows' : 'is'} ${the(entry.name)}.`)
      }
    }
  })

  it('play every real chart', () => {
    for (const w of windows) {
      const said = watch(reelFor(`guess:${w.ticker}:${w.decision}`, windows), 2.3)
      expect(said).not.toMatch(/undefined|NaN/)
    }
  }, 20_000)

  it('keep the stock a secret until the answer', () => {
    const window = windows.find((w) => w.ticker === 'NFLX' && w.famous)!
    const reel = reelFor(`guess:NFLX:${window.decision}`, windows)
    const { ctx, texts } = fakeCanvas()
    for (let t = 0; t < 8; t += 0.25) reel.draw(ctx, t)
    expect(texts.join(' ')).not.toMatch(/netflix|nflx/i)
    expect(watch(reel)).toMatch(/Netflix/)
  })

  it('tell any trade a player can make', () => {
    const next = makeDealer(makeRng(11).next)
    const cards: ChartCard[] = [...Array.from({ length: 25 }, (_, n) => next(n + 1)), ...windows.slice(0, 25).map((w, n) => makeRealCard(w, n + 1))]
    for (const card of cards) {
      for (const decision of ['buy', 'sell', 'skip'] as Decision[]) {
        const plan = decision === 'skip' ? null : defaultPlan(card.candles, decision === 'buy' ? 'long' : 'short', 1000)
        const story = tradeStory(card, analyze(card, decision, plan, 1000), { name: 'Rohan', avatar: 2 })
        const reel = tradeReel(story)
        expect(reel.length).toBeLessThan(16)
        const said = watch(reel, 0.7)
        expect(said).toContain('Rohan')
        expect(said).not.toMatch(/undefined|NaN/)
      }
    }
  }, 20_000)
})

describe('the line-up', () => {
  it('can all be made, once each, under its own file name', () => {
    expect(new Set(LINEUP.map((e) => e.id)).size).toBe(LINEUP.length)
    const names = LINEUP.map((e, k) => fileName(e.id, k + 1))
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) expect(name).toMatch(/^\d\d-[a-z0-9-]+$/)
    for (const e of LINEUP) {
      const { ctx, lowest } = fakeCanvas()
      expect(() => reelFor(e.id, windows, e.hook), e.id).not.toThrow()
      drawHeadline(ctx, [{ at: 0, text: e.hook ?? usualHook(e.id, windows), instant: true }], 0)
      expect(lowest(), `${e.id}: the opening line fits above the chart`).toBeLessThan(CARD.y)
    }
  })

  it('never gives the answer away in the caption', () => {
    for (const e of LINEUP.filter((x) => x.id.startsWith('guess'))) {
      const [, ticker] = e.id.split(':')
      const names = windows.filter((w) => w.ticker === ticker).flatMap((w) => w.name.match(/[A-Z][\w&-]+/g) ?? [])
      for (const word of [ticker, ...names]) {
        expect(e.caption, word).not.toContain(word)
        expect(e.hook ?? '', word).not.toContain(word)
      }
    }
  })

  // The hook and the caption quote the same move, worked out from the data.
  it('quotes the real numbers', () => {
    for (const e of LINEUP.filter((x) => x.id.startsWith('guess'))) {
      const [, ticker, day] = e.id.split(':')
      const w = windows.find((x) => x.ticker === ticker && x.decision === day)!
      const move = (w.bars[59][3] / w.bars[0][3] - 1) * 100
      for (const text of [e.caption, e.hook ?? usualHook(e.id, windows)]) {
        const quoted = text.match(/(up|down|fell) (\d+)%/i)
        if (!quoted) continue
        expect(Math.round(Math.abs(move)), text).toBe(Number(quoted[2]))
        expect(move > 0, text).toBe(quoted[1].toLowerCase() === 'up')
      }
    }
  })

  it('always says it is not advice', () => {
    for (const e of LINEUP) expect(captionFor(e)).toContain('not financial advice')
    expect(usualHook('pattern:flag', windows)).toBeTruthy()
  })
})
