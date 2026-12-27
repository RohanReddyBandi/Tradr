import type { ChallengeFrom, Decision } from '../types'
import type { Profile } from '../game/useProfile'
import { Avatar } from '../components/Avatar'
import { formatR } from '../format'
import { versus } from '../lib/versus'

const DID: Record<Decision, string> = { buy: 'Bought', sell: 'Sold', skip: 'Skipped' }

// You and the friend who sent the chart, side by side, once it's played out.
export function VersusCard({ call, r, them, profile }: { call: Decision; r: number | null; them: ChallengeFrom; profile: Profile }) {
  const { result, title, line } = versus(call, r, them)
  const rows = [
    { name: profile.name || 'You', avatar: profile.avatar, call, r },
    { name: them.name, avatar: them.avatar, call: them.call, r: them.r },
  ]
  return (
    <section className="rounded-3xl border border-edge bg-card px-5 py-4">
      <h2 className={`text-[20px] leading-tight font-bold tracking-tight ${result === 'win' ? 'text-up' : result === 'loss' ? 'text-down' : ''}`}>{title}</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">{line}</p>
      <ul className="mt-4 flex flex-col gap-3">
        {rows.map((row, k) => (
          <li key={k} className="flex items-center gap-3">
            <Avatar id={row.avatar} size={36} />
            <span className="min-w-0 flex-1 truncate text-[16px] font-medium">{row.name}</span>
            <span className="text-[14px] text-soft">{DID[row.call]}</span>
            <span className={`w-16 text-right font-mono text-[16px] tabular-nums ${!row.r ? 'text-muted' : row.r > 0 ? 'text-up' : 'text-down'}`}>{formatR(row.r ?? 0)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
