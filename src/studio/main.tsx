import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../index.css'
import { loadRealWindows } from '../lib/realCards'
import { exportPicture, exportVideo } from '../reel/export'
import { ART, makeArt, patternPictures } from './art'
import { fileName, reelFor } from './episodes'
import { captionFor, LINEUP, type Episode } from './lineup'
import { save } from './save'
import { storeArt } from './store'
import { Studio } from './Studio'

// The video studio: a page for making posts. It isn't part of the site; it
// only opens on your own computer, with `npm run studio`.

const windows = await loadRealWindows()

// What scripts/make-videos.mjs calls to work through the line-up on its own.
interface Job extends Episode {
  number?: number
}
const plan = (wanted: string[]): Job[] => {
  const all = LINEUP.map((e, k): Job => ({ ...e, number: k + 1 }))
  if (!wanted.length) return all
  return wanted.flatMap((w) => (/^\d+$/.test(w) ? all.filter((e) => e.number === Number(w)) : [all.find((e) => e.id === w) ?? { id: w, caption: '' }]))
}
async function make(job: Job) {
  const reel = reelFor(job.id, windows, job.hook)
  const name = fileName(job.id, job.number)
  const video = await exportVideo(reel)
  await save(`${name}.mp4`, video)
  await save(`${name}.png`, await exportPicture(reel))
  if (job.caption) await save(`${name}.txt`, new Blob([captionFor(job)]))
  return { name: `${name}.mp4`, seconds: reel.length, megabytes: video.size / 1e6 }
}
Object.assign(window, { studio: { plan, make, reelFor: (id: string) => reelFor(id, windows), exportPicture, exportVideo, art: { app: ART, patterns: patternPictures, store: storeArt('green'), 'store-dark': storeArt('dark') }, makeArt } })

if (!location.search.includes('script')) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Studio windows={windows} />
    </StrictMode>,
  )
}
