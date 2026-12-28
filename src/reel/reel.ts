import type { Ctx } from './kit'

// A finished video: how long it runs, how to draw any moment of it, and the
// sounds to play along the way.
export interface Reel {
  length: number // seconds
  draw: (ctx: Ctx, t: number) => void
  cues: Cue[]
  cover: number // the moment that works best as the still picture
  drawCover?: (ctx: Ctx) => void // the still picture itself, if no moment says it all
}

export type Sound = 'tick' | 'beep' | 'go' | 'swipe' | 'hit' | 'win' | 'lose' | 'pop' | 'draw'

export interface Cue {
  at: number
  sound: Sound
  pitch?: number // semitones up or down
  gain?: number
}
