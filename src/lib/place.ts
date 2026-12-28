// Where you are in the app, written as an address. It's what makes Back work, a
// reload stay put, and every pattern something you can link to.

import { BRAND } from '../brand'
import { entryBySlug, LIBRARY, slugOf } from './library'
import { the } from './words'

export type Tab = 'swipe' | 'learn' | 'profile'

export interface Place {
  tab: Tab
  at?: string // in Learn: a pattern ("bull-flag") or one of LEARN
  practicing?: boolean // on that pattern's practice
}

// The parts of Learn that aren't a pattern.
export const LEARN = { practice: 'practice', real: 'real-charts', exits: 'stop-loss-and-take-profit' } as const
const lessons: string[] = Object.values(LEARN)

// "/learn/bull-flag" → that pattern. Anything unknown is the closest page there is.
export function placeIn(path: string): Place {
  const [, tab, at, more] = path.split('/')
  if (tab === 'profile') return { tab }
  if (tab !== 'learn') return { tab: 'swipe' }
  if (at && lessons.includes(at)) return { tab, at }
  if (!at || !entryBySlug(at)) return { tab }
  return more === 'practice' ? { tab, at, practicing: true } : { tab, at }
}

export function pathOf({ tab, at, practicing }: Place): string {
  if (tab === 'swipe') return '/'
  return `/${tab}${at ? `/${at}` : ''}${practicing ? '/practice' : ''}`
}

// A chart a friend sent, somebody's profile, or somebody's page: they open over the deck.
export const isSharedLink = (path: string) => /^\/[cpu]\//.test(path)

export const placeOf = (patternName: string): Place => ({ tab: 'learn', at: slugOf(patternName) })

// Everywhere there is.
export const places = (): Place[] => [
  { tab: 'swipe' },
  { tab: 'profile' },
  { tab: 'learn' },
  ...lessons.map((at): Place => ({ tab: 'learn', at })),
  ...LIBRARY.flatMap(({ name }) => [placeOf(name), { ...placeOf(name), practicing: true }]),
]

// The browser tab's title, which is also what search results and link previews show.
export function titleOf({ tab, at, practicing }: Place): string {
  const entry = at ? entryBySlug(at) : undefined
  const words = () => {
    if (tab === 'profile') return 'Profile'
    if (at === LEARN.practice) return 'Practice reading charts'
    if (at === LEARN.real) return 'Practice on real stock charts'
    if (at === LEARN.exits) return 'Where to put your stop loss and take profit'
    if (!entry) return `Learn to read ${LIBRARY.length} chart patterns`
    if (practicing) return `Practice ${the(entry.name)}`
    const kind = entry.kind === 'candle' ? ' candlestick pattern' : /level|trendline$/.test(entry.name) ? '' : ' pattern'
    return `${entry.name}${kind}: how to spot it`
  }
  return tab === 'swipe' ? BRAND.title : `${words()} · ${BRAND.name}`
}

// The line under the title in search results.
export function descriptionOf({ at }: Place): string {
  if (at === LEARN.practice) return 'Any pattern, no hints: call the trend, draw its lines, name the pattern, read the candles, make the call. Then watch what happened.'
  if (at === LEARN.real) return 'Real stocks, real history. Read the chart, make the call, then see what actually happened next.'
  if (at === LEARN.exits) return 'Where your stop loss and take profit go, why the ratio between them matters, and a drill to practice placing them.'
  const entry = at ? entryBySlug(at) : undefined
  if (!entry) return `Every pattern ${BRAND.name} uses, labeled the way traders mark up their charts: what to look for, look-alikes to avoid, and practice on real charts.`
  const more = ' See examples next to look-alikes, then practice on real charts.'
  const [first] = entry.meaning.match(/^.+?[.!?](?=\s|$)/) ?? [entry.meaning]
  const fits = [entry.meaning, first].find((text) => text.length + more.length <= 165)
  return fits ? fits + more : `${first} Practice it on real charts.`
}
