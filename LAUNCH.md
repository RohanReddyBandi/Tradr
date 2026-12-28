# Launching Tradr

What's left needs you: things in your name, passwords, and a fee or two. Everything else
is built. Do part 1 first. After that, any order works, except that ads (part 5) come after
the App Store (part 4).

**Want a shorter address than `tradr-ebon.vercel.app`?** Buy it before you post anything: every
video ends with the address, and links people share keep the one they were made with. A domain
is about $10 to $15 a year. Add it to the project in Vercel (**Settings → Domains**), then tell
Claude, which can change it everywhere and make the videos again.

## 1. An email address for Tradr

1. Make a new Gmail, something like `playtradr@gmail.com`. TikTok, Instagram and the
   sign-in emails can all use it, so none of them are tied to your own address.
2. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/twosv) for it.
3. Make an [app password](https://myaccount.google.com/apppasswords) and name it Tradr. You
   get 16 letters, shown once. They're for part 3. Treat them like any password: they go
   into Supabase and nowhere else.
4. Put the address on the help page. Apple checks that page for a way to reach you, and right
   now it only sends people to GitHub. Tell Claude the address, or change the last paragraph
   of `support.html` yourself.

## 2. TikTok and Instagram

1. Sign up for both with that address, using the same name on each if you can get it.
2. Profile picture: `public/icon-512.png`. There's a bio for each in `social/START-HERE.txt`.
   Instagram gives you a link right away. TikTok only does
   [once you have 1,000 followers](https://www.tiktok.com/support/faq_detail?id=7581821550328896012)
   (or a registered business), so its bio has the address written out, and so does the end of
   every video.
3. Post what's in the `social` folder, in order. There are 30, a month at one a day. Every
   number is one post: a video, a cover picture, and a caption to paste. (That folder is only
   on your computer. `npm run videos` makes it again.)
4. On TikTok, mark each one as promoting your own app, which TikTok requires: on the post
   screen, **More options → Content disclosure and ads → Disclose commercial content → Your
   brand**. Keep the video's own sound. It was made for Tradr, so when TikTok asks you to
   confirm you have the rights to the music, you do.
5. Every pattern has its own page, like `https://tradr-ebon.vercel.app/learn/bull-flag`, and
   sending one shows a picture of that pattern. When you put a pattern video in an Instagram
   Story, add the **Link** sticker with its page. They're good answers to comments, too.
6. To make more: `npm run studio`, or `npm run videos -- guess:AAPL:2013-01-23`.

## 3. Accounts

These use [Supabase](https://supabase.com), which is free at this size.

1. **Make a project.** Pick the region closest to your players, and save the database
   password it gives you in your password manager. Tradr never needs it.
2. **Set up the database.** Open the
   [SQL Editor](https://supabase.com/dashboard/project/_/sql/new), paste in everything from
   `supabase/setup.sql`, and press **Run**. It should say it worked, with no rows.
3. **Set who sends the codes.** On the
   [SMTP page](https://supabase.com/dashboard/project/_/auth/smtp), turn on custom SMTP:

   | | |
   | --- | --- |
   | Sender email, and username | the Gmail from part 1 |
   | Sender name | Tradr |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Password | the 16 letters from part 1 |

   Without this, Supabase only emails people on your own team.
4. **Paste in the email.** On the
   [templates page](https://supabase.com/dashboard/project/_/auth/templates), do the same for
   both **Confirm sign up** (new people) and **Magic link or OTP** (everyone else). The
   subject is `{{ .Token }} is your Tradr code`, and the body is `supabase/email.html`.
5. **Turn off the extra log.** Under **Authentication → Audit Logs**, switch off **Write audit
   logs to the database**. It would slowly fill up the free space.
6. **Connect it.** Run `npm run accounts` and give it the project's address and publishable
   key (both are under **Connect**, at the top of the dashboard). It checks steps 1 and 2,
   and that the tables are closed to strangers, before it saves anything.
7. **Commit and push.** Then sign in on the site yourself, delete the account, and sign in
   again. That's the one thing that couldn't be tried without a real project.

Good to know:

- A free project goes to sleep after a quiet week. The game still works, and one click in
  the dashboard wakes accounts up again.
- Supabase starts you at 30 emails an hour. You can raise it on the
  [rate limits page](https://supabase.com/dashboard/project/_/auth/rate-limits). Gmail stops
  at about 500 a day. If you get near that, buy a domain and send from there instead.
- Look at the **reports** table now and then (see "Accounts" in `README.md`).
- The phone app gets accounts with its next update, and two of its App Store answers change
  with it: App Privacy and the age rating. `store/LISTING.md` has both.

## 4. The App Store

The first version is easiest to get through with accounts and ads both off, the way it is
now: there's less for Apple to look at, and you don't collect anything. Both can come in an
update.

1. **Try it on your own phone.** Run `npm run app`, open `ios/App/App.xcodeproj`, plug in your
   phone, pick it at the top of Xcode and press Run. Check the things a simulator can't: the
   small buzz on a swipe, the daily reminder, and saving a video to Photos.
2. **Make its page.** In [App Store Connect](https://appstoreconnect.apple.com/apps), press
   **+ → New App**: iOS, the name from `store/LISTING.md`, English (U.S.), bundle ID
   `com.rohanreddybandi.tradr` (it's in the list once step 1 has run), SKU `tradr`, Full
   Access.
3. **Upload it.** In Xcode, pick **Any iOS Device (arm64)**, then **Product → Archive →
   Distribute App → App Store Connect → Upload**.
4. **Play that copy** through TestFlight for a day. It's the exact one Apple will look at.
5. **Fill in the page.** `store/LISTING.md` has every answer, ready to paste, and the pictures
   are in the folders next to it.
6. **Send it.** Press **Add for Review**, then **Submit for Review**.

For an update later: raise the version in Xcode (the App target's **General** tab), run
`npm run app`, and do steps 3 and 6 again.

## 5. Ads

[AdMob](https://admob.google.com) only shows a full supply of ads in an app that's already in
the App Store, so these go in an update.

1. **Make an account** with the Gmail from part 1, and fill in how to pay you. You have to be
   18. If you're not, a parent or guardian can use their own Google account, and the money
   goes to them.
2. **Add Tradr.** Apps → **Add app** → iOS → "Yes, it's listed on a supported app store", then
   search for it. Google looks it over, which usually takes 2 or 3 days.
3. **Make the ad.** Apps → Tradr → Ad units → **Add ad unit** → **Interstitial**. Call it
   "Between cards".
4. **Ask people in Europe.** Privacy & messaging → European regulations → **Create**. Choose
   Tradr, turn on **Do not consent**, target the countries under GDPR, give it the privacy
   page's address, and publish. Without this, people there simply see no ads. Skip the other
   message, the one about tracking: Tradr doesn't track anyone.
5. **Block two kinds.** Under Blocking controls, turn off **Get rich quick** and **Social
   casino games**. They're the wrong company for an app that teaches.
6. **Connect it.** Run `npm run ads` and paste the app ID and the ad unit ID. Then commit and
   push, which puts `app-ads.txt` on the site. That's how Google knows the ads are yours.
7. **Send the update.** Change the answers in `store/LISTING.md` marked for ads (App Privacy
   and the age rating), then follow "For an update later" above.

Good to know:

- An ad only ever comes up between cards, never to someone who has played fewer than 10, and
  at most once every 5 cards and 3 minutes.
- Never tap a real ad in your own app. Google closes accounts for that. Running it from Xcode
  shows practice ads, but TestFlight and the App Store show real ones.
- To see one first: `npm run ads -- try`, then `npm run app` and Run. `npm run ads -- off`
  takes it back out.
- **Your address could become public in Europe.** Money from ads is one of the signs that you
  count as a "trader" there, and Apple shows a trader's address, phone number and email on the
  app's page. Decide first: use a P.O. box, or leave the EU countries out.
  [Apple explains it here.](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements)
- The website is on Vercel's free plan, which is for projects that don't make money. Once the
  app does, check whether the site needs a paid plan or another home.

## 6. Google Search

People search for these patterns by name, and every one of Tradr's has a page ready for it.
This is free, and tells Google they're there:

1. Open [Search Console](https://search.google.com/search-console) with the Gmail from part 1,
   and add `https://tradr-ebon.vercel.app` as a **URL prefix** property.
2. Pick **HTML file upload** and download the file. Put it in the `public` folder as it is,
   commit and push, and give the site a minute to update. Then press **Verify**. Leave the file
   there for good: without it, Google forgets the site is yours.
3. Open **Sitemaps**, paste `https://tradr-ebon.vercel.app/sitemap.xml` and press **Submit**.

It takes days or weeks for pages to show up. Search Console then tells you what people typed to
find them, which is also a list of ideas for videos.
