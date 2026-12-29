# Player profiles

Optional profiles that save results from every game (except Spicy Bingo).

- `setup.sql`: run once in the Supabase SQL editor. Makes the tables (locked: no direct access)
  and the `gn_*` functions everything goes through. Safe to run again after changes. Its last line
  prints the results key for the games.
- `profiles.js`: the game servers' side. Copied as-is into every game repo. Needs `RESULTS_KEY`
  (Render env group `game-night-profiles`); `SUPABASE_URL` / `SUPABASE_KEY` can override the
  values written in the file.
- `gnp-block.js`: pasted at the end of every game's `common.js`. Reads the profile the hub hands
  over in `#gnp=...` and draws the "Guest | <you>" switch in each `.gnp-slot`.
- The hub's side is `public/profiles.js` + `public/profiles-config.js`.

A new game: copy `profiles.js`, paste the block, add a `.gnp-slot` and `data-gnp-name` to its join
form, send `gnp: GNP.token()` with join/host, keep `p.gnp` in backups, and call
`Profiles.report(...)` once when a game ends. Add its stats to `STATS` in `public/profiles.js`.

## Codes by email and text (sign-in and "Forgot your PIN?")

Supabase sends and checks the codes; `gn_reset_pin` sets the new PIN for whichever profile that email or
phone is connected to. Run `setup.sql` again first, before the hub goes live.

**Email.** Supabase's own mail service only writes to your Supabase team, twice an hour, so it needs a mailbox:
1. Authentication > Emails > SMTP settings: turn on custom SMTP. With Gmail: host `smtp.gmail.com`, port 465,
   username and sender = the Gmail address, password = an app password (myaccount.google.com/apppasswords,
   needs 2-step verification). Never put that password in this repo.
2. Authentication > Emails > Templates: paste `email-code.html` into both **Magic link** and
   **Confirm sign up** (first-time emails use the second one). Subject: `Your Game Night code`.

**Text (optional, costs money per code).** Authentication > Sign In / Providers > Phone: turn it on, pick
Twilio Verify, and enter the Account SID, Auth Token and Verify Service SID from Twilio. The hub notices by
itself and starts offering phone numbers. Supabase caps texts at 30 an hour unless you change it.

**Someone with no email or phone on their profile** can't prove who they are to the hub. If you know it's
them, set a temporary PIN in the SQL editor:

    update gn_profiles set pin_hash = extensions.crypt('1234', extensions.gen_salt('bf')), fails = 0, locked_until = null
      where name_key = lower('Their Name');
