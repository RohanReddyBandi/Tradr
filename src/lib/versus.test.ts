import { describe, expect, it } from 'vitest'
import type { Decision } from '../types'
import { versus } from './versus'

const them = (call: Decision, r: number | null) => ({ name: 'Maya', avatar: 4, call, r })

describe('you against a friend on the same chart', () => {
  it('goes to whoever made more, for the risk they took', () => {
    expect(versus('buy', 2.1, them('buy', 1))).toMatchObject({ result: 'win', title: 'You beat Maya', line: 'You both bought it. Yours was better by 1.1R.' })
    expect(versus('sell', -1, them('sell', 0.4))).toMatchObject({ result: 'loss', title: 'Maya beat you', line: 'You both sold it. Theirs was better by 1.4R.' })
    expect(versus('buy', 1.5, them('sell', -1))).toMatchObject({ result: 'win', line: 'You went opposite ways, and yours was better by 2.5R.' })
  })

  it('counts a skip as nothing gained and nothing lost', () => {
    expect(versus('skip', null, them('buy', -1))).toMatchObject({ result: 'win', line: 'Staying out was the better call, by 1.0R.' })
    expect(versus('skip', null, them('buy', 2))).toMatchObject({ result: 'loss', line: 'They took the trade you skipped, and it paid 2.0R.' })
    expect(versus('buy', 1.2, them('skip', null))).toMatchObject({ result: 'win', line: 'You took the trade they skipped, and it paid 1.2R.' })
    expect(versus('sell', -1, them('skip', null))).toMatchObject({ result: 'loss', line: 'They stayed out of it, which was better by 1.0R.' })
  })

  it('is a tie when the results look the same on screen', () => {
    expect(versus('buy', 1.04, them('buy', 1))).toMatchObject({ result: 'tie', title: 'You tied with Maya', line: 'The same result, to a tenth of an R.' })
    expect(versus('skip', null, them('skip', null))).toMatchObject({ result: 'tie', line: 'You both stayed out.' })
    expect(versus('skip', null, them('buy', 0))).toMatchObject({ result: 'tie' })
    expect(versus('buy', 0.02, them('skip', null))).toMatchObject({ result: 'tie' })
  })

  it('always reads the same from both sides', () => {
    const calls: Decision[] = ['buy', 'sell', 'skip']
    const flipped = { win: 'loss', loss: 'win', tie: 'tie' }
    for (const a of calls) for (const b of calls) for (const ra of [-1, -0.3, 0, 0.7, 2.4]) for (const rb of [-1, 0, 0.7, 1.9]) {
      const [mine, theirs] = [a === 'skip' ? null : ra, b === 'skip' ? null : rb]
      expect(versus(b, theirs, them(a, mine)).result).toBe(flipped[versus(a, mine, them(b, theirs)).result])
    }
  })
})
