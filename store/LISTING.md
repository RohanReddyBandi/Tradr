# Tradr's App Store page

Everything App Store Connect asks for, ready to paste. The steps are in part 4 of
[LAUNCH.md](../LAUNCH.md).

## Pictures

| Folder | Where it goes |
| --- | --- |
| `store/6.9-inch` | iPhone with Dynamic Island (large display) |
| `store/6.3-inch` | iPhone with Dynamic Island (medium display), the one Apple requires |

Drop all seven in, in order. The first three are what people see in search results. After
changing a screen in `store/screens`, `npm run art -- store` draws them again (or
`npm run art -- store-dark` for the same pictures on black).

From April 2027, Apple also [asks for pictures from an iPhone Duo](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/):
1398 × 2034 closed and 2007 × 2853 open. If you're sending the app in after that, ask Claude to
make them.

## Words

**Name** (30 characters at most)

```
Tradr: Swipe Stock Charts
```

If that's taken, try `Tradr: Chart Practice`. Under the icon it just says Tradr either way.

**Subtitle** (30 at most)

```
Paper trading practice game
```

**Promotional text** (170 at most, and you can change it any time)

```
Swipe right to buy, left to sell. Then watch the next 30 days play out and see if your read was right. Paper money only.
```

**Description**

```
Read the chart. Make the call. See if you were right.

Tradr is a practice game for reading stock charts. You get a chart with its name hidden. Swipe right to buy, left to sell or up to skip, then watch the next 30 days play out.

It's all paper money. Tradr isn't connected to a broker or a bank, so a bad call costs you nothing.

MAKE THE CALL
• Drag your stop loss and take profit to where you want them
• Draw trendlines, mark levels and name the candles before you enter
• See what the chart was saying, and how your exits compare with the best ones

LEARN 102 PATTERNS
• Chart and candlestick patterns, marked up the way traders do it
• How to spot each one, what usually goes wrong, and the look-alikes that catch people out
• Practice each one until you've mastered it

PRACTICE ON REAL HISTORY
• Real stock history from 2000 to 2018
• Call the trend, draw the lines, name the pattern, then find out what actually happened

CHALLENGE A FRIEND
• Send someone the chart you just played. They make their own call, then see who did better

KEEP TRACK
• Your balance, your win rate, and which patterns you read well

No sign-up needed. It works offline, and your progress stays on your phone.

Tradr is for learning and practice. It isn't financial advice, and doing well here doesn't mean you'd do well with real money.
```

(Once accounts are on, change "your progress stays on your phone" to "your progress stays on
your phone unless you make an account to back it up".)

**Keywords** (100 at most, no spaces after the commas)

```
candlestick,patterns,learn,technical,analysis,simulator,invest,beginner,quiz,support,resistance
```

**Addresses**

| | |
| --- | --- |
| Support URL | `https://tradr-ebon.vercel.app/support` |
| Marketing URL | `https://tradr-ebon.vercel.app` |
| Privacy Policy URL | `https://tradr-ebon.vercel.app/privacy` |
| Copyright | `2026 Rohan Reddy Bandi` |

**Category:** Education first, Games second (Simulation and Trivia). Not Finance: that's for
apps that handle money.

## App Review notes

Sign-in required: **No**. Then paste this into Notes:

```
Tradr is a practice game for learning to read stock charts. It uses paper money only: there is no brokerage, no deposits or withdrawals, no betting, no prizes and nothing to buy. It gives no investment advice and shows no live prices.

No account is needed. Everything works as soon as the app opens, with or without internet.

To try it:
1. Swipe tab: swipe a chart right to buy, left to sell or up to skip. Drag the stop loss and take profit lines, then tap Enter. The next 30 days play out and the breakdown explains the result.
2. Learn tab: open any pattern and tap Start practicing. "Real stocks, real history" uses past prices.
3. Challenge a friend: after a trade, tap the share button at the top right of the result. The link opens the same chart on someone else's phone. One to try: https://tradr-ebon.vercel.app/c/g1-m-flag-u-60-21-1z141z3~b21~3~Maya
4. Profile tab: stats, a daily reminder (the only thing that asks for notifications, and only if you turn it on), and links to help, privacy and terms.

Where the charts come from: some are made up by the app, and the rest are from Quandl's WIKI Prices, a public-domain data set that ends in 2018. That file is inside the app. Company names and tickers only say which stock a past chart belongs to.
```

## App Privacy

**Without accounts or ads** (how it is now): "No, we do not collect data from this app."

**With accounts on**, add these. Each one is *linked to you*, used for *App Functionality*,
and not used for tracking:

- Contact Info: Name, Email Address
- User Content: Gameplay Content
- Identifiers: User ID

**With ads on**, also add these, all used for *Third-Party Advertising*, *Developer's
Advertising or Marketing* and *Analytics*. They're what Google says its ads collect. None
are used for tracking, because Tradr only asks for ads that aren't personalized:

- Linked to you: Coarse Location, Device ID, Product Interaction, Advertising Data
- Not linked to you: Performance Data, Other Diagnostic Data, and Crash Data (Analytics only)

## Age rating

Answer **None** or **No** to everything, except:

| Question | Answer |
| --- | --- |
| Contests | Infrequent (friends can challenge each other) |
| User-Generated Content | No. **Yes once accounts are on** (people can have a public page) |
| Advertising | No. **Yes once ads are on** |

Simulated Gambling is None: there's no betting or wagering, only practice trades. It should
come out as 4+.

## Everything else

- **Price:** free.
- **Countries:** all except **China mainland** and **Vietnam**, which want a license for games.
- **Content rights:** yes, it has third-party content, and you have the rights. (That's the
  price history, which is public domain.)
- **Release:** *Manually release this version*, so you pick the day.
