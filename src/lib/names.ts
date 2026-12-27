import { englishDataset, englishRecommendedTransformers, RegExpMatcher } from 'obscenity'

// Names people choose are shown to other people (on links, share pictures and
// profiles), so every one goes through here first.

export const NAME_MAX = 20

const matcher = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers })
export const isClean = (text: string) => !matcher.hasMatch(text)

// Tidies what was typed: no line breaks or invisible characters, single
// spaces, and not too long.
export function tidyName(text: string): string {
  const visible = text.normalize('NFKC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, '')
  return [...visible.replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim()
}

// What to call somebody whose name came from a link: their name if it's fine
// to show, or else something neutral.
export function safeName(text: string, fallback = 'A friend'): string {
  const name = tidyName(text)
  return name && isClean(name) ? name : fallback
}
