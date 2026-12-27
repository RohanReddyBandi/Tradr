// The small physical things a phone can do. In the phone app they use its
// haptics; on the web it's a short buzz where the browser allows one (iPhones
// don't), and nothing otherwise.

export type Buzz =
  | 'ready' // dragged far enough that letting go will count
  | 'made' // a call was made
  | 'good' // a winning trade, a right answer
  | 'bad' // a losing trade, a wrong answer

export function buzz(kind: Buzz) {
  if (__IN_APP__) void import('./native/haptics').then((m) => m.buzz(kind))
  else if (kind === 'ready') navigator.vibrate?.(8)
}
