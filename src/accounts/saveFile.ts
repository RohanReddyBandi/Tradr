import { NOTHING_LEARNED, readLearn, type LearnProgress } from '../game/useLearn'
import { NOTHING_PRACTICED, readPractice, type PracticeProgress } from '../game/usePractice'
import { newProfile, readProfile, type Profile } from '../game/useProfile'
import { NEW_GAME, readGame, STARTING_BALANCE, type SavedGame } from '../game/useGame'
import type { TradeRecord } from '../lib/stats'

// Everything your account keeps a copy of, and how two copies become one: you
// can play on a phone and a laptop, even with no connection, and nothing you
// did on either is lost or counted twice.

export interface SaveFile {
  format: 1 // goes up if an older Tradr couldn't make sense of it
  game: SavedGame
  practice: PracticeProgress
  learn: LearnProgress
  profile: Profile
}

export const freshSave = (): SaveFile => ({ format: 1, game: NEW_GAME, practice: NOTHING_PRACTICED, learn: NOTHING_LEARNED, profile: newProfile() })

// The account's copy was made by a newer Tradr than this one.
export class TooNew extends Error {}

// Reads the copy from an account. Each part is checked the way it is when it
// comes from this device, so a damaged part starts over instead of breaking the rest.
export function readSaveFile(value: unknown): SaveFile {
  const file = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof SaveFile, unknown>>
  if (typeof file.format === 'number' && file.format > 1) throw new TooNew()
  const fresh = freshSave()
  return {
    format: 1,
    game: readGame(file.game) ?? fresh.game,
    practice: readPractice(file.practice),
    learn: readLearn(file.learn),
    profile: readProfile(file.profile) ?? fresh.profile,
  }
}

const cents = (n: number) => Math.round(n * 100) / 100
const idOf = (r: TradeRecord) => `${r.at} ${r.id}`

// Losing heavily on two devices could add up to less than nothing. This always
// leaves something to play with.
const LEAST = 100

// Every card played on either device, in the order they were played.
export function mergeGames(a: SavedGame, b: SavedGame): SavedGame {
  const startedAt = Math.max(a.startedAt ?? 0, b.startedAt ?? 0)
  // Starting over on one device clears what came before it on both.
  const [mine, theirs] = [a, b].map((game) => {
    const history = game.history.filter((r) => r.at >= startedAt)
    const oldest = history.at(-1)
    const current = (game.startedAt ?? 0) === startedAt
    return {
      game,
      history,
      current,
      ids: new Set(history.map(idOf)),
      oldest: oldest && idOf(oldest),
      // Won or lost on cards from before the oldest one still listed.
      earlier: current && oldest ? cents(oldest.balanceAfter - oldest.pnl - STARTING_BALANCE) : 0,
    }
  })

  // Usually one device has simply played on from the other: nothing to work out.
  if (mine.current && theirs.history.every((r) => mine.ids.has(idOf(r)))) return a
  if (theirs.current && mine.history.every((r) => theirs.ids.has(idOf(r)))) return b

  const cards = [...mine.history, ...theirs.history.filter((r) => !mine.ids.has(idOf(r)))].sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1))
  // If one list picks up where the other's earlier cards left off, those only count once.
  const alsoTheirs = theirs.oldest !== undefined && !mine.ids.has(theirs.oldest)
  const alsoMine = mine.oldest !== undefined && !theirs.ids.has(mine.oldest)
  let balance = STARTING_BALANCE + (alsoMine || !alsoTheirs ? mine.earlier : 0) + (alsoTheirs ? theirs.earlier : 0)
  const history = cards.map((r) => {
    balance = Math.max(LEAST, cents(balance + r.pnl))
    return { ...r, balanceAfter: balance }
  })
  return { version: 1, balance, history: history.reverse(), ...(startedAt > 0 && { startedAt }) }
}

const more = <T extends { played: number; points: number }>(a: T, b: T) => (a.played > b.played || (a.played === b.played && a.points > b.points) ? a : b)
const union = (a: string[], b: string[]) => [...new Set([...a, ...b])].sort()

function mergeLearning(a: LearnProgress, b: LearnProgress): LearnProgress {
  const scenarios = { ...a.scenarios }
  for (const [key, run] of Object.entries(b.scenarios)) {
    const mine = scenarios[key]
    scenarios[key] = mine ? { best: Math.max(mine.best, run.best), runs: Math.max(mine.runs, run.runs) } : run
  }
  return { version: 1, scenarios, mixed: more(a.mixed, b.mixed), exits: { ...more(a.exits, b.exits), best: Math.max(a.exits.best, b.exits.best) } }
}

// `theirs` is the account's copy, which settles a tie over the name and picture.
export function mergeSaves(mine: SaveFile, theirs: SaveFile): SaveFile {
  return {
    format: 1,
    game: mergeGames(mine.game, theirs.game),
    practice: { version: 1, built: union(mine.practice.built, theirs.practice.built), drawn: union(mine.practice.drawn, theirs.practice.drawn) },
    learn: mergeLearning(mine.learn, theirs.learn),
    profile: (mine.profile.at ?? 0) > (theirs.profile.at ?? 0) || (!theirs.profile.name && mine.profile.name && !theirs.profile.at) ? mine.profile : theirs.profile,
  }
}

// The account keeps your newest cards. Older ones stay on the device they were
// played on, and still count toward your balance everywhere.
export const KEPT = 2000
export const forAccount = (save: SaveFile): SaveFile =>
  save.game.history.length <= KEPT ? save : { ...save, game: { ...save.game, history: save.game.history.slice(0, KEPT) } }

// The same text for the same contents, whatever order they're in: the
// database puts them in an order of its own.
export const contents = (value: unknown): string =>
  JSON.stringify(value, (_key, part: unknown) =>
    part && typeof part === 'object' && !Array.isArray(part) ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1))) : part,
  )
