import type { ChallengeFrom, Decision } from '../types'
import { formatR } from '../format'

// Who did better on the same chart. A skip counts as 0R: it's better than a
// losing trade and worse than a winning one.

export interface Versus {
  result: 'win' | 'loss' | 'tie'
  title: string
  line: string
}

const tenths = (r: number | null) => Math.round((r ?? 0) * 10)

export function versus(call: Decision, r: number | null, them: ChallengeFrom): Versus {
  const gap = tenths(r) - tenths(them.r)
  const result = gap > 0 ? 'win' : gap < 0 ? 'loss' : 'tie'
  const by = formatR(Math.abs(gap) / 10).slice(1)
  const title = { win: `You beat ${them.name}`, loss: `${them.name} beat you`, tie: `You tied with ${them.name}` }[result]

  let line: string
  if (call === 'skip' && them.call === 'skip') line = 'You both stayed out.'
  else if (call === 'skip') line = result === 'win' ? `Staying out was the better call, by ${by}.` : result === 'loss' ? `They took the trade you skipped, and it paid ${by}.` : 'Their trade went nowhere, so skipping it cost you nothing.'
  else if (them.call === 'skip') line = result === 'win' ? `You took the trade they skipped, and it paid ${by}.` : result === 'loss' ? `They stayed out of it, which was better by ${by}.` : 'They skipped it, and your trade went nowhere.'
  else if (result === 'tie') line = 'The same result, to a tenth of an R.'
  else if (call !== them.call) line = `You went opposite ways, and ${result === 'win' ? 'yours' : 'theirs'} was better by ${by}.`
  else line = `You both ${call === 'buy' ? 'bought' : 'sold'} it. ${result === 'win' ? 'Yours' : 'Theirs'} was better by ${by}.`
  return { result, title, line }
}
