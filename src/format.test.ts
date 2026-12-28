import { expect, it } from 'vitest'
import { formatShare } from './format'

it('writes a share of your balance the way people say it', () => {
  expect([0.005, 0.05, 0.0973, 1150.88 / 11508.84, 0.1234, 1].map(formatShare)).toEqual(['0.5%', '5%', '9.7%', '10%', '12%', '100%'])
})
