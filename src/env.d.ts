// The build replaces all of these with plain values, so nothing that's
// switched off is carried along (see vite.config.ts).

// True in the phone app and false on the website.
declare const __IN_APP__: boolean

// The Supabase project behind accounts (src/accounts/project.json), or null while there isn't one.
declare const __ACCOUNTS__: { url: string; key: string } | null

// The AdMob ad unit behind the ads (src/ads/project.json), or null while there isn't
// one. The website never has any.
declare const __ADS__: { unit: string } | null
