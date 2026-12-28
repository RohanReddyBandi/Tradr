import { afterEach, expect, it, vi } from 'vitest'
import { bringIntoView } from './bringIntoView'

afterEach(() => vi.unstubAllGlobals())

// A page 500 px tall, scrolled down `at`, that has to show what's `from` to `to` px
// down it. Gives back where it ends up.
function slide(at: number, [from, to]: [number, number], pinned = 0) {
  const scrollBy = vi.fn()
  const page = { scrollTop: at, scrollBy, getBoundingClientRect: () => ({ top: 0, bottom: 500 }) }
  const part = { closest: () => page, getBoundingClientRect: () => ({ top: from - at, bottom: to - at }) }
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  bringIntoView(part as unknown as Element, part as unknown as Element, pinned)
  return at + (scrollBy.mock.calls[0]?.[0].top ?? 0)
}

it('stays put when the part is in view already', () => {
  expect(slide(100, [150, 400])).toBe(100)
})

it('slides down just far enough, past a button pinned over the bottom', () => {
  expect(slide(0, [300, 600])).toBe(116)
  expect(slide(0, [300, 600], 80)).toBe(196)
})

it('shows as much as fits, from its top', () => {
  expect(slide(0, [300, 1200])).toBe(284)
})

it('slides back up to what’s above', () => {
  expect(slide(600, [300, 500])).toBe(284)
})

it('goes all the way up when that’s nearly the top, so the title isn’t cut in half', () => {
  expect(slide(600, [64, 400])).toBe(0)
})
