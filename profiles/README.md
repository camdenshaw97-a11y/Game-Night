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
