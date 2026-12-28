import type { ReactNode } from 'react'
import type { PublicProfile } from '../lib/profileLink'
import { BRAND } from '../brand'
import { Avatar } from '../components/Avatar'
import { LogoIcon } from '../components/icons'
import { formatR, formatSignedPercent } from '../format'
import { COLORS } from '../theme'

const START = 10_000
const longDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

const CUT_OFF = { title: 'That link didn’t work', body: 'Part of it may have been cut off. Ask for it again, or play some cards of your own.' }

interface Props {
  profile: PublicProfile | null
  username?: string // people with an account
  waiting?: boolean // it's still on its way
  trouble?: { title: string; body: string } // why there's nothing to show
  onPlay: () => void
  children?: ReactNode // anything to go under the button
}

// Somebody else's profile, opened from a link they shared. It covers the app
// until you choose to play.
export function ProfileView({ profile: p, username, waiting = false, trouble = CUT_OFF, onPlay, children }: Props) {
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-base">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-2.5">
          <LogoIcon />
          <span className="text-[22px] leading-none font-bold tracking-tight">{BRAND.name}</span>
        </div>
        {p ? (
          <main className="mt-10">
            <div className="flex items-center gap-4">
              <Avatar id={p.avatar} size={76} />
              <div className="min-w-0">
                <h1 className="text-[30px] leading-tight font-bold tracking-tight break-words">{p.name}</h1>
                {username && <p className="mt-0.5 text-[16px] text-muted">@{username}</p>}
              </div>
            </div>

            <p className="mt-8 text-[17px] leading-relaxed text-soft">
              {p.goodReads === null ? (
                'Just getting started: no cards played yet.'
              ) : (
                <>
                  <span className="block font-mono text-[56px] leading-none font-medium text-white">{p.goodReads}%</span>
                  <span className="mt-2 block">good reads, over {p.cards.toLocaleString('en-US')} card{p.cards === 1 ? '' : 's'}</span>
                </>
              )}
            </p>

            <section className="mt-8 rounded-3xl border border-edge bg-card px-5 py-4">
              <h2 className="text-[14px] text-soft">Paper balance</h2>
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <span className="font-figures text-[28px] font-medium">{p.balance.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}</span>
                {p.balance !== START && (
                  <span className={`font-mono text-[16px] ${p.balance > START ? 'text-up' : 'text-down'}`}>{formatSignedPercent(((p.balance - START) / START) * 100)}</span>
                )}
              </div>
              {p.curve.length > 1 && <Curve values={p.curve} up={p.balance >= START} />}
            </section>

            <dl className="mt-4 grid grid-cols-3 divide-x divide-edge rounded-2xl border border-edge bg-card py-3.5 text-center">
              <Fact label="Average" value={p.averageR === null ? '—' : formatR(p.averageR)} />
              <Fact label="Best trade" value={p.bestR === null ? '—' : formatR(p.bestR)} />
              <Fact label="Patterns" value={String(p.mastered)} />
            </dl>
            <p className="mt-4 text-[13px] leading-relaxed text-muted">As of {longDay(p.day)}. Everyone starts with $10,000 of paper money.</p>
          </main>
        ) : (
          <main className="mt-10" aria-busy={waiting}>
            {waiting ? (
              <p className="text-[16px] text-muted">Getting the page…</p>
            ) : (
              <>
                <h1 className="text-[28px] leading-tight font-bold tracking-tight">{trouble.title}</h1>
                <p className="mt-3 text-[16px] leading-relaxed text-soft">{trouble.body}</p>
              </>
            )}
          </main>
        )}
        <div className="mt-auto pt-10">
          <button type="button" onClick={onPlay} className="h-14 w-full rounded-2xl bg-up text-[17px] font-semibold text-black transition-colors hover:bg-[#5fe6ab]">
            {p ? 'Think you can do better?' : 'Play'}
          </button>
          {children}
        </div>
      </div>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-[16px]">{value}</dd>
    </div>
  )
}

function Curve({ values, up }: { values: number[]; up: boolean }) {
  const points = values.map((v, k) => [4 + (k / (values.length - 1)) * 312, 6 + (1 - v) * 78])
  const [x, y] = points[points.length - 1]
  const color = up ? COLORS.up : COLORS.down
  return (
    <svg viewBox="0 0 320 90" className="mt-3 block w-full" aria-hidden="true">
      <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x} cy={y} r="4" fill={color} stroke={COLORS.card} strokeWidth="2" />
    </svg>
  )
}
