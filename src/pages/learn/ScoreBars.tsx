interface Props {
  scores: number[] // 0 to 1, one per finished chart
  count?: number // how many charts there are in all
  current?: number // the one you're on
  written?: boolean // with each score under its bar (it's always read out)
  className?: string
}

// One slim bar per chart, filled as far as you scored.
export function ScoreBars({ scores, count = scores.length, current, written, className = '' }: Props) {
  return (
    <ol className={`flex gap-1.5 ${className}`} aria-label="Your scores">
      {Array.from({ length: count }, (_, k) => {
        const points = scores[k]
        return (
          <li key={k} className="flex-1">
            <div className={`h-1 overflow-hidden rounded-full ${k === current ? 'bg-neutral-600' : 'bg-neutral-800'}`}>
              {points !== undefined && (
                <div className={`h-full rounded-full ${points === 1 ? 'bg-up' : points >= 0.5 ? 'bg-amber' : 'bg-down'}`} style={{ width: `${Math.max(points, 0.1) * 100}%` }} />
              )}
            </div>
            {points !== undefined && (
              <span className={written ? 'mt-1.5 block font-mono text-[13px] text-muted' : 'sr-only'}>
                <span className="sr-only">Chart {k + 1}: </span>
                {Math.round(points * 100)}%
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
