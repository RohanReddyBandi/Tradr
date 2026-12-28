import { expect, it } from 'vitest'
import { formatShare, monthRange } from './format'

it('writes a share of your balance the way people say it', () => {
  expect([0.005, 0.05, 0.0973, 1150.88 / 11508.84, 0.1234, 1].map(formatShare)).toEqual(['0.5%', '5%', '9.7%', '10%', '12%', '100%'])
})

it('writes a stretch of time as just its months', () => {
  expect(monthRange('2013-05-20', '2013-08-02')).toBe('May – Aug 2013')
  expect(monthRange('2010-09-01', '2011-01-31')).toBe('Sep 2010 – Jan 2011')
  expect(monthRange('2016-03-02', '2016-03-30')).toBe('Mar 2016')
})
