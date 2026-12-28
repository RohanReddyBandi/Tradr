import { useEffect, useState } from 'react'
import type { ChartCard, Decision } from '../types'
import { chartCode } from '../lib/challenge'
import { makeDealer } from '../lib/generator'
import { drawRealCard, loadRealWindows, loadedRealWindows } from '../lib/realCards'
import { analyze, type Breakdown } from '../lib/analyze'
import { DEFAULT_POSITION_SHARE, type Direction, type TradePlan } from '../lib/trade'
import type { TradeRecord } from '../lib/stats'
import { gradeMarkup, type ChartMarkup, type Drawing, type MarkupReview } from '../lib/userMarkup'
import type { Tool } from '../components/DrawingLayer'
import { fetchTheRest } from '../later'
import { isNumber, isTradeRecord, readSaved, writeSaved } from './saved'

export const STARTING_BALANCE = 10_000

// A card you swiped buy or sell on, waiting for you to set up the trade.
export interface PendingTrade {
  card: ChartCard
  direction: Direction
  draft?: SetupDraft // what you'd filled in, if you left halfway to look something up
}

// What's on the setup screen so far.
export interface SetupDraft {
  direction: Direction
  sizeText: string
  stopText: string
  targetText: string
  placed: { stop: boolean; target: boolean } // moved from where they started?
  range: { min: number; max: number } // the prices the chart shows
  tool: Tool
  drawings: Drawing[]
  pattern: string | null
}

// A card you've finished, ready for its Breakdown.
export interface Review {
  card: ChartCard
  breakdown: Breakdown
  settled: boolean // has the P&L been added to the balance yet?
  again: boolean // a friend's chart you've already played, so it doesn't count a second time
  balanceBefore: number // your balance when you made the call
  markup: ChartMarkup | null // what you drew on the setup chart
  markupReview: MarkupReview | null // how it was graded (null if you drew nothing)
}

// What's saved: the balance and the history, newest card first.
export interface SavedGame {
  version: 1
  balance: number
  history: TradeRecord[]
  startedAt?: number // when you last started over; missing if you never have
}

const STORAGE_KEY = 'tradr:v1'

export const NEW_GAME: SavedGame = { version: 1, balance: STARTING_BALANCE, history: [] }

export function readGame(value: unknown): SavedGame | null {
  const saved = value as Partial<SavedGame> | null
  if (saved?.version !== 1 || !isNumber(saved.balance) || !Array.isArray(saved.history)) return null
  // Keep every record that checks out; a damaged one is dropped, not fatal.
  const history = saved.history.filter(isTradeRecord)
  return { version: 1, balance: saved.balance, history, ...(isNumber(saved.startedAt) && { startedAt: saved.startedAt }) }
}

// How many cards have been played, for numbering the next one.
const played = ({ history }: SavedGame) => Math.max(history.length, history[0]?.cardNumber ?? 0)

// About a third of the cards are real charts, once those have loaded.
const REAL_SHARE = 0.35

// Generated cards come from a shuffled "bag" of every setup, so the same
// setup doesn't come back until you've seen all the others.
const dealGenerated = makeDealer()

function nextCard(number: number): ChartCard {
  const real = loadedRealWindows()
  return real && Math.random() < REAL_SHARE ? drawRealCard(real, number) : dealGenerated(number)
}

// A fresh deck, numbered on from the last card played.
const freshDeck = (lastNumber: number) => [1, 2, 3].map((n) => nextCard(lastNumber + n))

