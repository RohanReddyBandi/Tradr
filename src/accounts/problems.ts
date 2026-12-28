// What can go wrong with an account, and what to say about it.
const MESSAGES = {
  unreachable: 'Can’t reach your account right now. Check your connection and try again.',
  expired: 'You’ve been signed out. Sign in again to keep saving.',
  code: 'That code didn’t work. Check the numbers, or send a new one.',
  email: 'That email address doesn’t look right.',
  wait: 'That’s a lot of tries. Wait a minute, then try again.',
  closed: 'Sign-in isn’t open to everyone yet. Your progress is still saved on this device.',
  taken: 'Someone already has that name. Try another.',
  name: 'Use 3 to 20 letters, numbers or underscores.',
  reserved: 'That name can’t be used. Try another.',
  often: 'You’ve changed your name a lot today. Try again tomorrow.',
  unsaved: 'Your latest progress hasn’t reached your account yet.',
  outdated: 'Your account was saved by a newer version of Tradr. Update to keep saving.',
  failed: 'Something went wrong. Try again in a moment.',
}

export type Why = keyof typeof MESSAGES

export class AccountProblem extends Error {
  readonly why: Why
  constructor(why: Why) {
    super(MESSAGES[why])
    this.why = why
  }
}

export const whyOf = (error: unknown): Why => (error instanceof AccountProblem ? error.why : 'failed')
export const messageOf = (error: unknown): string => MESSAGES[whyOf(error)]
