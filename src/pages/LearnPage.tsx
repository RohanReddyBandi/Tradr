import { useLayoutEffect, useRef } from 'react'
import { BRAND } from '../brand'
import type { TradeRecord } from '../lib/stats'
import type { Practice } from '../game/usePractice'
import type { Learn } from '../game/useLearn'
import { PatternLibrary } from './learn/PatternLibrary'
import { ScenarioPractice } from './learn/ScenarioPractice'
import { ExitsLesson } from './learn/ExitsLesson'
import { LEARN, type Place } from '../lib/place'
import type { Moves } from '../game/usePlace'
import { useRealWindows } from '../game/useRealWindows'

interface Props {
  history: TradeRecord[]
  place: Place // which pattern or lesson is open, if any
  go: Moves['go']
  up: Moves['up']
  practice: Practice
  learn: Learn
}

// Learn is about reading charts: every pattern to study and master, mixed
// real-world scenarios where you don't know which pattern is coming, and the
// stop loss and take profit lesson.
export function LearnPage({ history, place, go, up, practice, learn }: Props) {
  const { at, practicing } = place
  const windows = useRealWindows()
  const tickers = windows?.length ? new Set(windows.map((w) => w.ticker)).size : 0
  const { played, points } = learn.progress.mixed
  const toPatterns = () => up({ tab: 'learn' })

  // Every screen starts at its top, except the list: that's where you left it.
  const scroller = useRef<HTMLDivElement>(null)
  const listScroll = useRef(0)
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: at ? 0 : listScroll.current })
  }, [at, practicing])

  return (
    <div
      ref={scroller}
      id="learn-scroll"
      data-scrolls
      className="h-full overflow-y-auto"
      onScroll={(event) => {
        if (!at) listScroll.current = event.currentTarget.scrollTop
      }}
    >
      <div className="mx-auto max-w-md px-4 pt-6 pb-12 md:max-w-2xl lg:max-w-[1240px] lg:px-10 lg:py-8">
        {at === LEARN.exits ? (
          <ExitsLesson progress={learn.progress.exits} onRoundDone={learn.recordExit} onRunDone={learn.recordExitRun} onBack={toPatterns} />
        ) : at === LEARN.real ? (
          <>
            <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-[28px] leading-tight font-bold tracking-tight">Real-world charts</h1>
              <span className="text-[14px] text-muted">Real stocks, real history: read the chart, then see what actually happened.</span>
            </div>
            <ScenarioPractice focus={null} runLength={null} source="real" onScenarioDone={learn.recordMixed} onExit={toPatterns} exitLabel="Back to the patterns" />
          </>
        ) : at === LEARN.practice ? (
          <>
            <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-[28px] leading-tight font-bold tracking-tight">Practice scenarios</h1>
              {played > 0 && (
                <span className="font-mono text-[13px] text-muted">
                  {played} played · average {Math.round((points / played) * 100)}%
                </span>
              )}
            </div>
            <ScenarioPractice focus={null} runLength={null} onScenarioDone={learn.recordMixed} onExit={toPatterns} exitLabel="Back to the patterns" />
          </>
        ) : (
          <>
            <PatternLibrary
              intro={
                <>
                  <h1 className="text-[28px] leading-tight font-bold tracking-tight">Learn</h1>
                  <p className="mt-2 mb-6 max-w-2xl text-[15px] leading-relaxed text-soft">
                    Every pattern {BRAND.name} uses, labeled the way traders mark up their charts. Open one to learn what to look for, see real examples
                    next to look-alikes that aren&rsquo;t it, and master it on real-world charts. Then learn where your stop loss and take profit go.
                  </p>
                </>
              }
              history={history}
              place={place}
              go={go}
              up={up}
              practice={practice}
              scenarios={learn.progress.scenarios}
              onRunDone={learn.recordRun}
              exits={learn.progress.exits}
              realTickers={tickers}
            />
          </>
        )}
      </div>
    </div>
  )
}
