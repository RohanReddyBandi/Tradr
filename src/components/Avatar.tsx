import { avatarAt } from '../lib/avatars'

// A player's picture: one of the candle characters in lib/avatars.ts.
export function Avatar({ id, size = 40, className = '' }: { id: number; size?: number; className?: string }) {
  const { name, back, shapes } = avatarAt(id)
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={name} className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="18" fill={back} />
      {shapes.map((s, k) => (
        <path key={k} d={s.d} fill={s.fill ?? 'none'} stroke={s.stroke} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  )
}
