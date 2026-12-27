import { useEffect, useMemo, useRef, useState } from 'react'
import { BRAND } from '../brand'
import { LIBRARY } from '../lib/library'
import type { RealWindow } from '../lib/realCards'
import { moves, signed } from '../reel/guess'
import { exportPicture, exportVideo } from '../reel/export'
import { H, loadFonts, W, type Ctx } from '../reel/kit'
import { renderSound } from '../reel/sound'
import { fileName, reelFor, usualHook } from './episodes'
import { captionFor, LINEUP } from './lineup'
import { save } from './save'

type Series = 'lineup' | 'guess' | 'pattern' | 'pick'
const SERIES: { id: Series; label: string }[] = [
  { id: 'lineup', label: 'Line-up' },
  { id: 'guess', label: 'Real charts' },
  { id: 'pattern', label: 'Lessons' },
  { id: 'pick', label: 'Real or fake' },
]

export function Studio({ windows }: { windows: RealWindow[] }) {
  const [series, setSeries] = useState<Series>('lineup')
  const [search, setSearch] = useState('')
  const [id, setId] = useState(LINEUP[0].id)
  const [hook, setHook] = useState('')
  const [caption, setCaption] = useState(captionFor(LINEUP[0]))

  // Everything that can be made, in the list on the left.
  const items = useMemo(() => {
    const names = new Map(LIBRARY.map((e) => [e.key, e.name]))
    if (series === 'lineup') return LINEUP.map((e, k) => ({ id: e.id, name: `${k + 1}. ${nameOf(e.id, names)}`, note: { guess: 'Real chart', pattern: 'Lesson', pick: 'Real or fake' }[e.id.split(':')[0]] ?? '' }))
    if (series === 'guess')
      return windows
        .map((w) => ({ w, m: moves(w) }))
        .sort((a, b) => Number(b.w.famous ?? false) - Number(a.w.famous ?? false) || Math.abs(b.m.after) - Math.abs(a.m.after))
        .map(({ w, m }) => ({ id: `guess:${w.ticker}:${w.decision}`, name: `${w.name}, ${w.decision}`, note: `${signed(m.before)} before · ${signed(m.after)} after${w.famous ? ' · famous' : ''}` }))
    return LIBRARY.filter((e) => series === 'pattern' || e.kind === 'chart').map((e) => ({ id: series === 'pattern' ? `pattern:${e.key}` : `pick:${e.key}:5`, name: e.name, note: `${e.group} · ${e.bias}` }))
  }, [series, windows])
  const found = items.filter((i) => i.name.toLowerCase().includes(search.trim().toLowerCase()))

  function choose(next: string) {
    setId(next)
    setHook('')
    const planned = LINEUP.find((e) => e.id === next)
    setCaption(captionFor(planned ?? { id: next, caption: next.startsWith('guess') ? 'Buy, sell or skip? Comment your call before the answer.' : 'Save this one for later.' }))
  }

  return (
    <div className="flex h-dvh gap-8 overflow-hidden px-8 py-6">
      <section className="flex w-[330px] shrink-0 flex-col">
        <h1 className="text-[22px] font-bold tracking-tight">{BRAND.name} video studio</h1>
        <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl border border-edge bg-card p-1" role="tablist" aria-label="Kind of video">
          {SERIES.map((s) => (
            <button key={s.id} role="tab" aria-selected={series === s.id} onClick={() => setSeries(s.id)} className={`h-10 rounded-xl text-[14px] font-medium ${series === s.id ? 'bg-neutral-800 text-white' : 'text-muted hover:text-soft'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search" aria-label="Search" className="mt-3 h-11 rounded-2xl border border-edge bg-card px-4 text-[15px] outline-none focus:border-neutral-600" />
        <ul className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
          {found.map((i) => (
            <li key={i.id}>
              <button onClick={() => choose(i.id)} aria-current={id === i.id} className={`w-full rounded-xl px-3 py-2.5 text-left ${id === i.id ? 'bg-neutral-800' : 'hover:bg-neutral-900'}`}>
                <span className="block text-[15px]">{i.name}</span>
                <span className="block text-[12.5px] text-muted">{i.note}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Preview key={id} id={id} hook={hook} windows={windows} />

      <section className="flex w-[380px] shrink-0 flex-col gap-5">
        <div>
          <label htmlFor="hook" className="text-[14px] text-soft">
            Opening line
          </label>
          <textarea id="hook" value={hook} onChange={(e) => setHook(e.target.value)} placeholder={usualHook(id, windows)} rows={3} maxLength={90} className="mt-2 w-full resize-none rounded-2xl border border-edge bg-card px-4 py-3 text-[15px] leading-relaxed outline-none placeholder:text-dim focus:border-neutral-600" />
        </div>
        <Caption text={caption} onChange={setCaption} />
        <SaveButtons id={id} hook={hook} windows={windows} caption={caption} />
        <p className="text-[13px] leading-relaxed text-muted">
          Turn on the platform&rsquo;s own &ldquo;promotional content&rdquo; label when you post: the video ends by plugging your app, and both TikTok and Instagram ask for it.
        </p>
      </section>
    </div>
  )
}

const nameOf = (id: string, names: Map<string, string>) => {
  const [kind, what, extra] = id.split(':')
  return kind === 'guess' ? `${what}, ${extra}` : (names.get(what) ?? what)
}

// The video itself, drawn live: play it with sound, or drag through it.
function Preview({ id, hook, windows }: { id: string; hook: string; windows: RealWindow[] }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reel = useMemo(() => reelFor(id, windows, hook || undefined), [id, hook, windows])
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void loadFonts().then(() => setReady(true))
  }, [])

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d') as Ctx | null
    if (ctx && ready) reel.draw(ctx, time)
  }, [reel, time, ready])

  useEffect(() => {
    if (!playing) return
    const audio = new AudioContext()
    const from = time >= reel.length - 0.05 ? 0 : time
    let frame = 0
    let stopped = false
    void renderSound(reel.cues, reel.length).then((buffer) => {
      if (stopped) return
      const source = audio.createBufferSource()
      source.buffer = buffer
      source.connect(audio.destination)
      const begin = audio.currentTime + 0.05
      source.start(begin, from)
      const tick = () => {
        const now = Math.max(from, from + audio.currentTime - begin)
        if (now >= reel.length) {
          setTime(reel.length - 0.01)
          setPlaying(false)
          return
        }
        setTime(now)
        frame = requestAnimationFrame(tick)
      }
      tick()
    })
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      void audio.close()
    }
    // Starting again from wherever it was paused is the point; `time` changing while it plays isn't a reason to restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, reel])

  return (
    <section className="flex min-w-0 flex-1 flex-col items-center">
      <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'} className="min-h-0 flex-1">
        <canvas ref={canvas} width={W} height={H} className="h-full rounded-3xl border border-edge" />
      </button>
      <div className="mt-4 flex w-full max-w-[460px] items-center gap-4">
        <button type="button" onClick={() => setPlaying((p) => !p)} className="h-11 w-24 rounded-xl bg-neutral-100 text-[15px] font-semibold text-black hover:bg-white">
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Position"
          min={0}
          max={reel.length - 0.01}
          step={0.01}
          value={time}
          onChange={(e) => {
            setPlaying(false)
            setTime(Number(e.target.value))
          }}
          className="flex-1 accent-[#d9d9d9]"
        />
        <span className="w-24 text-right font-mono text-[13px] text-muted">
          {time.toFixed(1)} / {reel.length.toFixed(1)}s
        </span>
      </div>
    </section>
  )
}

function Caption({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor="caption" className="text-[14px] text-soft">
          Caption
        </label>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
          }}
          className="h-8 rounded-lg px-2 text-[13px] text-muted hover:text-white"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <textarea id="caption" value={text} onChange={(e) => onChange(e.target.value)} rows={7} className="mt-1 w-full resize-none rounded-2xl border border-edge bg-card px-4 py-3 text-[14px] leading-relaxed outline-none focus:border-neutral-600" />
    </div>
  )
}

function SaveButtons({ id, hook, windows, caption }: { id: string; hook: string; windows: RealWindow[]; caption: string }) {
  const [state, setState] = useState<{ busy: number | null; note: string }>({ busy: null, note: '' })

  async function run() {
    const reel = reelFor(id, windows, hook || undefined)
    const number = LINEUP.findIndex((e) => e.id === id) + 1
    const name = fileName(id, number || undefined)
    try {
      const video = await exportVideo(reel, { onProgress: (done) => setState({ busy: done, note: '' }) })
      const where = await save(`${name}.mp4`, video)
      await save(`${name}.png`, await exportPicture(reel))
      await save(`${name}.txt`, new Blob([caption]))
      setState({ busy: null, note: where === 'folder' ? `Saved ${name}.mp4, its cover and its caption in the social folder.` : `Downloaded ${name}.mp4, its cover and its caption.` })
    } catch (error) {
      setState({ busy: null, note: `That didn’t work: ${error instanceof Error ? error.message : 'unknown problem'}` })
    }
  }

  return (
    <div>
      <button type="button" onClick={() => void run()} disabled={state.busy !== null} className="h-13 w-full rounded-2xl bg-up text-[17px] font-semibold text-black hover:bg-[#5fe6ab] disabled:opacity-60">
        {state.busy !== null ? `Making it… ${Math.round(state.busy * 100)}%` : 'Save video, cover and caption'}
      </button>
      <p className="mt-2 min-h-5 text-[13px] leading-relaxed text-muted" aria-live="polite">
        {state.note}
      </p>
    </div>
  )
}
