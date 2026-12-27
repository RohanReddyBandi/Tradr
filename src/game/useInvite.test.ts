import { describe, expect, it } from 'vitest'
import { encodeChallenge } from '../lib/challenge'
import { makeDealer } from '../lib/generator'
import { makeRng } from '../lib/random'
import { readInvite } from './useInvite'

const from = { name: 'Maya', avatar: 4, call: 'sell' as const, r: -1 }

describe('opening a challenge link', () => {
  it('has a generated chart ready straight away', () => {
    const card = makeDealer(makeRng(3).next)(1)
    const invite = readInvite(`/c/${encodeChallenge({ origin: card.origin!, from })}`)
    expect(invite?.state).toBe('ready')
    if (invite?.state !== 'ready') return
    expect(invite.card.candles).toEqual(card.candles)
    expect(invite.card.challenge).toEqual(from)
  })

  it('waits for the real charts to load', () => {
    expect(readInvite('/c/r-NFLX-20110801~s-10~4~Maya')).toEqual({ state: 'loading', challenge: { origin: { kind: 'real', ticker: 'NFLX', from: '2011-08-01' }, from } })
  })

  it('says what is wrong with a bad link', () => {
    expect(readInvite('/c/hello')).toEqual({ state: 'broken' })
    expect(readInvite('/c/g0-m-flag-u-60-21-1z141z3~b21~1~Jordan')).toEqual({ state: 'old' })
  })

  it('ignores every other address', () => {
    for (const path of ['/', '/p/abc', '/c/', '/c', '/challenge/abc', '/c/a/b']) expect(readInvite(path), path).toBeNull()
  })
})
