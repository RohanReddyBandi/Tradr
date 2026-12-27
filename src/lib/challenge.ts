import type { Bias, CardOrigin, ChallengeFrom, ChartCard, Decision, Difficulty } from '../types'
import { BRAND } from '../brand'
import { AVATARS } from './avatars'
import { generateCard, GENERATOR_VERSION } from './generator'
import { safeName, tidyName } from './names'
import { makeRealCard, type RealWindow } from './realCards'
import { SETUPS } from './setups'
import { BACKSTORIES, CANDLE_STYLES, CHART_LENGTHS } from './variety'

// Challenge links: "I bought this and made +2.1R. What would you do?" The link
// itself holds everything (which chart, and how the sender did), so there's
// nothing to store and nothing to sign up for. It looks like
//   /c/g1-m-flag-u-60-21-1z141z3~b21~3~Rohan
//      chart, then the sender's call and result, picture, and name.

export interface Challenge {
  origin: CardOrigin
  from: ChallengeFrom
}

const DIFFICULTY: Record<string, Difficulty> = { e: 'easy', m: 'medium', h: 'hard' }
const BIAS: Record<string, Bias> = { u: 'bullish', d: 'bearish', n: 'neutral' }
const CALL: Record<string, Decision> = { b: 'buy', s: 'sell', k: 'skip' }
const letterFor = (map: Record<string, string>, value: string) => Object.keys(map).find((k) => map[k] === value)!

// encodeURIComponent leaves "~" alone, but here it separates the parts.
const packName = (name: string) => encodeURIComponent(tidyName(name)).replace(/~/g, '%7E')

// Which chart it is, in a few characters: "g1-m-flag-u-60-21-1z141z3" or "r-NFLX-20110801".
export function chartCode(origin: CardOrigin): string {
  if (origin.kind === 'real') return `r-${origin.ticker}-${origin.from.replaceAll('-', '')}`
  const { ticket, look } = origin
  return [
    `g${GENERATOR_VERSION}`,
    letterFor(DIFFICULTY, origin.difficulty),
    ticket.key,
    letterFor(BIAS, ticket.bias),
    look.length,
    `${BACKSTORIES.indexOf(look.backstory)}${CANDLE_STYLES.indexOf(look.style)}`,
    origin.seed.toString(36),
  ].join('-')
}

export function encodeChallenge({ origin, from }: Challenge): string {
  const result = `${letterFor(CALL, from.call)}${from.r === null ? '' : Math.round(from.r * 10)}`
  return [chartCode(origin), result, from.avatar, packName(from.name)].join('~')
}

export const challengeLink = (challenge: Challenge) => `${BRAND.site}/c/${encodeChallenge(challenge)}`

export type Decoded = { ok: true; challenge: Challenge } | { ok: false; why: 'old' | 'broken' }

// Reads a link's code. Links can be edited by anyone, so every part is checked
// against what the app itself could have written.
export function decodeChallenge(code: string): Decoded {
  const broken: Decoded = { ok: false, why: 'broken' }
  const [chart, result, picture, ...rest] = code.split('~')
  if (!chart || !result || picture === undefined) return broken

  const call = CALL[result[0]]
  const tenths = result.slice(1)
  if (!call || !/^(-?\d{1,4})?$/.test(tenths) || !/^\d{1,2}$/.test(picture)) return broken
  let name = ''
  try {
    name = decodeURIComponent(rest.join('~'))
  } catch {
    // A cut-off name; the chart itself is still fine.
  }
  const from: ChallengeFrom = {
    name: safeName(name),
    avatar: Number(picture) < AVATARS.length ? Number(picture) : 0,
    call,
    r: call === 'skip' || tenths === '' ? null : Number(tenths) / 10,
  }

  const real = chart.match(/^r-([A-Z.]{1,6})-(\d{4})(\d{2})(\d{2})$/)
  if (real) return { ok: true, challenge: { from, origin: { kind: 'real', ticker: real[1], from: `${real[2]}-${real[3]}-${real[4]}` } } }

  const made = chart.match(/^g(\d{1,3})-([emh])-([A-Za-z]{2,40})-([udn])-(\d{2,3})-(\d)(\d)-([0-9a-z]{1,7})$/)
  if (!made) return broken
  if (Number(made[1]) !== GENERATOR_VERSION) return { ok: false, why: 'old' }
  const setup = SETUPS.find((s) => s.key === made[3])
  const length = Number(made[5])
  const backstory = BACKSTORIES[Number(made[6])]
  const style = CANDLE_STYLES[Number(made[7])]
  const seed = parseInt(made[8], 36)
  const bias = BIAS[made[4]]
  if (!setup || !!setup.neutral !== (bias === 'neutral') || !CHART_LENGTHS.includes(length) || !backstory || !style || seed >= 2 ** 32) return broken
  return { ok: true, challenge: { from, origin: { kind: 'generated', seed, difficulty: DIFFICULTY[made[2]], ticket: { key: setup.key, bias }, look: { length, backstory, style } } } }
}

// Deals the chart a link points to (null if it was a real one this copy of
// the app doesn't have).
export function challengeCard({ origin, from }: Challenge, windows: RealWindow[], number = 1): ChartCard | null {
  if (origin.kind === 'generated') return { ...generateCard(number, origin.seed, origin.difficulty, origin.ticket, origin.look), challenge: from }
  const window = windows.find((w) => w.ticker === origin.ticker && w.from === origin.from)
  return window ? { ...makeRealCard(window, number), challenge: from } : null
}

// The code in the page's address, if somebody followed a link.
export const challengeInPath = (path: string) => path.match(/^\/c\/([^/]+)\/?$/)?.[1] ?? null
