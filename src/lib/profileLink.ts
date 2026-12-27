import { BRAND } from '../brand'
import { AVATARS } from './avatars'
import { safeName, tidyName } from './names'
import type { Stats } from './stats'

// Profile links: how somebody is doing, packed into the link itself, so it
// can be sent to anyone without an account. It's a snapshot of the day it was
// made. It looks like
//   /p/1~3~148~72~4~31~12480~18~0a3f…~20261227~Rohan
//      version, picture, cards, good reads, average R, best R, balance,
//      patterns mastered, balance over time, day, name

export interface PublicProfile {
  name: string
  avatar: number
  cards: number // cards played
  goodReads: number | null // percent
  averageR: number | null
  bestR: number | null
  balance: number // whole dollars
  mastered: number // patterns mastered in Learn
  curve: number[] // the balance over time, from 0 (its lowest) to 1 (its highest)
  day: string // YYYY-MM-DD
}

const VERSION = '1'
const POINTS = 24

// The balance after each trade, thinned to a couple of dozen points.
function shape(equity: number[]): number[] {
  if (equity.length < 2) return []
  const low = Math.min(...equity)
  const range = Math.max(...equity) - low
  const count = Math.min(POINTS, equity.length)
  return Array.from({ length: count }, (_, k) => {
    const value = equity[Math.round((k / (count - 1)) * (equity.length - 1))]
    return range ? Math.round(((value - low) / range) * 35) / 35 : 0.5
  })
}

const tenth = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10)

export function publicProfile(who: { name: string; avatar: number }, stats: Stats, balance: number, mastered: number, day: string): PublicProfile {
  const rs = stats.best?.r ?? null
  return {
    name: safeName(who.name, 'A trader'),
    avatar: who.avatar,
    cards: stats.cards,
    goodReads: stats.decisionAccuracy === null ? null : Math.round(stats.decisionAccuracy * 100),
    averageR: tenth(stats.averageR),
    bestR: tenth(rs),
    balance: Math.round(balance),
    mastered,
    curve: shape(stats.equity),
    day,
  }
}

const packed = (n: number | null, times = 1) => (n === null ? '' : String(Math.round(n * times)))

export function encodeProfile(p: PublicProfile): string {
  return [
    VERSION,
    p.avatar,
    p.cards,
    packed(p.goodReads),
    packed(p.averageR, 10),
    packed(p.bestR, 10),
    p.balance,
    p.mastered,
    p.curve.map((v) => Math.round(v * 35).toString(36)).join(''),
    p.day.replaceAll('-', ''),
    encodeURIComponent(tidyName(p.name)).replace(/~/g, '%7E'),
  ].join('~')
}

export const profileLink = (p: PublicProfile) => `${BRAND.site}/p/${encodeProfile(p)}`

// Reads a link's code back. Anyone can edit a link, so every part is checked.
export function decodeProfile(code: string): PublicProfile | null {
  const [version, avatar, cards, good, average, best, balance, mastered, curve, day, ...rest] = code.split('~')
  if (version !== VERSION || !rest.length) return null
  if (![avatar, mastered].every((n) => /^\d{1,3}$/.test(n)) || !/^\d{1,6}$/.test(cards) || !/^-?\d{1,9}$/.test(balance)) return null
  if (!/^(\d{1,3})?$/.test(good) || Number(good) > 100 || ![average, best].every((n) => /^(-?\d{1,5})?$/.test(n))) return null
  if (!/^[0-9a-z]*$/.test(curve) || curve.length > POINTS) return null
  const date = day.match(/^(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/)
  if (!date) return null
  let name = ''
  try {
    name = decodeURIComponent(rest.join('~'))
  } catch {
    // A cut-off name: the numbers are still fine.
  }
  return {
    name: safeName(name, 'A trader'),
    avatar: AVATARS[Number(avatar)] ? Number(avatar) : 0,
    cards: Number(cards),
    goodReads: good === '' ? null : Number(good),
    averageR: average === '' ? null : Number(average) / 10,
    bestR: best === '' ? null : Number(best) / 10,
    balance: Number(balance),
    mastered: Number(mastered),
    curve: [...curve].map((c) => parseInt(c, 36) / 35),
    day: `${date[1]}-${date[2]}-${date[3]}`,
  }
}

export const profileInPath = (path: string) => path.match(/^\/p\/([^/]+)\/?$/)?.[1] ?? null
