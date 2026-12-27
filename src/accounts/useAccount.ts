import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { STARTING_BALANCE, type Game } from '../game/useGame'
import { masteredKeys, type Learn } from '../game/useLearn'
import type { Practice } from '../game/usePractice'
import type { ProfileState } from '../game/useProfile'
import { encodeProfile, publicProfile } from '../lib/profileLink'
import { computeStats } from '../lib/stats'
import { createAccount, type AccountState, type AccountStore } from './account'
import { contents, type SaveFile } from './saveFile'

// Today, where you are, as YYYY-MM-DD.
const today = () => new Date().toLocaleDateString('en-CA')

// What your page shows: the same things as a /p/ link.
const pageFor = ({ game, learn, profile }: SaveFile) =>
  encodeProfile(publicProfile(profile, computeStats(game.history, STARTING_BALANCE), game.balance, masteredKeys(learn).length, today()))

let store: AccountStore | null = null
export const account = () => (store ??= createAccount(() => import('./server'), pageFor))

interface Progress {
  game: Game
  practice: Practice
  learn: Learn
  you: ProfileState
}

function useRealAccount({ game, practice, learn, you }: Progress): AccountState | null {
  const save = useMemo<SaveFile>(
    () => ({ format: 1, game: game.saved, practice: practice.progress, learn: learn.progress, profile: you.profile }),
    [game.saved, practice.progress, learn.progress, you.profile],
  )
  const current = useRef(save)

  useEffect(() => {
    current.current = save
    account().changed()
  }, [save])

  // The account had something new: hand each part that changed to whoever looks after it.
  const write = useRef((next: SaveFile) => {
    const now = current.current
    current.current = next
    const differs = (part: keyof SaveFile) => contents(next[part]) !== contents(now[part])
    if (differs('game')) game.adopt(next.game)
    if (differs('practice')) practice.adopt(next.practice)
    if (differs('learn')) learn.adopt(next.learn)
    if (differs('profile')) you.adopt(next.profile)
  })
  useEffect(() => account().start({ read: () => current.current, write: write.current }), [])

  return useSyncExternalStore(account().subscribe, account().state)
}

// Your account, or null if you're signed out. While Tradr has no accounts
// (see src/accounts/project.json), it's always null and none of this is used.
export const useAccount: (progress: Progress) => AccountState | null = __ACCOUNTS__ ? useRealAccount : () => null
