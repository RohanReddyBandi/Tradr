import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Profile } from '../game/useProfile'
import type { Breakdown } from '../lib/analyze'
import { challengeLink } from '../lib/challenge'
import { copyText, shareFile, shareLink, type Shared } from '../lib/share'
import { canExportVideo, exportPicture, exportVideo } from '../reel/export'
import type { Reel } from '../reel/reel'
import { tradeReel, tradeStory } from '../reel/trade'
import type { ChartCard } from '../types'
import { ProfileRow } from './ProfileRow'
import { ReelPreview } from './ReelPreview'
import { Sheet } from './Sheet'

// Sharing a finished trade: the same chart as a challenge for a friend, or
// the trade itself as a video or a picture. This file (and the video code it
// needs) is only downloaded when somebody opens it.

interface TradeProps {
  card: ChartCard
  breakdown: Breakdown
  profile: Profile
  onProfile: (profile: Profile) => void
  onClose: () => void
}

export default function ShareTrade({ card, breakdown: b, profile, onProfile, onClose }: TradeProps) {
  const reel = useMemo(() => tradeReel(tradeStory(card, b, { name: profile.name || 'Me', avatar: profile.avatar })), [card, b, profile])
  const link = card.origin && challengeLink({ origin: card.origin, from: { name: profile.name, avatar: profile.avatar, call: b.decision, r: b.result ? b.result.r : null } })
  return (
    <ShareSheet
      title="Share this trade"
      reel={reel}
      preview="A preview of your trade as a video"
      file="tradr-trade"
      video
      link={link ? { url: link, text: 'Buy, sell or skip? I’ve made my call on this chart. Can you beat me?', button: 'Challenge a friend', note: 'They get the same chart. Your call stays hidden until they’ve made theirs.' } : null}
      profile={profile}
      onProfile={onProfile}
      onClose={onClose}
    />
  )
}

interface SheetProps {
  title: string
  reel: Reel
  preview: string
  file: string // what a download is called, without its ending
  video?: boolean // offer it as a video too
  link: { url: string; text: string; button: string; note: string } | null
  profile: Profile
  onProfile: (profile: Profile) => void
  onClose: () => void
}

export function ShareSheet({ title, reel, preview, file, video = false, link, profile, onProfile, onClose }: SheetProps) {
  const [note, setNote] = useState('')
  const [canVideo, setCanVideo] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [made, setMade] = useState<{ reel: Reel; blob: Blob } | null>(null) // a finished video waiting for a tap
  const stop = useRef<AbortController | null>(null)

  useEffect(() => {
    if (video) void canExportVideo().then(setCanVideo, () => setCanVideo(false))
    return () => stop.current?.abort() // closing the sheet stops the work
  }, [video])

  const report = (result: Shared) =>
    setNote({ copied: 'Link copied. Paste it anywhere.', saved: 'Saved to your downloads.', failed: 'That didn’t work. Try again.', shared: '', cancelled: '', tap: '' }[result])

  async function sharePicture() {
    setNote('')
    try {
      report(await shareFile(await exportPicture(reel), `${file}.png`))
    } catch {
      report('failed')
    }
  }

  async function shareVideo() {
    setNote('')
    try {
      let blob = made?.reel === reel ? made.blob : null
      if (!blob) {
        stop.current = new AbortController()
        setProgress(0)
        blob = await exportVideo(reel, { onProgress: setProgress, signal: stop.current.signal })
        setProgress(null)
        setMade({ reel, blob })
      }
      const result = await shareFile(blob, `${file}.mp4`)
      report(result)
      if (result === 'tap') setNote('Your video is ready.')
    } catch (error) {
      setProgress(null)
      if (!(error instanceof Error && error.name === 'AbortError')) setNote('The video couldn’t be made on this device. The picture still works.')
    }
  }

  const ready = made?.reel === reel
  return (
    <Sheet title={<div className="text-[17px] font-semibold tracking-tight">{title}</div>} onClose={onClose}>
      <div className="flex flex-col gap-5 sm:flex-row sm:gap-6">
        {/* On phones the preview takes what's left of the sheet (88% of the screen) after the 400px of everything else. */}
        <ReelPreview reel={reel} label={preview} className="mx-auto h-[clamp(150px,calc(88dvh-400px-max(20px,env(safe-area-inset-bottom))),360px)] rounded-2xl border border-edge sm:mx-0 sm:h-[344px]" />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <ProfileRow profile={profile} onChange={onProfile} />
          {link && (
            <div>
              <button
                type="button"
                onClick={() => void shareLink(link).then(report)}
                className="h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab]"
              >
                {link.button}
              </button>
              <p className="mt-2.5 text-[14px] leading-relaxed text-pretty text-muted">{link.note}</p>
            </div>
          )}
          <div className="flex gap-2.5 sm:mt-auto">
            {canVideo && (
              <Option onClick={() => void shareVideo()} disabled={progress !== null}>
                {progress !== null ? `${Math.round(progress * 100)}%` : ready ? 'Share video' : 'Video'}
              </Option>
            )}
            <Option onClick={() => void sharePicture()}>Picture</Option>
            {link && <Option onClick={() => void copyText(link.url).then(report)}>Copy link</Option>}
          </div>
          <p aria-live="polite" className={`text-[14px] text-soft ${note || progress !== null ? '' : 'sr-only'}`}>
            {progress !== null ? 'Making your video…' : note}
          </p>
        </div>
      </div>
    </Sheet>
  )
}

function Option({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="h-12 flex-1 rounded-2xl border border-neutral-800 px-2 text-[15px] font-medium whitespace-nowrap text-neutral-200 tabular-nums transition-colors hover:border-neutral-600 disabled:text-muted"
    >
      {children}
    </button>
  )
}
