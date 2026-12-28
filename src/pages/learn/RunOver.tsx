import { ScoreBars } from './ScoreBars'
import { count } from '../../lib/words'

interface Props {
  scores: number[] // 0 to 1, one per chart
  mark: number // the average that counts as good
  words: string // what to make of it
  onMore: () => void
  exitLabel: string
  onExit: () => void
}

// The end of a practice run: your average, how each chart went, and what's next.
export function RunOver({ scores, mark, words, onMore, exitLabel, onExit }: Props) {
  const average = scores.reduce((a, b) => a + b, 0) / scores.length
  return (
    <div className="rounded-3xl border border-edge bg-card p-6">
      <div className="text-[13px] text-muted">Your average over {count(scores.length, 'chart')}</div>
      <div className={`mt-2 font-mono text-[44px] leading-none ${average >= mark ? 'text-up' : average >= 0.5 ? 'text-amber' : 'text-down'}`}>{Math.round(average * 100)}%</div>
      <p className="mt-3 text-[15px] leading-relaxed text-soft">{words}</p>
      <ScoreBars scores={scores} written className="mt-5 max-w-sm" />
      <div className="mt-6 grid gap-2 sm:flex">
        <button type="button" onClick={onMore} className="h-12 rounded-2xl bg-up px-6 text-[16px] font-semibold text-black transition-colors hover:bg-[#5fe6ab]">
          {scores.length} more charts
        </button>
        <button type="button" onClick={onExit} className="h-12 rounded-2xl border border-neutral-800 px-5 text-[15px] text-soft transition-colors hover:border-neutral-600 hover:text-white">
          {exitLabel}
        </button>
      </div>
    </div>
  )
}
