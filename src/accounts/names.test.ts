import { describe, expect, it } from 'vitest'
import { isFine, isUsername, pageLink, suggestUsername, usernameInPath } from './names'

describe('usernames', () => {
  it('follow the same rule as the database', () => {
    for (const ok of ['abc', 'Rohan', 'rohan_b', 'r2d2', 'a'.repeat(20)]) expect(isUsername(ok)).toBe(true)
    for (const bad of ['', 'ab', 'a'.repeat(21), 'has space', 'rohan-b', '123', '___', 'josé']) expect(isUsername(bad)).toBe(false)
  })

  it('are kept clean, even when a word is hidden in one', () => {
    expect(isFine('chart_reader')).toBe(true)
    for (const bad of ['fuck', 'f_u_c_k', 'xx_shit_xx', 'sh1t']) expect(isFine(bad)).toBe(false)
  })

  it('are suggested from your name', () => {
    expect(suggestUsername('Rohan')).toBe('rohan')
    expect(suggestUsername(' José B. ')).toBe('jose_b')
    expect(suggestUsername('Al')).toBe('')
    expect(suggestUsername('星星')).toBe('')
    expect(suggestUsername('A very long name indeed')).toHaveLength(20)
  })

  it('make a link that reads back', () => {
    expect(usernameInPath(new URL(pageLink('rohan_b')).pathname)).toBe('rohan_b')
    for (const other of ['/', '/u/', '/p/abc', '/u/a/b']) expect(usernameInPath(other)).toBeNull()
  })
})
