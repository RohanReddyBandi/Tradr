import { LocalNotifications } from '@capacitor/local-notifications'
import { parseReminder, reminderTimes, reminderWords, type Reminder } from '../lib/reminders'

const KEY = 'tradr:reminder:v1'
const GAME = 'tradr:v1'

export const savedReminder = () => parseReminder(localStorage.getItem(KEY))

function lastPlayed(): number | null {
  try {
    const at = JSON.parse(localStorage.getItem(GAME) ?? 'null')?.history?.[0]?.at
    return typeof at === 'number' ? at : null
  } catch {
    return null
  }
}

// Clears what was set and sets it again from now. Runs when the app opens and
// when you leave it, so playing today cancels today's.
export async function refreshReminders() {
  try {
    await LocalNotifications.cancelAll()
    const { on, time } = savedReminder()
    if (!on || (await LocalNotifications.checkPermissions()).display !== 'granted') return
    await LocalNotifications.schedule({
      notifications: reminderTimes(new Date(), time, lastPlayed()).map((at, k) => ({ id: k + 1, ...reminderWords(at), schedule: { at } })),
    })
  } catch {
    // Reminders are a nicety: the game goes on without them.
  }
}

// Saves your choice. Turning it on asks iOS for permission the first time;
// false means notifications are blocked for this app.
export async function setReminder(next: Reminder): Promise<boolean> {
  const allowed = !next.on || (await LocalNotifications.requestPermissions()).display === 'granted'
  localStorage.setItem(KEY, JSON.stringify(allowed ? next : { ...next, on: false }))
  await refreshReminders()
  return allowed
}
