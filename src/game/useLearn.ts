import { useEffect, useState } from 'react'
import { SCENARIO_MASTERY } from '../lib/scenarios'
import { isNumber, readSaved, writeSaved } from './saved'
import { entryByKey } from '../lib/library'

// Learn tab progress (pattern mastery and scenarios), saved separately from the game.

export interface LearnProgress {
  version: 1
  // Scenario practice on each pattern's page: your best average score (0 to 1) over a run, and how many runs.
  scenarios: Record<string, { best: number; runs: number }>
  mixed: { played: number; points: number } // mixed scenarios: how many, and the total of their scores
  exits: { played: number; points: number; best: number } // the stop-and-target drill: charts, total score, best run average
}

const STORAGE_KEY = 'tradr:learn:v1'

const NO_EXITS = { played: 0, points: 0, best: 0 }
export const NOTHING_LEARNED: LearnProgress = { version: 1, scenarios: {}, mixed: { played: 0, points: 0 }, exits: NO_EXITS }

// Every number in it must be a real number; anything else falls back to empty.
const numbers = <T extends Record<string, number>>(value: unknown, fallback: T): T =>
  value && typeof value === 'object' && Object.keys(fallback).every((k) => isNumber((value as Record<string, unknown>)[k])) ? (value as T) : fallback

export function readLearn(value: unknown): LearnProgress {
  const saved = value as Partial<LearnProgress> | null
  if (saved?.version !== 1) return NOTHING_LEARNED
  // Saves from before scenarios (or the exits drill) existed simply start with none.
  const scenarios: LearnProgress['scenarios'] = {}
  for (const [key, run] of Object.entries(saved.scenarios ?? {})) {
    if (!entryByKey(key)) continue // only real pattern keys (this also keeps out "__proto__")
    const checked = numbers(run, { best: -1, runs: -1 })
    if (checked.best >= 0) scenarios[key] = checked
  }
  return { version: 1, scenarios, mixed: numbers(saved.mixed, { played: 0, points: 0 }), exits: numbers(saved.exits, NO_EXITS) }
}

// Patterns you've mastered: a run of scenarios averaging at least SCENARIO_MASTERY.
export const masteredKeys = (progress: LearnProgress) =>
  Object.entries(progress.scenarios)
    .filter(([, d]) => d.best >= SCENARIO_MASTERY)
    .map(([key]) => key)

export function useLearn() {
  const [progress, setProgress] = useState(() => readLearn(readSaved(STORAGE_KEY)))
  useEffect(() => writeSaved(STORAGE_KEY, progress), [progress])

  return {
    progress,
    adopt: setProgress, // your account had newer progress
    recordRun: (key: string, average: number) =>
      setProgress((p) => {
        const before = p.scenarios[key] ?? { best: 0, runs: 0 }
        return { ...p, scenarios: { ...p.scenarios, [key]: { best: Math.max(before.best, average), runs: before.runs + 1 } } }
      }),
    recordMixed: (score: number) => setProgress((p) => ({ ...p, mixed: { played: p.mixed.played + 1, points: p.mixed.points + score } })),
    recordExit: (score: number) => setProgress((p) => ({ ...p, exits: { ...p.exits, played: p.exits.played + 1, points: p.exits.points + score } })),
    recordExitRun: (average: number) => setProgress((p) => ({ ...p, exits: { ...p.exits, best: Math.max(p.exits.best, average) } })),
  }
}

export type Learn = ReturnType<typeof useLearn>
