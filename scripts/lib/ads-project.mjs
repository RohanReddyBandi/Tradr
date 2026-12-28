// Rules about the AdMob app behind Google's ads, shared by the script that sets
// it (npm run ads) and the test that checks it.

// Google's own practice app, which only ever shows practice ads.
export const PRACTICE = { app: 'ca-app-pub-3940256099942544~1458002511', unit: 'ca-app-pub-3940256099942544/4411468910' }

const publisherOf = (id) => id.match(/^ca-app-pub-(\d{16})[~/]\d{10}$/)?.[1]

// What's wrong with these two IDs, or nothing if they're fine.
export function problemWith({ app, unit }) {
  if (!publisherOf(app) || !app.includes('~')) return 'That app ID doesn’t look right. It has a ~ in it, like ca-app-pub-1234567890123456~1234567890'
  if (!publisherOf(unit) || !unit.includes('/')) return 'That ad unit ID doesn’t look right. It has a / in it, like ca-app-pub-1234567890123456/1234567890'
  if (publisherOf(app) !== publisherOf(unit)) return 'Those two are from different AdMob accounts.'
  if (publisherOf(app) === publisherOf(PRACTICE.app)) return 'Those are Google’s practice IDs, which never earn anything. Use the ones from your own AdMob account.'
}

// The file at the site's /app-ads.txt, which says who may sell ads in the app.
export const appAdsFile = (app) => `google.com, pub-${publisherOf(app)}, DIRECT, f08c47fec0942fa0\n`

// Google and the ad buyers it works with, so they can count installs without
// tracking anybody (https://developers.google.com/admob/ios/quick-start).
const NETWORKS =
  'cstr6suwn9 4fzdc2evr5 2fnua5tdw4 ydx93a7ass p78axxw29g v72qych5uu ludvb6z3bs cp8zw746q7 3sh42y64q3 c6k4g5qg8m s39g8k73mm wg4vff78zm 3qy4746246 f38h382jlk hs6bdukanm mlmmfzh3r3 v4nxqhlyqp wzmmz9fp6w su67r6k2v3 yclnxrl5pm t38b2kh725 7ug5zh24hu gta9lk7p23 vutu7akeur y5ghdn5j9k v9wttpbfk9 n38lu8286q 47vhws6wlr kbd757ywx3 9t245vhmpl a2p9lx4jpn 22mmun2rn5 44jx6755aq k674qkevps 4468km3ulz 2u9pt9hc89 8s468mfl3y klf5c3l5u5 ppxm28t8ap kbmxgpxpgc uw77j35x4d 578prtvx9j 4dzt52r2t5 tl55sbb4fm c3frkrj4fj e5fvkxwrpn 8c4e2ghe7u 3rd42ekr43 97r2b46745 3qcr597p9d'.split(' ')

// The phone app's Info.plist with what Google's ads need in it, or without any
// of it if there's no app ID.
export function withAds(info, app) {
  const plain = info
    .replace(/\t<key>GADApplicationIdentifier<\/key>\n\t<string>[^<]*<\/string>\n/, '')
    .replace(/\t<key>SKAdNetworkItems<\/key>\n\t<array>\n[\s\S]*?\n\t<\/array>\n/, '')
  if (!app) return plain
  const networks = NETWORKS.map((id) => `\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${id}.skadnetwork</string>\n\t\t</dict>\n`).join('')
  const added = `\t<key>GADApplicationIdentifier</key>\n\t<string>${app}</string>\n\t<key>SKAdNetworkItems</key>\n\t<array>\n${networks}\t</array>\n`
  return plain.replace('</dict>\n</plist>', () => `${added}</dict>\n</plist>`)
}
