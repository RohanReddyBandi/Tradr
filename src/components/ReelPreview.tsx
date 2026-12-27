import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { H, loadFonts, W, type Ctx } from '../reel/kit'
import type { Reel } from '../reel/reel'

const SCALE = 0.5

// A video playing quietly on a loop (or its cover, if the device asks for less
// motion). It's drawn live, so changing your name changes it straight away.
export function ReelPreview({ reel, label, className = '' }: { reel: Reel; label: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const began = useRef<number | null>(null)
  const still = useReducedMotion()

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d', { alpha: false }) as Ctx | null
    if (!ctx) return
    let frame = 0
    let stopped = false
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0)
    const tick = (now: number) => {
      began.current ??= now
      // Holds the last moment for a beat before starting over.
      reel.draw(ctx, Math.min(reel.length - 0.01, ((now - began.current) / 1000) % (reel.length + 0.8)))
      frame = requestAnimationFrame(tick)
    }
    void loadFonts().then(() => {
      if (stopped) return
      if (still) reel.draw(ctx, reel.cover)
      else frame = requestAnimationFrame(tick)
    })
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
    }
  }, [reel, still])

  return <canvas ref={canvas} width={W * SCALE} height={H * SCALE} role="img" aria-label={label} className={className} />
}
