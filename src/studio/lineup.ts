// The posts, in order: a month at one a day. Real charts, lessons and
// quizzes take turns, so the feed doesn't repeat itself. `npm run videos`
// makes all of them. The captions never give the answer away.

export interface Episode {
  id: string // guess:<ticker>:<day>, pattern:<key>, or pick:<key>:<seed>
  hook?: string // the opening line, if the usual one isn't right
  caption: string
}

export const LINEUP: Episode[] = [
  { id: 'guess:NFLX:2011-10-24', caption: 'Down 55% in three months. Dip or trap? Comment your call before the answer.' },
  { id: 'pattern:bullFlag', caption: 'The bull flag, start to finish. Save this one for later.' },
  { id: 'pick:doubleBottom:5', caption: 'A or B? Pause it if you need to.' },
  { id: 'guess:TSLA:2013-05-08', caption: 'Up 47% already. Would you have chased it?' },
  { id: 'pattern:headAndShoulders', caption: 'Three highs, one neckline. The hard part is waiting for the break.' },
  { id: 'guess:BAC:2011-08-05', caption: 'Down a third in three months. Cheap yet? Comment your call.' },
  { id: 'pick:bullFlag:6', caption: 'Both look like flags. Only one is.' },
  { id: 'guess:NVDA:2016-11-10', caption: 'Buy, sell or skip? Comment before the timer runs out.' },
  { id: 'pattern:cupAndHandle', caption: 'How to tell a cup and handle from any old dip.' },
  { id: 'guess:NFLX:2013-01-23', caption: 'Up 72% in three months. Surely it’s done… right?' },
  { id: 'pattern:hammer', caption: 'One candle that tells you sellers lost the day.' },
  { id: 'pick:headAndShoulders:9', caption: 'Three highs each. Only one is a head and shoulders.' },
  { id: 'guess:MSFT:2000-03-31', caption: 'A real chart from March 2000. What would you have done?' },
  { id: 'pattern:ascendingTriangle', caption: 'Flat ceiling, rising lows. Here’s what traders watch for.' },
  { id: 'guess:FB:2013-07-24', hook: 'Down, then back up.\nWhat happens\ntomorrow?', caption: 'Almost back where it started after three months. What happens tomorrow? Comment your call.' },
  { id: 'pattern:falseBreakout', caption: 'The breakout that traps everyone who chased it. Save this one.' },
  { id: 'pick:cupAndHandle:4', caption: 'Both are bowls. Only one is a cup and handle.' },
  { id: 'guess:GOOGL:2008-03-19', caption: 'Down 38% in three months. Bargain, or still falling? Comment your call.' },
  { id: 'pattern:bullishEngulfing', hook: 'Learn the bullish engulfing pattern in 20 seconds.', caption: 'Two candles, and the second swallows the first. Here’s what it means.' },
  { id: 'guess:MRK:2004-09-29', hook: 'Looks calm, right?\nBuy, sell or skip?', caption: 'A quiet chart on a quiet day. Comment your call before the answer.' },
  { id: 'pick:inverseHeadAndShoulders:7', caption: 'Three lows each. Only one is an inverse head and shoulders.' },
  { id: 'guess:NFLX:2010-06-18', hook: 'It keeps going up.\nDo you join in, or\nbet against it?', caption: 'Up 72% in three months. Chase it, short it or leave it? Comment your call.' },
  { id: 'pattern:doubleTop', caption: 'Same ceiling twice. Here’s how to tell when it’s the real thing.' },
  { id: 'guess:AAPL:2007-04-12', hook: 'It’s April 2007.\nWould you have\nbought this stock?', caption: 'If you could go back to April 2007, would you have bought this one?' },
  { id: 'pattern:shootingStar', caption: 'A big push up that didn’t last the day. Here’s how to read it.' },
  { id: 'pick:doubleTop:4', caption: 'Count the tops, then comment A or B.' },
  { id: 'guess:AMD:2003-08-06', caption: 'Going nowhere for three months. Buy, sell or skip?' },
  { id: 'pattern:fallingWedge', caption: 'It’s falling, so why do traders call it bullish?' },
  { id: 'pick:ascendingTriangle:7', caption: 'Same flat ceiling. Look at the lows. A or B?' },
  { id: 'guess:AAPL:2008-09-26', hook: 'This stock just fell 25%\nin three months.\nBuy the dip?', caption: 'Down 25% in three months. Is the worst over? Comment your call.' },
]

const TAGS: Record<string, string> = {
  guess: '#stocks #stockmarket #trading #investing #learntotrade',
  pattern: '#chartpatterns #technicalanalysis #trading #stocks #learntotrade',
  pick: '#chartpatterns #trading #stocks #quiz #learntotrade',
}

export const captionFor = (episode: Episode) => `${episode.caption}\n\nPaper trading, not financial advice.\n${TAGS[episode.id.split(':')[0]]}`
