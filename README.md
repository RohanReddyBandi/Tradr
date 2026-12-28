# Tradr

A Tinder-style trading practice game. Swipe right to buy, left to sell, up to skip,
then watch the next 30 days play out and get a breakdown of whether your call made
sense. Fake money only.

A **Learn** tab teaches every pattern, charts labeled the way traders mark them up, and
tests you on realistic charts where you call the trend, name the pattern, draw its lines,
read the signal candle, and make the call. It also teaches where a stop loss and take
profit go, with a drill to practice placing them (see "Learn" below).

Any finished trade can be sent to a friend as a challenge on the same chart, or shared as
a video or picture (see "Sharing"). Signing in is optional: it keeps your progress the same
on every device and gives you a page of your own (see "Accounts").

`LAUNCH.md` lists what's left to do to put it in front of people.

## Run it

```bash
git clone https://github.com/RohanReddyBandi/Tradr.git
cd Tradr
npm install
npm run fetch-charts   # optional: re-downloads the real charts (see "Real charts")
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173). Run the tests with
`npm test`. Without `npm run fetch-charts`, every card is a generated chart.

## Deploying

Tradr is a static site, deployed on [Vercel](https://vercel.com):

1. Sign in to Vercel with GitHub, choose **Add New → Project**, and import this repo.
   Vercel detects Vite; the defaults (`npm run build`, output `dist`) are right.
2. Every push to `main` redeploys automatically.
3. For visitor stats, open the project's **Analytics** tab and enable Web Analytics.
   The app already includes Vercel's analytics component; it sends nothing until
   that's switched on, and nothing at all when running locally.

Once `src/data/historicalCharts.json` is in the repo (see "Real charts"), the deployed
site has real charts on the swipe cards and in Learn's **Real-world charts** too.

## iPhone app

The same code as the site, wrapped with [Capacitor](https://capacitorjs.com). Everything is
inside the app, so the charts and lessons work offline. It needs iOS 17 or later, and a Mac
with Xcode to build it:

```bash
npm run app                    # puts the latest code into the Xcode project
open ios/App/App.xcodeproj     # then pick a phone and press Run
```

What's different from the site:

- a small tap you can feel when a card is far enough to count, and when a result comes in
- links, videos and pictures go to the iPhone's own share menu
- challenge, profile and pattern links open in the app when it's installed
  (`public/.well-known/apple-app-site-association` is what tells the iPhone they can)
- an optional daily reminder, off until it's switched on in Profile, and skipped on days
  you've already played
- a second copy of your saves, because iOS can clear a web view's storage

App-only code is in `src/native/`. It's behind `__IN_APP__`, which only `npm run app` sets,
so the site never downloads it, and the app never counts visits.

## Security

- The site sends security headers (set in `vercel.json`): a content security policy
  that only allows the site's own scripts, styles, fonts and connections (no inline
  scripts or styles at all), no framing by other sites, no content sniffing, a strict
  referrer policy, its files only usable by the site itself, and no camera,
  microphone, location or payment access. `npm run preview` sends the same ones (minus
  the HTTPS-only parts), so a build can be checked locally.
- Everything you do is saved on your own device. Saved data is checked field by field when
  it's read back, so a damaged record is dropped instead of breaking a page, and if anything
  does crash, a fallback screen offers a reload (or clearing the saved data).
- With accounts on, the database decides who can reach what: you can read and write your own
  progress and your own page, and nobody else's. There's no way to list people, and email
  addresses never leave the sign-in system. `supabase/setup.test.ts` checks every one of
  those rules against a real Postgres database.
- The site only holds the project's public key. `npm run accounts` refuses a secret one, and
  a test fails if one ever gets in.
- Shared links can be edited by anyone, so every part of one is checked against what the
  app itself could have written, and names go through a filter before they're shown.
  Visits are counted without the part of the address that holds somebody's name.
- API keys live only in `.env.local`, which Git ignores (as are all `.env` files).

## Controls

- The first visit opens a three-step walkthrough (making the call, planning your exits,
  the replay and Breakdown); **How it works** under the deck brings it back
- Drag the card right to **buy**, left to **sell**, up to **skip**
- Or use the Sell / Skip / Buy buttons
- After a buy or sell, set your position size (10% of your balance by default), stop
  loss, and take profit: drag the lines on the chart or type prices, then confirm. The
  stop and target start parked far out at the chart's edges (at least 6 normal days'
  range from the entry), so where they go is always your call
- Size a trade by **Amount** (a share of your balance, or type dollars) or by **Risk**:
  pick 0.5%, 1% or 2% of your balance to lose if the stop is hit, and the position
  size follows the stop as you drag it (capped at your balance). Your choice is
  remembered in this browser
- Before confirming you can also mark up the chart, like on a trading platform: draw
  trendlines and support/resistance levels (their ends snap to nearby highs and lows),
  tap candles to name their candlestick pattern, and name the chart pattern. It's
  optional; the Breakdown grades whatever you drew (see "Your markup" below)
- After the replay, the Breakdown (labeled Result on screen, because a breakdown is also
  a pattern) shows the money you made or lost, and an accuracy
  score: how close your stop and target were to the best ones in hindsight
- On desktop: arrow keys (→ buy, ← sell, ↑ skip), Escape to back out of a trade,
  Enter for the next card

## Your markup

Anything you draw on the trade setup chart gets graded in the Breakdown, in its own
"Your markup" card, and stays on the replay chart in blue so you can watch it play out:

- **Lines and levels** are judged the way traders judge them: how many times price
  touched the line and turned (three touches is a line worth trusting, two is a start),
  and how often price closed through it. Trendlines carry on to the right. A line that
  sits on one of the chart's own lines (a neckline, a channel edge) counts as right, and
  the card says whether it held during the replay.
- **Named candles** are right if the candlestick detector sees that pattern on that
  candle (any candle inside a multi-candle pattern counts). If you named candles but not
  the signal at the decision point, the card points it out.
- **The chart pattern** is right if it's the one the chart was built with (or the
  scanner finds it, pointing the same way), and "close" if it's the same kind of pattern.

## Sharing

The share button on a finished trade opens a preview of it, your name and picture, and:

- **Challenge a friend** sends a link to the same chart. They make their own call before
  seeing yours, then both results are compared: who did better for the risk they took
  (R), with a skip counting as 0. A chart you've already played doesn't count twice.
- **Video** makes a short vertical MP4 of the trade (under 15 seconds), in the browser, with
  sound.
- **Picture** saves its last frame.

**Profile** has your name, picture, balance and stats, and shares the same three ways.

These need no server: the link itself holds the chart and the result
(`/c/g1-m-flag-u-60-21-1z141z3~b21~3~Rohan`), or a snapshot of the profile (`/p/…`).
Charts are generated from that code, so `GENERATOR_VERSION` in `lib/generator.ts` has to
go up whenever a change would redraw them; `lib/challenge.test.ts` fails if it's
forgotten, and older links then say the chart has changed instead of showing a wrong one.

## Accounts

Signing in is one emailed code, with no password. It's never needed to play. An account:

- keeps a copy of your progress and puts it on every device you sign in on. Playing on two at
  once, or offline, is fine: the two are added together, and every card counts once
- gives you a page at `/u/yourname` that updates as you play, and that you can turn off
- can be deleted from the same place, with everything in it

Accounts run on a free [Supabase](https://supabase.com) project. Until there is one,
`src/accounts/project.json` is empty and none of this is in the site or the app.

```bash
npm run accounts               # connect a project, after checking it's set up safely
npm run accounts -- off        # turn accounts off again
npm run accounts-local         # try accounts out on this computer, with no project at all...
npx vite --mode accounts       # ...in another tab. Sign-in codes are printed in the first one.
```

`LAUNCH.md` has the steps for making the project.

**Reports.** Anyone can report a page. Reports show up in Supabase under **Table Editor →
reports**, with what the page was called at the time. To take a page down, find it in
**profiles** and set `hidden` to true. Nobody can use that username again, even if the
account is deleted; setting it back to false undoes that. If it was reported under a
different username, add that one to **blocked_usernames** too, in lower case. To close an
account, delete the person under **Authentication → Users**.

## Ads

Only the iPhone app can have ads, and there are none until they're switched on. Then it's one
full-screen ad from Google AdMob now and then, between two cards. `src/ads/timing.ts` decides
when:

- never in somebody's first 10 cards
- at least 5 cards and 3 minutes after the last one, or after opening the app
- never in the middle of a card, and never in Learn

The ads aren't based on what anybody does, and the app never asks to track. In Europe, Google's
form asks for permission first, and there are no ads until it's been answered.

```bash
npm run ads                    # switch them on, with the IDs from your AdMob account
npm run ads -- try             # Google's practice ads instead, to see how it looks
npm run ads -- off             # switch them off again
```

Run `npm run app` after any of these. While they're off, `src/ads/project.json` is empty and
none of Google's code is in the app. Builds you run from Xcode always show practice ads. To see
what people in Europe are asked, add `ADS_AS_IF_IN_EUROPE` to the scheme's environment
variables.

## Videos for TikTok and Reels

The same code that draws players' trade videos makes the official ones: guess-the-move
quizzes on real stocks, how to spot a pattern, and which-one-is-it.

```bash
npm run videos                             # the whole line-up (30 posts), into social/
npm run videos -- 3 7 12                   # just those numbers
npm run videos -- guess:AAPL:2013-01-23    # just one
npm run studio                             # pick any chart or pattern, preview it, save it
npm run art                                # app icons and link preview pictures
npm run art -- patterns                    # the picture each pattern's link shows
npm run art -- store                       # the App Store's pictures
```

Each video is a function that draws one moment of a 1080 × 1920 canvas (`src/reel/`), so
the preview, the picture and the MP4 always match. The scripts use the Chrome that's
already on your computer. Finished videos stay out of the repo.

## Difficulty

Every card shows its difficulty before you decide:

- **Easy**: clean candles, textbook setups, big obvious signal candles
- **Medium**: the standard mix
- **Hard**: noisier candles, pattern lines that only roughly fit, quiet signal candles,
  the trickier setups (false breakouts, wedges, head and shoulders), and sometimes a
  decoy: a strong candle in the middle of a choppy range, where the right call is to skip

The Breakdown of a hard card explains what made it hard.

## Real charts

About a third of the cards are real price history. Before the trade they look exactly
like generated cards; afterwards the Breakdown reveals the stock and the dates.

- **Source:** Quandl's [WIKI Prices](https://data.nasdaq.com/databases/WIKIP) on Nasdaq
  Data Link: end-of-day prices for about 3,000 US companies, which Nasdaq describes as
  "curated by the Quandl community and released into the public domain". So the data
  file is in the repo and ships with the site. The dataset stopped updating in March
  2018, so every real chart is from 2001 to early 2018 (plus two famous moves from
  2000): before April 2001 US stocks traded in fractions of a dollar, so older charts
  repeat the same few prices and look blocky.
- **Getting the data:** `npm run fetch-charts` downloads the daily prices and volume
  (split- and dividend-adjusted) for 45 well-known companies and saves up to 6 random 90-day
  windows each to `src/data/historicalCharts.json` (windows under $5, with missing
  days, or with broken jumps are skipped), plus windows around well-known one-day moves
  (listed by date in the script, each checked against the data; the replay starts with
  the move). It needs a free Nasdaq Data Link API key in `.env.local`
  (`NASDAQ_DATA_LINK_API_KEY=...`), which Git ignores. The app bundles the file, so it
  never calls any data service itself.
- **Without the file**, the app simply deals generated charts only.
- **Grading:** a real chart has no built-in answer, so the pattern scanner reads it and
  its read is the answer key: bullish patterns add to a score, bearish ones subtract,
  and a weak or mixed score counts as "no clear setup".
- **One pattern at a time:** about half of them hold two or three patterns at once. The
  result draws the one the read is about, and tapping another's name shows that instead.
- **Picked, like textbook examples:** trading with the scanner's read only pays off about
  40% of the time on these charts (real markets are harsh). To keep the game's odds the
  same as on generated cards, each real card is first given a kind (no edge 20% of the
  time; otherwise a read that paid off 80% of the time and one that didn't 20%), then an
  unused chart of that kind is dealt. The prices are untouched.

## Learn

Every pattern and lesson has its own address, like `/learn/bull-flag`. `npm run build` writes a
page for each one with its own title, words and picture, because a link in a message or a
search result is read before any of the app runs. The pictures come from
`npm run art -- patterns`; run it again after changing how a pattern is drawn.

Learn is all about the patterns, in one place:

- **The patterns**: every chart and candlestick pattern, searchable and filterable, drawn
  in a textbook style: support in blue, resistance and necklines in amber, numbered swing
  points, a measured-move target, a breakout arrow, and illustrative volume underneath
  (made up for Learn charts only; the swipe cards have no volume). The target follows
  each pattern's own textbook rule (`measureOf` in `lib/annotate.ts`): the height from the
  neckline, the widest gap between the two sides, the flagpole's length, or how far price
  strayed from a broken trendline. Patterns with no standard target, like islands and
  plain levels, get none, and one is never drawn behind the price. The drawings are
  textured like real charts: uneven candles, the odd one against the move, wandering
  flat stretches and varied wicks, with the pattern's turning points kept exact so the
  detector still finds it. Tap one to study it:
  - the labeled example, with **Play it out** to watch a typical move to the target
  - **How to spot it**: a short checklist, in the order you'd check it, written to match
    what the detector tests (`lib/spotting.ts`)
  - what it means, the trap that catches people, and how traders usually act on it
  - **It is**: three fresh drawings of it, each a little different, each checked by the detector
  - **It isn't**: the look-alikes people confuse it with (its upside-down twin, and the
    patterns it's often mistaken for), plus near misses: the same candles after the wrong
    move, the pattern before it's finished, a body too thick, swings too small, each with
    the reason and each checked
  - **Build one yourself** (candlesticks) or **Draw one yourself** (chart patterns)
  - **Find it in the wild**: practice on three full, realistic charts (the same kind the
    swipe cards use) with the pattern in them, alternating with real stocks' charts where
    the scanner found it and the rest of the chart agrees with it, when the real data is
    there. Averaging 80% masters it.
- **Practice scenarios**: the same thing with any pattern and no hints.
- **Real-world charts**: the same questions on real stocks' history (when the real data
  is there): charts the scanner reads clearly one way, with a pattern to name, and their
  real volume. The stock and dates show above the chart; **Hide ticker** hides them while
  you read it (remembered in this browser), and they're always revealed once it plays out.
  A run doesn't repeat a chart until it has used them all, and the famous moves come up
  a little more often.
- **Stop loss & take profit**: a lesson on placing exits (`lib/exits.ts`):
  - a labeled example: the stop just past the swing low, the target just short of
    resistance, drawn as risk and reward boxes, with **Play it out**
  - where each one goes and why, risk : reward, and the trap of moving your stop
  - **Why the ratio matters**: pick a ratio and a win rate and watch 100 trades play
    out, next to the win rate you'd need to break even
  - **Size the trade from the stop**: risk 0.5 to 2% of your balance and see how many
    shares that stop allows
  - **Where it goes wrong**: a stop too tight, a target too greedy, and a stop too wide,
    each on a chart where the mistake visibly cost money (fixed seeds, checked by tests)
  - **Place the exits**: a drill of five setups where you know the direction. The stop and
    target start far out; drag them into place, get graded on what you could know at the
    time (the same rules as the Breakdown's stop and target review), then watch the month
    play out next to the textbook levels

Each scenario is read the way a trader reads a chart, one question at a time
(`lib/scenarios.ts`):

1. **The trend**: up, down, or sideways (only asked when the chart has a clear answer)
2. **Its key lines**: draw them (flat levels or sloped lines, snapping to highs and lows);
   each real line counts as found if one of yours sits within 0.7 of a normal day's range
   of it. Then the real ones appear.
3. **The pattern**: four choices, with anything else the scanner sees on the chart left
   out. The pattern is drawn on the chart here (its lines, levels, and numbered swing
   points), and its name is written on it once you answer. Lines come first so that
   finding the structure is a real question, and naming it is the next one. The scanner
   often finds two or three patterns on a real chart: only the one you're asked about is
   drawn, and a line of yours that belongs to another one isn't marked wrong.
4. **The signal candle**: name the candles in the box, with a close-up that keeps the
   candles' real proportions (as many recent candles as that allows, not a few stretched flat)
5. **Your call**: buy, sell, or skip. Then the next 30 days play out, and the chart is
   labeled in full. Your own lines are only shown on the lines question, next to the
   real ones, so the finished chart is just the answer. If price had already broken out of
   the pattern the other way (a falling channel, left through the top), it says that's why.

Until you make your call, the chart's price range fits only the candles you can see, so
the empty space can't hint at which way price went; it widens for the replay.

Labels on Learn charts find a free spot along their line, so they never sit on a numbered
marker or another label.

## Saving

Your balance, history, name and picture are saved in this browser (localStorage), so they
survive a reload. **Start over** at the bottom of Profile goes back to $10,000. Learn
progress (mastery, scenarios, the exits drill, and what you've built and drawn) is saved
separately and isn't cleared by it. Signed in, your account keeps a copy of all of it
(see "Accounts").

## Build status

1. ✅ Swipe card UI
2. ✅ Synthetic chart generator: 33 setups in a bullish and a bearish version, plus 3 no-edge charts (chop, a volatility squeeze, a broadening formation): 69 kinds of card, each drawn in varied lengths, backstories, and candle styles, with real candlestick patterns planted along the way
3. ✅ Trade setup panel (position size, draggable stop loss and take profit, live risk/reward) and a replay that closes at the stop or target
4. ✅ Breakdown: replay, markup drawn on the chart, decision graded separately from the outcome, and the best stop and target in hindsight with an accuracy score for yours
5. ✅ Pattern detection: 44 candlestick patterns and 58 chart patterns (including gaps, islands, diamonds, rounding and V bottoms, broadening formations, rectangles, trendlines and trendline breaks, climaxes, Fibonacci pullbacks, and changes of character), found from the raw candles alone
6. ✅ Stats (equity curve, win rate, average R, decision accuracy, skip stats, accuracy by difficulty and by pattern), a Learn tab with every pattern, and saving to localStorage
7. ✅ Real historical data: public-domain daily prices (2000 to 2018) for 45 well-known companies: 235 windows, 16 of them famous one-day moves, mixed in with generated charts and used for Learn's real-world charts
8. ✅ Build a candlestick and draw a chart pattern yourself, on each pattern's page
9. ✅ Chart markup on the trade setup screen (trendlines, levels, named candles and patterns), graded in the Breakdown
10. ✅ Learn tab: a study page for every pattern in a labeled textbook chart style, and real-world scenario practice to master each one
11. ✅ Stop loss and take profit lesson and drill; the trade setup starts both levels far out so you place them yourself
12. ✅ Sharing: challenge links, trade videos and pictures, a profile to share, and a video maker for social posts
13. ✅ iPhone app
14. ✅ Accounts (built; they switch on once a Supabase project is connected), and the privacy, terms and help pages
15. ✅ Ads in the iPhone app (built; they switch on once there's an AdMob account)

## How a card works

1. `lib/generator.ts` picks a setup from `lib/setups.ts` or `lib/moreSetups.ts` (say, a
   bull flag), draws a price path through that setup's waypoints, and finishes it with
   real candlestick pattern candles from `lib/signalCandles.ts`. It also builds 30 hidden
   future candles that follow the setup 80% of the time, because good setups still fail
   now and then. Setups are dealt from a shuffled bag: none comes back (in the same
   direction) until every other one has had its turn.
2. Each card also gets its own look (`lib/variety.ts`), so the same setup never looks
   the same twice:
   - a length from 45 to 90 candles (easy cards stay short, so the pattern fills the chart)
   - a backstory for the stretch before the pattern: a plain drift, a swing, a staircase,
     a quiet base before or after the move, an overshoot, a zigzag, a spike, a steady
     grind, or chop. It never crosses the pattern's first key price, so it can't undercut
     a support or top a breakout line.
   - a candle style: standard, smooth, wicky, jumpy, or volatility that builds or fades
   - usually one to three real candlestick patterns at earlier turning points (a hammer
     on a double bottom's first low, a shooting star at a channel's top), each checked
     by the detector
   - signal candles drawn with random proportions, so two hammers aren't identical
   Lengths, backstories, and styles are dealt from shuffled bags as well. A few setups
   only read correctly in some looks (a climax must be the fastest move on the chart),
   so each setup has limits, found by checking the scanner still recognizes it. That's
   about 190,000 combinations of setup, direction, length, backstory, style, and signal
   before any of the randomness inside each one.
3. Bearish charts are the bullish ones flipped upside down, so every pattern is only
   written once. The same trick halves `lib/candlePatterns.ts`.
4. After you set up the trade, `lib/trade.ts` replays it candle by candle and closes it
   at your stop or target (or at the last candle). `lib/analyze.ts` finds the candlestick
   patterns on the last candles, grades your decision against the setup (never against
   the result), and `lib/riskReview.ts` judges where you put your stop and target.
   `lib/bestLevels.ts` then works out, with hindsight, where they should have gone: the
   best target sits just inside the best price reached before the idea broke, and the best
   stop just past the deepest dip on the way there. When price never went your way, there's
   no best target, only a planned loss at the logical stop. When your own trade outlasted
   that break and won more, the whole ride counts, so the best levels never do worse than yours.
5. `pages/BreakdownView.tsx` replays the future candles, then `components/Markup.tsx`
   draws the patterns on the chart.
6. The pattern scanner (`lib/chartPatterns.ts`) reads the same candles with no answer
   key: it finds swing points (`lib/pivots.ts`), then looks for each chart pattern in
   them. A pattern's lines end where price breaks out of it, a breakout more than two weeks
   old is ignored, and so is a triangle whose lines have already met. The Breakdown shows
   what it found and whether it matched the pattern the generator built, and the tests
   grade it against thousands of generated charts.

## Where things live

| File | What it does |
| --- | --- |
| `src/App.tsx` | App shell: top bar (desktop), bottom tabs (phone), current page |
| `src/game/useGame.ts` | Balance, deck, history, and what happens when you swipe |
| `src/pages/SwipePage.tsx` | The card deck, buttons, arrow keys, and desktop session panel |
| `src/pages/TradeSetupView.tsx` | Position size, stop loss, take profit, risk/reward |
| `src/pages/MarkupTools.tsx`, `src/components/DrawingLayer.tsx` | The setup chart's drawing tools and your drawings |
| `src/lib/userMarkup.ts` | Grades your lines, levels, named candles, and named pattern |
| `src/pages/MarkupReviewCard.tsx` | The Breakdown's "Your markup" card |
| `src/pages/BreakdownView.tsx` | Replay, result, grades, and explanation after each card |
| `src/components/SwipeCard.tsx` | One draggable card and the swipe physics |
| `src/components/CandleChart.tsx` | The black candlestick chart (TradingView Lightweight Charts) |
| `src/components/Markup.tsx` | Lines, boxes, and labels drawn on top of the chart |
| `src/lib/labels.ts` | Finds room for the words on a chart, so they never cover each other |
| `src/components/TradeLines.tsx` | The draggable stop loss and take profit lines |
| `src/lib/candlePatterns.ts` | Detectors for 44 candlestick patterns |
| `src/lib/pivots.ts` | Finds swing highs and lows (a "zigzag") |
| `src/lib/chartPatterns.ts` | Detectors for 58 chart patterns, with meanings and common traps |
| `src/lib/setups.ts`, `src/lib/moreSetups.ts` | The chart setups the generator can build |
| `src/lib/setupKit.ts` | The pieces setups are written with: waypoints, blueprints, drawing helpers |
| `src/lib/generator.ts` | Builds random charts with a setup baked in |
| `src/lib/variety.ts` | Each card's look: length, backstory, candle style, and planted candlestick patterns |
| `src/lib/trade.ts` | Trade math and the replay that checks the stop and target |
| `src/lib/riskReview.ts` | Grades your stop and target placement |
| `src/lib/bestLevels.ts` | The best stop and target in hindsight, and how accurate yours were |
| `src/lib/analyze.ts` | Grades a decision and writes the Breakdown text |
| `src/lib/stats.ts` | Works out the Profile page numbers from your history |
| `src/lib/realCards.ts` | Turns saved real price windows into cards |
| `scripts/fetch-real-charts.mjs` | Downloads the real price history (`npm run fetch-charts`) |
| `src/lib/library.ts`, `src/lib/examples.ts` | The Learn tab's pattern list and example charts |
| `src/pages/ProfilePage.tsx`, `src/components/EquityChart.tsx` | Your profile: name, stats and the equity curve |
| `src/brand.ts` | The app's name and address |
| `src/later.ts` | Fetches everything but the first card once that's up, so a slow phone doesn't wait for the whole app |
| `src/lib/words.ts` | Puts pattern names in sentences ("an inside bar", "three white soldiers") |
| `src/lib/place.ts`, `src/game/usePlace.ts` | Every screen's address, and moving between them (Back works) |
| `scripts/lib/learn-pages.ts` | Builds a page for each pattern, for links and search engines |
| `src/lib/challenge.ts`, `src/lib/profileLink.ts` | What's inside a challenge link and a profile link |
| `src/components/InviteSheet.tsx`, `src/pages/VersusCard.tsx`, `src/pages/ProfileView.tsx` | What a friend sees when they open one, and who did better |
| `src/components/ShareSheet.tsx`, `src/lib/share.ts` | The share sheet, and handing things to the phone's share menu |
| `src/reel/` | Everything that draws the videos and pictures, their sound, and MP4 export |
| `src/studio/`, `scripts/make-videos.mjs`, `scripts/make-art.mjs` | The video maker for official posts, the icons, and the App Store's pictures |
| `store/` | What the App Store asks for: the words, the answers, and the pictures |
| `src/accounts/` | Signing in, keeping devices in step, usernames, and `/u/` pages. `server.ts` is the only file that talks to Supabase |
| `src/accounts/saveFile.ts` | What an account keeps, and how two copies of it are put together |
| `supabase/` | The database's tables and rules, their tests, and the sign-in email |
| `scripts/accounts.mjs`, `scripts/accounts-local.mjs` | Connects a Supabase project, and stands in for one |
| `privacy.html`, `terms.html`, `support.html` | The pages that are only text. They describe accounts and ads only while those are on |
| `src/ads/`, `src/native/ads.ts`, `ios/ads/` | When an ad can come up, and the small plugin that shows Google's |
| `scripts/ads.mjs` | Switches ads on and off |
| `src/native/`, `src/device.ts`, `src/lib/reminders.ts` | What only the iPhone app does: share menu, haptics, reminders, links, saves |
| `capacitor.config.ts`, `ios/` | The iPhone app's settings and its Xcode project |
| `src/pages/LearnPage.tsx`, `src/pages/learn/` | Learn tab: the pattern library, pattern pages, and scenarios |
| `src/pages/learn/BuildEditor.tsx`, `src/pages/learn/DrawPad.tsx` | Build a candlestick, or draw a chart pattern, yourself |
| `src/lib/spotting.ts`, `src/lib/patternStudy.ts` | Each pattern's spotting checklist, and its examples and look-alikes |
| `src/lib/scenarios.ts`, `src/pages/learn/ScenarioPractice.tsx` | Real-world practice: realistic and real charts, the questions, and grading |
| `src/lib/annotate.ts`, `src/components/AnnotatedChart.tsx`, `src/components/NoteLayer.tsx` | The Learn chart style: labeled support, resistance, swing points, targets, volume |
| `src/pages/learn/PatternDetail.tsx` | A pattern's study page |
| `src/game/useLearn.ts` | Pattern mastery, scenario and exits-drill scores, saved in the browser |
| `src/lib/exits.ts`, `src/pages/learn/Exit*.tsx` | The stop loss and take profit lesson, its charts, and the drill |
| `src/components/MiniChart.tsx` | A small static candlestick chart |
| `src/lib/practice.ts` | Building and drawing: the starting candles, and turning a drawing into candles |
| `src/game/usePractice.ts` | The patterns you've built and drawn, saved in the browser |
| `src/components/ChartLayers.tsx`, `src/components/chartScale.ts` | Plain SVG candles and markup for the Learn charts |

## Stack

Vite, React, TypeScript, Tailwind CSS, [Lightweight Charts™](https://www.tradingview.com/lightweight-charts/)
by TradingView, [Motion](https://motion.dev) (formerly Framer Motion) for the swipe
animations, Supabase for accounts, Capacitor for the iPhone app, and Vitest for tests.
