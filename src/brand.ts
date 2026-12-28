// The app's name and address. The code takes them from here; the web pages
// (index.html, c.html, p.html), public/manifest.webmanifest and the phone
// app's capacitor.config.ts have to spell them out, and brand.test.ts checks
// that they still agree.
export const BRAND = {
  name: 'Tradr',
  title: 'Tradr: swipe real stock charts', // the browser tab
  tagline: 'Swipe real stock charts. Learn to read them.',
  site: 'https://tradr-ebon.vercel.app',
} as const

// The address the way people say it, for pictures and videos.
export const ADDRESS = BRAND.site.replace('https://', '')
