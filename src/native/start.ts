import { App } from '@capacitor/app'
import { SplashScreen } from '@capacitor/splash-screen'
import { BRAND } from '../brand'
import { watchKeyboard } from './keyboard'
import { refreshReminders } from './reminders'
import { copySaves, restoreSaves } from './saves'

// Before the first screen is drawn: put back anything that went missing.
export async function beforeFirstScreen() {
  document.documentElement.classList.add('in-app')
  await restoreSaves().catch(() => {}) // a fresh start is better than none
}

// Once it's drawn: fade out the launch screen, and look after things in the background.
export function afterFirstScreen() {
  requestAnimationFrame(() => requestAnimationFrame(() => void SplashScreen.hide({ fadeOutDuration: 200 })))
  watchKeyboard()
  void refreshReminders()
  // Leaving the app: keep a copy of the saves, and drop today's reminder if you played.
  void App.addListener('appStateChange', ({ isActive }) => {
    void refreshReminders()
    if (!isActive) void copySaves().catch(() => {})
  })
}

// Links to a challenge or a profile open the app. The one that launched it is
// held until this is listening.
export function onLink(follow: (path: string) => void): () => void {
  const listening = App.addListener('appUrlOpen', ({ url }) => {
    const { origin, pathname } = new URL(url)
    if (origin === BRAND.site) follow(pathname)
  })
  return () => void listening.then((l) => l.remove())
}
