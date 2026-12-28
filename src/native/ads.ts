import { registerPlugin } from '@capacitor/core'
import { adIsDue, adIsNear, type Since } from '../ads/timing'

// Google's ads, through the small plugin in ios/ads. This file is only in the
// app while ads are switched on (npm run ads).
interface AdsPlugin {
  prepare(options: { unit: string }): Promise<void>
  show(): Promise<{ shown: boolean }>
  choices(): Promise<{ canChange: boolean }>
  changeChoices(): Promise<void>
}
export const Ads = registerPlugin<AdsPlugin>('Ads')

let since: Since = { cards: 0, at: performance.timeOrigin } // when the app was opened

// Called each time somebody moves on to the next card. `played` is how many
// they've ever finished, and `unit` says whose ads these are.
export async function betweenCards(played: number, unit: string) {
  since = { ...since, cards: since.cards + 1 }
  if (adIsDue(played, since, Date.now()) && (await Ads.show()).shown) since = { cards: 0, at: Date.now() }
  else if (adIsNear(played, since)) await Ads.prepare({ unit })
}
