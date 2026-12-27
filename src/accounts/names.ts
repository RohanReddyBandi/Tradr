import { BRAND } from '../brand'
import { isClean } from '../lib/names'

// The address of somebody's page: /u/ and their username.

export const USERNAME_MAX = 20
export const pageLink = (username: string) => `${BRAND.site}/u/${username}`

export const usernameInPath = (path: string) => path.match(/^\/u\/([^/]+)\/?$/)?.[1] ?? null

// The same rule as in supabase/setup.sql.
export const isUsername = (text: string) => /^[a-z0-9_]{3,20}$/i.test(text) && /[a-z]/i.test(text)

// Fine to show to other people? Underscores and numbers can hide a word, so it's read without them too.
export const isFine = (username: string) => [username, username.replace(/_/g, ' '), username.replace(/[_\d]/g, '')].every(isClean)

// Somewhere to start from: "Rohan B" becomes "rohan_b".
export function suggestUsername(name: string): string {
  const plain = name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, USERNAME_MAX)
  return isUsername(plain) && isFine(plain) ? plain : ''
}
