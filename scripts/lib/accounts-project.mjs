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

// What an account keeps, in Apple's words. It goes in the phone app's privacy
// file, and matches the answers in store/LISTING.md.
const COLLECTED = ['Name', 'EmailAddress', 'UserID', 'GameplayContent']

// The phone app's PrivacyInfo.xcprivacy, saying what's collected while accounts
// are on, or that nothing is.
export function withCollected(manifest, on) {
  const kinds = COLLECTED.map((kind) =>
    [
      '\t\t<dict>',
      '\t\t\t<key>NSPrivacyCollectedDataType</key>',
      `\t\t\t<string>NSPrivacyCollectedDataType${kind}</string>`,
      '\t\t\t<key>NSPrivacyCollectedDataTypeLinked</key>',
      '\t\t\t<true/>',
      '\t\t\t<key>NSPrivacyCollectedDataTypeTracking</key>',
      '\t\t\t<false/>',
      '\t\t\t<key>NSPrivacyCollectedDataTypePurposes</key>',
      '\t\t\t<array>',
      '\t\t\t\t<string>NSPrivacyCollectedDataTypePurposeAppFunctionality</string>',
      '\t\t\t</array>',
      '\t\t</dict>\n',
    ].join('\n'),
  )
  return manifest.replace(
    /(<key>NSPrivacyCollectedDataTypes<\/key>\n)\t<array(?:\/>|>\n[\s\S]*?\n\t<\/array>)/,
    (_, key) => `${key}${on ? `\t<array>\n${kinds.join('')}\t</array>` : '\t<array/>'}`,
  )
}
