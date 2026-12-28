import { beforeEach, expect, it, vi } from 'vitest'

// The plugin, played by a stand-in that writes down what it's asked to do.
let asked: string[]
let ready: boolean
let working: boolean
vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({
    prepare: async ({ unit }: { unit: string }) => {
      asked.push(`prepare ${unit}`)
      ready = working
    },
    show: async () => {
      asked.push('show')
      const shown = ready
      ready = false
      return { shown }
    },
  }),
}))

const MINUTE = 60_000
let betweenCards: typeof import('./ads').betweenCards
let now: number

// Opens the app. The ads code itself is only fetched after the first card.
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.resetModules()
  asked = []
  ready = false
  working = true
  now = performance.timeOrigin + MINUTE
  vi.setSystemTime(now)
  betweenCards = (await import('./ads')).betweenCards
})

// Finishes one card a minute, and says what happened after each.
async function play(cards: number, played = 50) {
  const after: string[] = []
  for (let k = 0; k < cards; k++) {
    asked = []
    vi.setSystemTime(now)
    await betweenCards(played + k, 'mine')
    after.push(asked.join(', '))
    now += MINUTE
  }
  return after
}

it('gets an ad ready, shows it after the fifth card, then starts counting again', async () => {
  expect(await play(10)).toEqual(['', '', 'prepare mine', 'prepare mine', 'show', '', '', 'prepare mine', 'prepare mine', 'show'])
})

it('counts from when the app was opened, not from the first card', async () => {
  now = performance.timeOrigin + 2.5 * MINUTE
  vi.setSystemTime(now)
  vi.resetModules()
  betweenCards = (await import('./ads')).betweenCards
  for (let k = 0; k < 5; k++) {
    asked = []
    vi.setSystemTime(now + k * 15_000)
    await betweenCards(50, 'mine')
  }
  expect(asked).toEqual(['show'])
})

it('carries on if there’s nothing to show, and tries again after the next card', async () => {
  working = false
  expect(await play(6)).toEqual(['', '', 'prepare mine', 'prepare mine', 'show, prepare mine', 'show, prepare mine'])
  working = true
  expect(await play(3)).toEqual(['show, prepare mine', 'show', ''])
})

it('leaves new players alone', async () => {
  expect(await play(9, 1)).toEqual(Array(9).fill(''))
})
