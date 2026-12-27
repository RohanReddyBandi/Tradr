import type { Cue, Sound } from './reel'

// The videos' sounds, made from scratch with the browser's audio tools: no
// recordings, so there's nothing to license.

const RATE = 48_000

type Player = (ctx: BaseAudioContext, out: AudioNode, at: number, pitch: number) => void

const semitone = (n: number) => 2 ** (n / 12)

function tone(ctx: BaseAudioContext, out: AudioNode, at: number, { freq, to, length, gain, type = 'sine', attack = 0.004 }: { freq: number; to?: number; length: number; gain: number; type?: OscillatorType; attack?: number }) {
  const osc = ctx.createOscillator()
  const level = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + length)
  level.gain.setValueAtTime(0, at)
  level.gain.linearRampToValueAtTime(gain, at + attack)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(level).connect(out)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

// A burst of filtered noise, for whooshes and thuds.
function noise(ctx: BaseAudioContext, out: AudioNode, at: number, { length, gain, from, to, q = 0.8 }: { length: number; gain: number; from: number; to: number; q?: number }) {
  const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let seed = 1
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647
    data[i] = (seed / 2147483647) * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + length)
  const level = ctx.createGain()
  level.gain.setValueAtTime(0.0001, at)
  level.gain.exponentialRampToValueAtTime(gain, at + length * 0.35)
  level.gain.exponentialRampToValueAtTime(0.0001, at + length)
  source.connect(filter).connect(level).connect(out)
  source.start(at)
}

const PLAY: Record<Sound, Player> = {
  // One candle arriving; higher price, higher note.
  tick: (ctx, out, at, pitch) => tone(ctx, out, at, { freq: 520 * semitone(pitch), length: 0.08, gain: 0.42, type: 'triangle' }),
  beep: (ctx, out, at) => tone(ctx, out, at, { freq: 740, length: 0.2, gain: 0.5 }),
  go: (ctx, out, at) => {
    tone(ctx, out, at, { freq: 1108, length: 0.4, gain: 0.45 })
    tone(ctx, out, at, { freq: 554, length: 0.34, gain: 0.16 })
  },
  swipe: (ctx, out, at) => noise(ctx, out, at, { length: 0.3, gain: 0.5, from: 500, to: 3200 }),
  hit: (ctx, out, at) => {
    tone(ctx, out, at, { freq: 150, to: 38, length: 0.6, gain: 0.95, attack: 0.002 })
    noise(ctx, out, at, { length: 0.16, gain: 0.7, from: 1800, to: 240, q: 0.5 })
  },
  win: (ctx, out, at) => [0, 4, 7, 12].forEach((n, k) => tone(ctx, out, at + k * 0.075, { freq: 523 * semitone(n), length: 0.6, gain: 0.34, type: 'triangle' })),
  lose: (ctx, out, at) => [7, 3, 0].forEach((n, k) => tone(ctx, out, at + k * 0.12, { freq: 262 * semitone(n), length: 0.6, gain: 0.4, type: 'triangle' })),
  pop: (ctx, out, at, pitch) => tone(ctx, out, at, { freq: 420 * semitone(pitch), to: 840 * semitone(pitch), length: 0.1, gain: 0.26 }),
  draw: (ctx, out, at) => noise(ctx, out, at, { length: 0.36, gain: 0.12, from: 2400, to: 4200, q: 2 }),
}

// The whole soundtrack as one buffer.
export async function renderSound(cues: Cue[], length: number): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(length * RATE), RATE)
  // Keeps the loud moments from clipping when several sounds land together.
  const limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -16
  limit.ratio.value = 14
  limit.attack.value = 0.002
  const level = ctx.createGain()
  level.gain.value = 0.82 // the compressor turns everything up; leave a little room at the top
  limit.connect(level).connect(ctx.destination)
  for (const cue of cues) {
    if (cue.at < 0 || cue.at > length - 0.05) continue
    const volume = ctx.createGain()
    volume.gain.value = cue.gain ?? 1
    volume.connect(limit)
    PLAY[cue.sound](ctx, volume, cue.at, cue.pitch ?? 0)
  }
  const buffer = await ctx.startRendering()
  // Bring every video up to the same loudness, whatever it's made of.
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)]
  const peak = sides.reduce((most, data) => data.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0)
  if (peak > 0) for (const data of sides) for (let i = 0; i < data.length; i++) data[i] *= Math.min(6, 0.92 / peak)
  return buffer
}
