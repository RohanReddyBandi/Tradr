// When to send the phone app's daily reminder, and what it says.

export interface Reminder {
  on: boolean
  time: string // 'HH:MM', on a 24-hour clock
}

export const NO_REMINDER: Reminder = { on: false, time: '17:00' }

export function parseReminder(raw: string | null): Reminder {
  try {
    const saved = JSON.parse(raw ?? 'null') as Partial<Reminder> | null
    if (typeof saved?.on !== 'boolean' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(saved.time ?? '')) return NO_REMINDER
    return { on: saved.on, time: saved.time! }
  } catch {
    return NO_REMINDER
  }
}

// It's set this many days ahead, and again each time the app is opened. So
// somebody who has stopped playing stops hearing from it.
const DAYS_AHEAD = 7

// The next reminders: one a day at your time, except today if that's already
// past or you've already played.
export function reminderTimes(now: Date, time: string, lastPlayed: number | null): Date[] {
  const [hour, minute] = time.split(':').map(Number)
  const played = lastPlayed !== null && new Date(lastPlayed).toDateString() === now.toDateString()
  const times: Date[] = []
  for (let day = 0; times.length < DAYS_AHEAD; day++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, minute)
    if (at > now && !(day === 0 && played)) times.push(at)
  }
  return times
}

const WORDS = [
  { title: 'Buy, sell or skip?', body: 'There’s a new chart waiting for you.' },
  { title: 'Got a minute?', body: 'One chart, one call.' },
  { title: 'What happens next?', body: 'Read the chart and make your call.' },
  { title: 'Keep your eye in', body: 'Patterns get easier to spot the more charts you read.' },
]

// A different line each day, the same one if it's worked out twice.
export const reminderWords = (at: Date) => WORDS[Math.floor(at.getTime() / 86_400_000) % WORDS.length]
