// The posts, in order: about two weeks at one a day. Real charts, lessons and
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
]

const TAGS: Record<string, string> = {
  guess: '#stocks #stockmarket #trading #investing #learntotrade',
  pattern: '#chartpatterns #technicalanalysis #trading #stocks #learntotrade',
  pick: '#chartpatterns #trading #stocks #quiz #learntotrade',
}

export const captionFor = (episode: Episode) => `${episode.caption}\n\nPaper trading, not financial advice.\n${TAGS[episode.id.split(':')[0]]}`
