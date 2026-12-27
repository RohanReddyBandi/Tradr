import type { RealWindow } from '../lib/realCards'
import { entryByKey } from '../lib/library'
import { guessReel, hookFor } from '../reel/guess'
import { patternReel } from '../reel/pattern'
import { pickReel } from '../reel/pick'
import type { Reel } from '../reel/reel'

// Turns a short name like "guess:NFLX:2011-10-24" into a video.

export function reelFor(id: string, windows: RealWindow[], hook?: string): Reel {
  const [kind, what, extra] = id.split(':')
  if (kind === 'guess') {
    const window = windows.find((w) => w.ticker === what && w.decision === extra)
    if (!window) throw new Error(`There's no real chart for ${what} on ${extra}.`)
    return guessReel(window, { hook })
  }
  if (!entryByKey(what)) throw new Error(`There's no pattern called ${what}.`)
  if (kind === 'pattern') return patternReel(what, { hook, seed: extra ? Number(extra) : undefined })
  if (kind === 'pick') return pickReel(what, { hook, seed: extra ? Number(extra) : undefined })
  throw new Error(`Unknown kind of video: ${kind}`)
}

// The opening line a video gets if you don't write one.
export function usualHook(id: string, windows: RealWindow[]): string {
  const [kind, what, extra] = id.split(':')
  if (kind === 'guess') {
    const window = windows.find((w) => w.ticker === what && w.decision === extra)
    return window ? hookFor(window) : ''
  }
  const name = entryByKey(what)?.name.toLowerCase() ?? what
  return kind === 'pattern' ? `Learn the ${name} in 20 seconds.` : `One of these is a real ${name}. Which one?`
}

// "03-pick-double-bottom-5": the place in the line-up, then what it is.
export const fileName = (id: string, number?: number) => [...(number ? [String(number).padStart(2, '0')] : []), id.replace(/:/g, '-').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()].join('-')
