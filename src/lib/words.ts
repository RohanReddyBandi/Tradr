// Putting a pattern's name in a sentence.

// "bull flag", but still "V-bottom" and "bullish Fibonacci pullback"
export const inSentence = (name: string) => (/^[A-Z]-/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1))

// These are more than one thing, so they take no "a".
export const isPlural = (name: string) => /^(higher highs|lower highs|three (white|black)|(rising|falling) three methods)/i.test(name)

// "a bull flag", "an inside bar", "three white soldiers"
export function aOrAn(name: string): string {
  if (isPlural(name)) return inSentence(name)
  return `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${inSentence(name)}`
}

// "the bull flag", "three white soldiers"
export const the = (name: string) => (isPlural(name) ? inSentence(name) : `the ${inSentence(name)}`)

// For the start of a sentence.
export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)