// All of the game's state lives here, so switching tabs doesn't lose it.
export function useGame() {
  const [saved, setSaved] = useState(() => readGame(readSaved(STORAGE_KEY)) ?? NEW_GAME)
  const { balance, history } = saved
  const [deck, setDeck] = useState<ChartCard[]>(() => freshDeck(played(saved)))
  const [pending, setPending] = useState<PendingTrade | null>(null)
  const [review, setReview] = useState<Review | null>(null)

  // Save whenever the balance or history changes.
  useEffect(() => writeSaved(STORAGE_KEY, saved), [saved])

  // With the first card up, load the other screens and then the real charts, which later cards can use.
  useEffect(() => {
    void fetchTheRest()
      .then(loadRealWindows)
      .catch(() => {
        // If they can't load, every card is simply a generated one.
      })
  }, [])

  // The usual position size, used as the default and to show what skips missed.
  const stake = Math.round(balance * DEFAULT_POSITION_SHARE * 100) / 100

  // Grade the card, open its Breakdown, and move the deck along.
  function finish(card: ChartCard, decision: Decision, plan: TradePlan | null, markup: ChartMarkup | null = null) {
    const markupReview = markup ? gradeMarkup(card, markup) : null
    setReview({
      card,
      breakdown: analyze(card, decision, plan, stake),
      settled: false,
      again: !!card.challenge && !!card.origin && history.some((h) => h.chart === chartCode(card.origin!)),
      balanceBefore: balance,
      markup: markupReview ? markup : null,
      markupReview,
    })
    setDeck((cards) => [...cards.slice(1), nextCard(cards[cards.length - 1].number + 1)])
  }

  // You swiped. A skip goes straight to the Breakdown; buy and sell open the trade setup.
  function decide(decision: Decision) {
    const card = deck[0]
    if (decision === 'skip') finish(card, 'skip', null)
    else setPending({ card, direction: decision === 'buy' ? 'long' : 'short' })
  }

  // You confirmed the trade on the setup screen, with whatever you drew on the chart.
  function enterTrade(plan: TradePlan, markup: ChartMarkup) {
    if (!pending) return
    finish(pending.card, plan.direction === 'long' ? 'buy' : 'sell', plan, markup)
    setPending(null)
  }

  // You went to another tab halfway through setting up: it's all there when you come back.
  function keepSetup(draft: SetupDraft) {
    setPending((p) => p && { ...p, draft })
  }

  // You backed out of the setup screen: the card is still on top of the deck.
  function cancelTrade() {
    setPending(null)
  }

  // The replay finished: now the result counts. Guarded so it only happens once.
  function settle() {
    if (!review || review.settled) return
    if (review.again) return setReview({ ...review, settled: true })
    const { card, breakdown: b, markupReview: m } = review
    const balanceAfter = Math.round((balance + b.pnl) * 100) / 100
    const record: TradeRecord = {
      id: card.id,
      cardNumber: card.number,
      setupName: card.real ? `${card.real.ticker} · ${card.setup.name}` : card.setup.name,
      ticker: card.real?.ticker ?? null,
      difficulty: card.difficulty,
      decision: b.decision,
      grade: b.grade,
      outcome: b.outcome,
      pnl: b.pnl,
      r: b.result ? b.result.r : null,
      missedPnl: b.missed ? b.missed.result.pnl : null,
      stopAccuracy: b.plan && b.best ? b.best.stopAccuracy : null,
      targetAccuracy: b.plan && b.best ? b.best.targetAccuracy : null,
      markup: m ? { right: m.right, total: m.total } : null,
      balanceAfter,
      patterns: b.findings.map((f) => f.name),
      at: Date.now(),
      ...(card.origin && { chart: chartCode(card.origin) }),
    }
    setReview({ ...review, settled: true })
    setSaved((s) => ({ ...s, balance: balanceAfter, history: [record, ...s.history] }))
  }

  // Leave the Breakdown and show the next card.
  function next() {
    settle()
    setReview(null)
  }

  // A friend sent a chart: it goes on top of the deck, and the cards that were
  // there wait underneath.
  function playChallenge(card: ChartCard) {
    next()
    setPending(null)
    setDeck((cards) => [
      { ...card, id: `${card.id}-sent-${Date.now().toString(36)}`, number: cards[0].number },
      ...cards.map((c) => ({ ...c, number: c.number + 1 })),
    ])
  }

  // Start over: $10,000, no history.
  function reset() {
    setSaved({ ...NEW_GAME, startedAt: Date.now() })
    setPending(null)
    setReview(null)
    setDeck(freshDeck(0))
  }

  // Your account had newer progress: carry on from that. The cards waiting are
  // the same ones, numbered on from there.
  function adopt(game: SavedGame) {
    setSaved(game)
    setDeck((cards) => cards.map((c, k) => ({ ...c, number: played(game) + 1 + k })))
  }

  return { saved, balance, history, deck, pending, review, decide, enterTrade, keepSetup, cancelTrade, settle, next, playChallenge, reset, adopt }
}

export type Game = ReturnType<typeof useGame>
