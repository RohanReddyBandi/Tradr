import { useEffect, useEffectEvent, useMemo, useState, type FormEvent } from 'react'
import type { Candle } from '../types'
import type { PendingTrade, SetupDraft } from '../game/useGame'
import { useKeys } from '../game/useKeys'
import { CandleChart } from '../components/CandleChart'
import { TradeLines } from '../components/TradeLines'
import { DrawingLayer, type Tool } from '../components/DrawingLayer'
import { BackIcon } from '../components/icons'
import { CandleSheet, PatternSheet, ToolBar, ToolHint, YourRead } from './MarkupTools'
import type { ChartMarkup, Drawing } from '../lib/userMarkup'
import {
  DEFAULT_POSITION_SHARE,
  openingPlan,
  planProblem,
  riskAndReward,
  sizeForRisk,
  type Direction,
  type TradePlan,
} from '../lib/trade'
import { formatMoney, formatRatio, formatShare } from '../format'

interface Props {
  pending: PendingTrade
  balance: number
  onConfirm: (plan: TradePlan, markup: ChartMarkup) => void
  onLeave: (draft: SetupDraft) => void // called with what's filled in when the screen goes away
  onCancel: () => void
}

const SIZE_CHOICES = [0.05, 0.1, 0.25, 1] // quick-pick shares of your balance (1 = all of it)
const RISK_CHOICES = [0.005, 0.01, 0.02] // or: the share of your balance a stopped-out trade loses

// How you like to size trades, remembered in this browser: a dollar amount
// (null), or a share of your balance to risk, sized from the stop.
const SIZING_KEY = 'tradr:sizing'
function savedRiskShare(): number | null {
  try {
    const share = Number(localStorage.getItem(SIZING_KEY))
    return RISK_CHOICES.includes(share) ? share : null
  } catch {
    return null
  }
}
function saveRiskShare(share: number | null) {
  try {
    localStorage.setItem(SIZING_KEY, share === null ? 'amount' : String(share))
  } catch {
    // Not saved: it just starts in the default next time.
  }
}

// "1,000.00" -> 1000. Commas and dollar signs are ignored.
const parseAmount = (text: string) => Number(text.replace(/[$,\s]/g, ''))
const asAmount = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// The price range the chart shows: every candle plus the stop and target,
// with a little room above and below.
function chartRange(candles: Candle[], levels: number[]) {
  const prices = [...candles.flatMap((c) => [c.low, c.high]), ...levels.filter(Number.isFinite)]
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const pad = (max - min) * 0.08
  return { min: min - pad, max: max + pad }
}

