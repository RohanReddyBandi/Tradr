import { AudioBufferSource, BufferTarget, canEncodeAudio, canEncodeVideo, CanvasSource, Mp4OutputFormat, Output } from 'mediabunny'
import { H, loadFonts, W, type Ctx } from './kit'
import type { Reel } from './reel'
import { renderSound } from './sound'

// Turns a reel into an MP4 (or a still picture) right here in the browser:
// nothing is uploaded, and it works the same on the site, in the phone app,
// and in the video maker.

const FPS = 30
const BITRATE = 8_000_000

export const canExportVideo = async () => typeof VideoEncoder !== 'undefined' && (await canEncodeVideo('avc', { width: W, height: H, bitrate: BITRATE }))

function makeCanvas(scale = 1) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(W * scale)
  canvas.height = Math.round(H * scale)
  const ctx = canvas.getContext('2d', { alpha: false }) as Ctx
  ctx.scale(scale, scale)
  return { canvas, ctx }
}

export async function exportVideo(reel: Reel, { onProgress, signal, fps = FPS }: { onProgress?: (done: number) => void; signal?: AbortSignal; fps?: number } = {}): Promise<Blob> {
  await loadFonts()
  const { canvas, ctx } = makeCanvas()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: 'avc', bitrate: BITRATE })
  output.addVideoTrack(video, { frameRate: fps })
  // Sound is a bonus: a browser that can't save it still gets the video.
  const sound = (await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48_000, bitrate: 160_000 }).catch(() => false)) ? new AudioBufferSource({ codec: 'aac', bitrate: 160_000 }) : null
  if (sound) output.addAudioTrack(sound)
  try {
    await output.start()
    if (sound) {
      await sound.add(await renderSound(reel.cues, reel.length))
      sound.close()
    }
    const frames = Math.round(reel.length * fps)
    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted()
      reel.draw(ctx, i / fps)
      await video.add(i / fps, 1 / fps)
      if (i % 6 === 0) onProgress?.(i / frames)
    }
    video.close()
    await output.finalize()
  } catch (error) {
    await output.cancel().catch(() => {})
    throw error
  }
  onProgress?.(1)
  return new Blob([output.target.buffer!], { type: 'video/mp4' })
}

// One moment of a reel as a PNG.
export async function exportPicture(reel: Reel, at = reel.cover, scale = 1): Promise<Blob> {
  await loadFonts()
  const { canvas, ctx } = makeCanvas(scale)
  reel.draw(ctx, at)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be made.'))), 'image/png'))
}
