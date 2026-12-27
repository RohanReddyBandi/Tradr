import { useEffect, useState } from 'react'
import { isTextList, readSaved, writeSaved } from './saved'
import { entryByKey } from '../lib/library'

// The patterns you've built and drawn yourself on their Learn pages, saved
// separately from the trading game (resetting your balance doesn't wipe it).

export interface PracticeProgress {
  version: 1
  built: string[] // candlestick patterns you've built
  drawn: string[] // chart patterns you've drawn
}

const STORAGE_KEY = 'tradr:practice:v1'

export const NOTHING_PRACTICED: PracticeProgress = { version: 1, built: [], drawn: [] }

export function readPractice(value: unknown): PracticeProgress {
  const saved = value as Partial<PracticeProgress> | null
  if (saved?.version !== 1 || !isTextList(saved.built) || !isTextList(saved.drawn)) return NOTHING_PRACTICED
  // Only real pattern keys, once each.
  const known = (keys: string[]) => [...new Set(keys)].filter((k) => entryByKey(k))
  return { version: 1, built: known(saved.built), drawn: known(saved.drawn) }
}

export function usePractice() {
  const [progress, setProgress] = useState(() => readPractice(readSaved(STORAGE_KEY)))
  useEffect(() => writeSaved(STORAGE_KEY, progress), [progress])

  return {
    progress,
    adopt: setProgress, // your account had newer progress
    // Returning the same object when nothing changed tells React to skip the update.
    recordBuilt: (key: string) => setProgress((p) => (p.built.includes(key) ? p : { ...p, built: [...p.built, key] })),
    recordDrawn: (key: string) => setProgress((p) => (p.drawn.includes(key) ? p : { ...p, drawn: [...p.drawn, key] })),
  }
}

export type Practice = ReturnType<typeof usePractice>
