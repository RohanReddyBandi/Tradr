import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isForTheScreen } from './useKeys'

// Just enough of a page: what has the focus, and whether a panel is open.
class Focused {
  kind: string
  constructor(kind: string) {
    this.kind = kind
  }
  matches(selector: string) {
    return selector.split(', ').includes(this.kind)
  }
}
let panel: object | null

beforeEach(() => {
  panel = null
  vi.stubGlobal('Element', Focused)
  vi.stubGlobal('document', { querySelector: () => panel })
})
afterEach(() => vi.unstubAllGlobals())

const press = (key: string, { on = 'body', mouse = false, ...held }: { on?: string; mouse?: boolean; metaKey?: boolean; altKey?: boolean; repeat?: boolean } = {}) =>
  isForTheScreen({ key, target: new Focused(on), ...held } as unknown as KeyboardEvent, mouse)

describe('keyboard shortcuts', () => {
  it("leaves the browser's own alone", () => {
    expect(press('ArrowLeft')).toBe(true)
    expect(press('ArrowLeft', { metaKey: true })).toBe(false)
    expect(press('ArrowLeft', { altKey: true })).toBe(false)
  })

  it('ignores a key held down from the screen before', () => {
    expect(press('Enter', { repeat: true })).toBe(false)
  })

  it('waits while a panel is open', () => {
    panel = {}
    expect(press('ArrowRight')).toBe(false)
  })

  it('stays out of the way of typing, except for Escape', () => {
    expect(press('1', { on: 'input' })).toBe(false)
    expect(press('Escape', { on: 'input' })).toBe(true)
  })

  it("lets Enter press a button you've tabbed to, but not one you only clicked", () => {
    expect(press('Enter', { on: 'button' })).toBe(false)
    expect(press('ArrowRight', { on: 'button' })).toBe(true)
    expect(press('Enter', { on: 'button', mouse: true })).toBe(true)
  })
})
