// Rules about the Supabase project behind accounts, shared by the script that
// sets it (npm run accounts) and the test that checks it.

// The site is public, so its key has to be the publishable one (or the older
// "anon" one). The secret keys open everything and must never get here.
export function mayBePublic(key) {
  if (/^sb_publishable_\w+$/.test(key)) return true
  try {
    const [, payload, signature] = key.split('.')
    return Boolean(signature) && JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon'
  } catch {
    return false
  }
}

// The site's security rules, letting it talk to this project and nowhere else.
export const withProject = (rules, url) => rules.replace(/connect-src 'self'[^;]*;/, `connect-src 'self'${url ? ` ${url}` : ''};`)
