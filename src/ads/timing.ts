// When an ad can come up: between two cards, and only
//   - for people who've got to know the game first
//   - a few cards and a few minutes after the last one, or after opening the app
export const AD_RULES = { newUntil: 10, cards: 5, minutes: 3 }

// Since the last ad, or since the app was opened if there hasn't been one.
export interface Since {
  cards: number
  at: number
}

// `played` is how many cards this person has ever finished.
export const adIsDue = (played: number, since: Since, now: number) =>
  played >= AD_RULES.newUntil && since.cards >= AD_RULES.cards && now - since.at >= AD_RULES.minutes * 60_000

// Time to fetch one, so it's ready when it's needed.
export const adIsNear = (played: number, since: Since) => played >= AD_RULES.newUntil && since.cards >= AD_RULES.cards - 2