export function TradeSetupView({ pending, balance, onConfirm, onLeave, onCancel }: Props) {
  const { card, draft } = pending
  const [direction, setDirection] = useState<Direction>(draft?.direction ?? pending.direction)
  // The stop and target start far out at the chart's edges: where they go is your call.
  const start = useMemo(
    () => openingPlan(card.candles, pending.direction, balance * DEFAULT_POSITION_SHARE),
    [card, pending.direction, balance],
  )

  // The form keeps what you typed as text, so half-typed numbers like "12." don't get mangled.
  const [sizeText, setSizeText] = useState(draft?.sizeText ?? asAmount(start.size))
  const [stopText, setStopText] = useState(draft?.stopText ?? start.stop.toFixed(2))
  const [targetText, setTargetText] = useState(draft?.targetText ?? start.target.toFixed(2))
  const [placed, setPlaced] = useState(draft?.placed ?? { stop: false, target: false }) // moved from where they started?
  const [riskShare, setRiskShare] = useState(savedRiskShare) // sizing from the stop (null: a dollar amount)
  const [lastRiskShare, setLastRiskShare] = useState(riskShare ?? 0.01)

  // Your markup: lines, levels, named candles, and the chart pattern.
  const [tool, setTool] = useState<Tool>(draft?.tool ?? 'trade')
  const [drawings, setDrawings] = useState<Drawing[]>(draft?.drawings ?? [])
  const [pattern, setPattern] = useState<string | null>(draft?.pattern ?? null)
  const [sheet, setSheet] = useState<{ kind: 'candle'; index: number } | { kind: 'pattern' } | null>(null)
  const slots = card.candles.length + 8
  const namedCandle = (index: number) => drawings.find((d): d is Extract<Drawing, { kind: 'candle' }> => d.kind === 'candle' && d.index === index)

  function nameCandle(index: number, key: string | null) {
    setDrawings((ds) => {
      const rest = ds.filter((d) => !(d.kind === 'candle' && d.index === index))
      return key ? [...rest, { kind: 'candle', index, key }] : rest
    })
    setSheet(null)
  }

  // Sized from the stop, the position follows the stop as you move it.
  const riskSize = riskShare === null ? null : sizeForRisk(balance * riskShare, start.entry, parseAmount(stopText), balance)
  const plan: TradePlan = {
    direction,
    entry: start.entry,
    size: riskShare === null ? parseAmount(sizeText) : (riskSize ?? 0),
    stop: parseAmount(stopText),
    target: parseAmount(targetText),
  }
  const problem = riskShare !== null && riskSize === null ? 'Set a stop loss to size the trade from.' : planProblem(plan, balance)
  const capped = riskShare !== null && riskSize !== null && riskSize >= balance

  function sizeBy(share: number | null) {
    if (share === null) {
      // Back to a dollar amount, starting from the size you had.
      if (riskSize !== null) setSizeText(asAmount(riskSize))
    } else setLastRiskShare(share)
    setRiskShare(share)
    saveRiskShare(share)
  }
  const { risk, reward } = riskAndReward(plan)
  const long = direction === 'long'

  // The chart's price range only grows when a level lands outside it (typed
  // in, or flipped by switching direction). Dragging stays inside, so the
  // chart never shifts under your finger.
  const [range, setRange] = useState(() => draft?.range ?? chartRange(card.candles, [start.stop, start.target]))
  function fitLevels(stop: number, target: number) {
    const outside = [stop, target].some((p) => Number.isFinite(p) && p > 0 && (p < range.min || p > range.max))
    if (outside) setRange(chartRange(card.candles, [stop, target]))
  }

  function typeLevel(level: 'stop' | 'target', text: string) {
    setPlaced((p) => ({ ...p, [level]: true }))
    if (level === 'stop') setStopText(text)
    else setTargetText(text)
    const price = parseAmount(text)
    fitLevels(level === 'stop' ? price : plan.stop, level === 'target' ? price : plan.target)
  }

  // On a computer the other tabs are still in reach from here. What you've filled in is
  // handed back on the way out, so looking a pattern up in Learn doesn't lose it.
  const handBack = useEffectEvent(() => onLeave({ direction, sizeText, stopText, targetText, placed, range, tool, drawings, pattern }))
  useEffect(() => () => handBack(), [])

  // Escape goes back to the card (a picker that's open closes first; it handles its own Escape).
  useKeys((key) => {
    if (key === 'Escape') onCancel()
    return key === 'Escape'
  })

  // Switching between long and short sends the stop and target back out, on their new sides.
  function chooseDirection(next: Direction) {
    if (next === direction) return
    const flipped = openingPlan(card.candles, next, plan.size || start.size)
    setDirection(next)
    setPlaced({ stop: false, target: false })
    setStopText(flipped.stop.toFixed(2))
    setTargetText(flipped.target.toFixed(2))
    fitLevels(flipped.stop, flipped.target)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!problem) onConfirm(plan, { drawings, pattern })
  }

  const sizeShare = plan.size / balance

  return (
    <>
      <form onSubmit={submit} className="h-full overflow-y-auto lg:overflow-hidden">
        <div className="mx-auto flex min-h-full max-w-md flex-col md:max-w-lg lg:grid lg:h-full lg:max-w-[1240px] lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[minmax(0,1fr)] lg:gap-10 lg:px-10 lg:py-8">
          {/* Left: the chart with draggable lines. */}
          <section className="flex flex-col lg:min-h-0">
            <header className="flex items-center justify-between px-3 pt-4 pb-2 lg:px-0 lg:pt-0 lg:pb-4">
              <button
                type="button"
                onClick={onCancel}
                aria-label="Back to the card"
                className="grid size-11 place-items-center rounded-full text-neutral-200 transition-colors hover:bg-neutral-900"
              >
                <BackIcon />
              </button>
              <h1 className="text-xl font-bold tracking-tight lg:text-2xl">Set up trade</h1>
              <span
                className={`rounded-full border px-4 py-1.5 text-sm font-bold ${
                  long ? 'border-up/30 bg-up/10 text-up' : 'border-down/30 bg-down/10 text-down'
                }`}
              >
                {long ? 'BUY' : 'SELL'}
              </span>
            </header>

            {/* The chart grows while you draw on it, so there's more room to aim. */}
            <div
              className={`px-2 transition-[height] duration-300 lg:min-h-[360px] lg:flex-1 lg:rounded-3xl lg:border lg:border-edge lg:bg-card lg:p-3 ${
                tool === 'trade' ? 'h-[248px] tall:h-[262px]' : 'h-[320px] tall:h-[360px]'
              }`}
            >
              <CandleChart
                candles={card.candles}
                slots={slots}
                priceRange={range}
                label={`Chart of card ${card.number} with your entry, stop loss, and take profit`}
                overlay={(project) => (
                  <>
                    <TradeLines
                      project={project}
                      direction={direction}
                      entry={plan.entry}
                      stop={plan.stop}
                      target={plan.target}
                      range={range}
                      onChange={(level, price) => {
                        setPlaced((p) => ({ ...p, [level]: true }))
                        ;(level === 'stop' ? setStopText : setTargetText)(price.toFixed(2))
                      }}
                    />
                    <DrawingLayer
                      project={project}
                      candles={card.candles}
                      slots={slots}
                      tool={tool}
                      drawings={drawings}
                      selected={sheet?.kind === 'candle' ? sheet.index : null}
                      onAdd={(d) => setDrawings((ds) => [...ds, d])}
                      onPickCandle={(index) => setSheet({ kind: 'candle', index })}
                    />
                  </>
                )}
              />
            </div>
            <div className="px-4 pt-3 lg:px-0">
              <ToolBar tool={tool} onTool={setTool} canUndo={drawings.length > 0} onUndo={() => setDrawings((ds) => ds.slice(0, -1))} />
              <div className="pt-2">
                <ToolHint tool={tool} />
              </div>
            </div>
          </section>

          {/* Right: the numbers. */}
          <div className="flex flex-1 flex-col gap-4 px-4 pt-3 lg:-mr-4 lg:min-h-0 lg:gap-6 lg:overflow-y-auto lg:pr-4 lg:pl-0 lg:pt-12">
            <YourRead
              drawings={drawings}
              pattern={pattern}
              onNamePattern={() => setSheet({ kind: 'pattern' })}
              onClearPattern={() => setPattern(null)}
              onRename={(index) => setSheet({ kind: 'candle', index })}
              onRemove={(k) => setDrawings((ds) => ds.filter((_, i) => i !== k))}
            />

            <div role="radiogroup" aria-label="Direction" className="grid grid-cols-2 gap-1 rounded-2xl border border-edge bg-card p-1">
              {(['long', 'short'] as const).map((d) => {
                const selected = direction === d
                const tone = d === 'long' ? 'border-up/40 bg-up/10 text-up' : 'border-down/40 bg-down/10 text-down'
                return (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => chooseDirection(d)}
                    className={`h-11 rounded-xl border text-[17px] font-semibold transition-colors ${
                      selected ? tone : 'border-transparent text-muted hover:text-soft'
                    }`}
                  >
                    {d === 'long' ? 'Buy (long)' : 'Sell (short)'}
                  </button>
                )
              })}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="size" className="text-[15px] text-soft">
                  Position size
                </label>
                <div role="radiogroup" aria-label="Size by" className="grid grid-cols-2 gap-0.5 rounded-xl border border-edge p-0.5">
                  {[
                    { id: 'amount', label: 'Amount', share: null },
                    { id: 'risk', label: 'Risk', share: lastRiskShare },
                  ].map((m) => {
                    const on = (riskShare === null) === (m.share === null)
                    return (
                      <button
                        key={m.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => !on && sizeBy(m.share)}
                        className={`h-8 rounded-[10px] px-3 text-[13px] font-medium transition-colors ${on ? 'bg-neutral-800 text-white' : 'text-muted hover:text-soft'}`}
                      >
                        {m.label}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {riskShare === null
                  ? SIZE_CHOICES.map((share) => {
                      const selected = Math.abs(plan.size - balance * share) < 0.01
                      return (
                        <button
                          key={share}
                          type="button"
                          onClick={() => setSizeText(asAmount(Math.round(balance * share * 100) / 100))}
                          className={`h-9 rounded-xl border px-3 text-sm transition-colors ${
                            selected ? 'border-neutral-600 bg-neutral-900 text-white' : 'border-edge text-muted hover:text-soft'
                          }`}
                        >
                          {share * 100}%
                        </button>
                      )
                    })
                  : RISK_CHOICES.map((share) => (
                      <button
                        key={share}
                        type="button"
                        onClick={() => sizeBy(share)}
                        aria-pressed={riskShare === share}
                        className={`h-9 rounded-xl border px-3 text-sm transition-colors ${
                          riskShare === share ? 'border-neutral-600 bg-neutral-900 text-white' : 'border-edge text-muted hover:text-soft'
                        }`}
                      >
                        {share * 100}%
                      </button>
                    ))}
                <span className="text-xs text-muted">{riskShare === null ? 'of your balance' : 'of your balance at risk'}</span>
              </div>
              <div className="mt-2 flex h-12 items-center rounded-2xl border border-edge bg-card px-4 focus-within:border-neutral-500">
                <span className="font-mono text-lg text-muted">$</span>
                <input
                  id="size"
                  inputMode="decimal"
                  autoComplete="off"
                  value={riskShare === null ? sizeText : riskSize !== null ? asAmount(riskSize) : ''}
                  onChange={(e) => {
                    // Typing an amount switches back to sizing by amount.
                    if (riskShare !== null) {
                      setRiskShare(null)
                      saveRiskShare(null)
                    }
                    setSizeText(e.target.value)
                  }}
                  onBlur={() => riskShare === null && Number.isFinite(plan.size) && plan.size > 0 && setSizeText(asAmount(plan.size))}
                  className="ml-1 min-w-0 flex-1 bg-transparent font-mono text-lg outline-none"
                />
                <span className="shrink-0 text-xs text-muted">
                  {Number.isFinite(sizeShare) && plan.size > 0 ? `${formatShare(sizeShare)} of balance` : ''}
                </span>
              </div>
              {riskShare !== null && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted" aria-live="polite">
                  {capped
                    ? `Your stop is so close that ${riskShare * 100}% risk would need more than your whole balance, so it’s capped at your balance.`
                    : `If the stop is hit you lose about ${formatMoney(balance * riskShare)}. Move the stop and the size follows: a wider stop means fewer shares, not more risk.`}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {!(placed.stop && placed.target) && (
                <p className="col-span-2 -mb-1 text-[14px] leading-relaxed text-soft">
                  Your stop loss and take profit start far out. Drag {placed.stop ? 'the TP line' : placed.target ? 'the SL line' : 'the SL and TP lines'} to
                  where you&rsquo;d really get out.
                </p>
              )}
              <PriceInput id="stop" label="Stop loss" value={stopText} onChange={(v) => typeLevel('stop', v)} tone="text-down" />
              <PriceInput id="target" label="Take profit" value={targetText} onChange={(v) => typeLevel('target', v)} tone="text-up" />
            </div>

            <div className="grid grid-cols-3 divide-x divide-edge rounded-2xl border border-edge bg-card py-3 text-center">
              <Summary label="At risk" value={problem ? '—' : `−${formatMoney(risk)}`} tone="text-down" note={problem ? '' : `${((risk / balance) * 100).toFixed(1)}% of balance`} />
              <Summary label="Reward" value={problem ? '—' : `+${formatMoney(reward)}`} tone="text-up" />
              <Summary label="Risk : reward" value={problem || risk === 0 ? '—' : formatRatio(reward / risk)} tone="text-white" />
            </div>

            {/* At the bottom, and it sticks there while the rest scrolls. */}
            <div className="sticky bottom-0 mt-auto bg-base pb-[max(1rem,env(safe-area-inset-bottom))] typing:pb-4 lg:pb-0">
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-full h-4 bg-linear-to-t from-base to-transparent lg:h-6" />
              <p aria-live="polite" className="min-h-6 pb-1 text-sm text-amber">
                {problem}
              </p>
              <button
                type="submit"
                disabled={!!problem}
                className={`h-14 w-full rounded-2xl text-lg font-semibold text-black transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                  long ? 'bg-up hover:bg-[#5fe6ab]' : 'bg-down hover:bg-[#f47a72]'
                }`}
              >
                Enter {direction} at {plan.entry.toFixed(2)}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Outside the form, so tapping a pattern can't submit the trade. */}
      {sheet?.kind === 'candle' && (
        <CandleSheet
          candles={card.candles}
          index={sheet.index}
          current={namedCandle(sheet.index)?.key ?? null}
          onPick={(key) => nameCandle(sheet.index, key)}
          onRemove={() => nameCandle(sheet.index, null)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'pattern' && (
        <PatternSheet
          current={pattern}
          onPick={(key) => {
            setPattern(key)
            setSheet(null)
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  )
}

function PriceInput(props: { id: string; label: string; value: string; onChange: (v: string) => void; tone: string }) {
  return (
    <div>
      <label htmlFor={props.id} className="text-[15px] text-soft">
        {props.label}
      </label>
      <input
        id={props.id}
        inputMode="decimal"
        autoComplete="off"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className={`mt-2 h-12 w-full rounded-2xl border border-edge bg-card px-4 font-mono text-lg outline-none focus:border-neutral-500 ${props.tone}`}
      />
    </div>
  )
}

function Summary({ label, value, tone, note }: { label: string; value: string; tone: string; note?: string }) {
  return (
    <div className="px-2">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`mt-1 font-mono text-lg ${tone}`}>{value}</div>
      {note && <div className="mt-0.5 text-[11px] text-muted">{note}</div>}
    </div>
  )
}
