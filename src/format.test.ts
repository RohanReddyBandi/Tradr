import { expect, it } from 'vitest'
import { formatShare, formatShares, formatSignedMoney, monthRange } from './format'

it('writes a share of your balance the way people say it', () => {
  expect([0.005, 0.05, 0.0973, 1150.88 / 11508.84, 0.1234, 1].map(formatShare)).toEqual(['0.5%', '5%', '9.7%', '10%', '12%', '100%'])
})

it('gives a share count that multiplies out to the money you made', () => {
  expect(formatShares(1000 / 245.9, 13.01, 52.91)).toBe('4.067')
  expect(formatShares(20, 1.5, 30)).toBe('20.00') // no more decimals than it needs
  const number = (text: string) => Number(text.replace('−', '-').replace(/[+$,]/g, ''))
  for (let k = 0; k < 4000; k++) {
    const entry = Math.round((2 + ((k * 7.919) % 900)) * 100) / 100
    const size = [500, 1000, 2437.18, 10_000, 48_211.67][k % 5]
    const move = Math.round(entry * (((k * 0.0137) % 0.3) - 0.12) * 100) / 100
    const made = Math.round((size / entry) * move * 100) / 100
    const onACalculator = number(formatShares(size / entry, move, made)) * number(formatSignedMoney(move))
    expect(Math.abs(onACalculator - made), `${size} at ${entry}, ${move} a share`).toBeLessThan(0.0051)
  }
})

it('writes a stretch of time as just its months', () => {
  expect(monthRange('2013-05-20', '2013-08-02')).toBe('May – Aug 2013')
  expect(monthRange('2010-09-01', '2011-01-31')).toBe('Sep 2010 – Jan 2011')
  expect(monthRange('2016-03-02', '2016-03-30')).toBe('Mar 2016')
})
