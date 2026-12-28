import { describe, expect, it } from 'vitest'
import { overlap, placeLabels, type Box } from './labels'

const box = (x: number, y: number, width = 40, height = 12): Box => ({ x, y, width, height })
const room = (extra: Partial<Parameters<typeof placeLabels>[1]> = {}) => ({ width: 300, height: 200, taken: [], candles: [], ...extra })

describe('placing labels on a chart', () => {
  it('takes the first spot when nothing is in the way', () => {
    const placed = placeLabels([{ key: 'a', spots: [box(50, 50), box(50, 80)] }], room())
    expect(placed.get('a')).toEqual(box(50, 50))
  })

  it('moves the second of two labels that want the same spot', () => {
    const placed = placeLabels(
      [
        { key: 'a', spots: [box(50, 50)] },
        { key: 'b', spots: [box(55, 52), box(55, 80)] },
      ],
      room(),
    )
    expect(overlap(placed.get('a')!, placed.get('b')!)).toBe(0)
  })

  it('prefers a spot without candles behind it', () => {
    const placed = placeLabels([{ key: 'a', spots: [box(50, 50), box(50, 80)] }], room({ candles: [box(55, 40, 6, 30), box(65, 40, 6, 30)] }))
    expect(placed.get('a')).toEqual(box(50, 80))
  })

  it('would rather cover a candle than another label', () => {
    const placed = placeLabels([{ key: 'a', spots: [box(50, 50), box(50, 80)] }], room({ taken: [box(50, 50)], candles: [box(50, 80)] }))
    expect(placed.get('a')).toEqual(box(50, 80))
  })

  it('leaves out an optional label when there is no room, and squeezes in the rest', () => {
    const labels = (optional: boolean) => placeLabels([{ key: 'a', spots: [box(50, 50)], optional }], room({ taken: [box(60, 55)] }))
    expect(labels(true).has('a')).toBe(false)
    expect(labels(false).has('a')).toBe(true)
  })

  it('keeps plain words off a line, but a tag with its own background can sit on one', () => {
    const line = { x: 0, y: 55, width: 300, height: 2 }
    const place = (bare: boolean, spots = [box(50, 50), box(50, 80)]) => placeLabels([{ key: 'a', spots, bare, optional: true }], room({ lines: [line] })).get('a')
    expect(place(true)).toEqual(box(50, 80))
    expect(place(false)).toEqual(box(50, 50))
    expect(place(true, [box(50, 50)])).toBeUndefined() // left out rather than struck through
  })

  it('keeps labels inside the chart', () => {
    const placed = placeLabels([{ key: 'a', spots: [box(290, -20)] }], room()).get('a')!
    expect(placed.x + placed.width).toBeLessThanOrEqual(300)
    expect(placed.y).toBeGreaterThanOrEqual(0)
  })
})
