import { Preferences } from '@capacitor/preferences'

// iOS may clear what a web page saved when a phone runs low on space, and the
// game's balance and history are saved that way. So the app keeps a copy in
// its own settings and puts it back if it's ever missing.

const COPY = 'saves'
const ours = (key: string) => key.startsWith('tradr:')

const read = () => Object.fromEntries(Object.entries(localStorage).filter(([key]) => ours(key)))

export async function restoreSaves() {
  if (Object.keys(read()).length) return
  const { value } = await Preferences.get({ key: COPY })
  if (!value) return
  for (const [key, text] of Object.entries(JSON.parse(value) as Record<string, unknown>)) if (ours(key) && typeof text === 'string') localStorage.setItem(key, text)
}

export const copySaves = () => Preferences.set({ key: COPY, value: JSON.stringify(read()) })
