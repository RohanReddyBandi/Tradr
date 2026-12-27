# Launching Tradr

What's left needs you: things in your name, passwords, and a fee or two. Everything else
is built. Do part 1 first. After that, any order works.

## 1. An email address for Tradr

1. Make a new Gmail, something like `playtradr@gmail.com`. TikTok, Instagram and the
   sign-in emails can all use it, so none of them are tied to your own address.
2. Turn on [2-Step Verification](https://myaccount.google.com/signinoptions/twosv) for it.
3. Make an [app password](https://myaccount.google.com/apppasswords) and name it Tradr. You
   get 16 letters, shown once. They're for part 3. Treat them like any password: they go
   into Supabase and nowhere else.

## 2. TikTok and Instagram

1. Sign up for both with that address, using the same name on each if you can get it.
2. Profile picture: `public/icon-512.png`. Link: `https://tradr-ebon.vercel.app`.
   A bio to start from: *Read the chart. Make the call. Free practice with paper money.*
3. Post what's in the `social` folder, in order. Every number is one post: a video, a cover
   picture, and a caption to paste. (That folder is only on your computer. `npm run videos`
   makes it again.)
4. On TikTok, mark each one as promoting your own app, which TikTok requires: on the post
   screen, **More options → Content disclosure and ads → Disclose commercial content → Your
   brand**. Keep the video's own sound. It was made for Tradr, so when TikTok asks you to
   confirm you have the rights to the music, you do.
5. To make more: `npm run studio`, or `npm run videos -- guess:AAPL:2013-01-23`.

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
