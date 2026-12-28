import { describe, expect, it } from 'vitest'
import { LIBRARY } from './library'
import { aOrAn, capital, count, inSentence, the } from './words'

describe("a pattern's name in a sentence", () => {
  it('gets the right little word', () => {
    expect(aOrAn('Bull flag')).toBe('a bull flag')
    expect(aOrAn('Ascending triangle')).toBe('an ascending triangle')
    expect(aOrAn('Inside bar')).toBe('an inside bar')
    expect(aOrAn('Three inside up')).toBe('a three inside up')
    expect(the('Bull flag')).toBe('the bull flag')
    expect(capital(aOrAn('Evening star'))).toBe('An evening star')
  })

  it('leaves it out for the ones that are plural', () => {
    const plural = LIBRARY.filter((e) => !/^an? /.test(aOrAn(e.name))).map((e) => e.name)
    expect(plural.sort()).toEqual(['Falling three methods', 'Higher highs and higher lows', 'Lower highs and lower lows', 'Rising three methods', 'Three black crows', 'Three white soldiers'])
    expect(the('Three white soldiers')).toBe('three white soldiers')
  })

  it('keeps the capitals that belong there', () => {
    expect(inSentence('V-bottom')).toBe('V-bottom')
    expect(aOrAn('V-top')).toBe('a V-top')
    expect(inSentence('Bullish Fibonacci pullback')).toBe('bullish Fibonacci pullback')
  })
})

it('counts one chart, and more than one charts', () => {
  expect([0, 1, 2, 1204].map((n) => count(n, 'chart'))).toEqual(['0 charts', '1 chart', '2 charts', '1,204 charts'])
})
