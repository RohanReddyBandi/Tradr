import type { CapacitorConfig } from '@capacitor/cli'

// The phone app: the website's own code, packed inside it (npm run app), so it
// works with no connection. Its name also lives in src/brand.ts; brand.test.ts
// checks that they agree.
const config: CapacitorConfig = {
  appId: 'com.rohanreddybandi.tradr',
  appName: 'Tradr',
  webDir: 'dist-app',
  backgroundColor: '#050505',
  ios: {
    // Each page scrolls inside itself, so the app as a whole shouldn't.
    scrollEnabled: false,
    allowsLinkPreview: false,
  },
  plugins: {
    // The launch screen stays until the first card is on the screen (src/native/start.ts).
    SplashScreen: { launchAutoHide: false },
  },
}

export default config
