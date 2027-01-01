# Game Night: what changed, and when

Every change to the hub gets an entry here, newest first. The version number is the same one shown
in small print at the bottom of the page. Times are Pacific.

## 1.37.0 · January 1, 2027

- Manage running games: every open game has a Watch button. It shows what that game's TV shows, live and
  without sound. Watching can't change anything, and the players aren't told and see nothing different.

## 1.36.1 · January 1, 2027

- Manage running games: one game with a different admin PIN no longer sends you back to the PIN box. The
  rest are listed as usual, and that game is named. The PIN is only called wrong when no game takes it.
- On an iPhone, every box now opens below the clock instead of underneath it.

## 1.36.0 · January 1, 2027

**End games that were left running**
- "Manage running games" at the bottom of the page. With the admin PIN it shows the rooms open in any game:
  the code, who is in, how long it has been quiet. End one, or all of them. Ending takes a second tap,
  because it can't be undone.
- It is a live view of who's playing what: each open game with its players by name, a green dot on everyone
  connected right now, refreshed every 10 seconds. It stops after 10 minutes (tap Keep watching) so it
  doesn't keep the free servers awake all night.
- Every TV and phone in an ended room shows "This game was ended" and forgets it, so it can't come back.
- Check one game, or every game at once. A game that is asleep has nothing running, so it never waits for
  one to wake.
- The PIN is the games' own ADMIN_PIN. It is checked by each game, never saved, and isn't on this page.
  A game with no ADMIN_PIN set on Render can't be managed from here, and the panel names it.

## 1.35.0 · December 28, 2026

**Forgot your PIN?**
- The profile sign-in has a "Forgot your PIN?" button. It sends a code to the email (or phone number) on
  the profile, and the right code lets you pick a new PIN. That also ends the 15-minute wrong-PIN lock.
- A profile with only a PIN now shows a reminder to add an email or phone, since there is no other way to
  check who is asking. Nobody else can see it.
- Signing in or connecting by email now uses a code you type instead of a link, so it works in the
  home-screen app, and it is still waiting for you if the phone restarts the app while you read the message.
- Phone numbers are offered only once a text service is switched on in Supabase.
- Needs `profiles/setup.sql` run again, and the email setup in `profiles/README.md`.

## 1.34.0 · December 26, 2026

**A walkthrough for getting a game onto the TV**
- On a computer, "Put it on this screen" now asks if the computer is on the TV. "Not yet, show me how"
  explains the HDMI cable and the no-cable way for a Mac, Windows or a Chromebook. "Walk me through
  setup every time" can be switched off, and then it opens straight away like before.
- On a phone, "Open the big-screen page here" is now "Show it on a TV". It asks what will show the game:
  a computer (easiest) or this phone, and says that the phone on the TV can't also play or host.

**A phone as the TV, without the Safari bar**
- An iPhone never hides Safari's address bar on a web page. Game Night on the home screen has no bar, so
  the hub now shows the game's TV page inside itself, filling the phone, laid out at a TV's size. The
  steps cover adding it to the home screen (once), screen mirroring, and rotation lock.
- Android fills the screen and turns itself sideways where the browser allows it.
- .../#tv-feud (any game's id) opens those steps. The games link there when their TV page is opened on a phone.

Every game got its own walkthrough the same day (guide.js): who scans first, who hosts, when to start.

## 1.33.0 · December 23, 2026

**Friendentity Crisis (a new game)**
- A new box on the shelf: Friendentity Crisis, the who-am-I guessing game. Every phone shows who
  everyone else is, never who you are. Take turns asking yes or no questions or play it as a
  free-for-all, 1 to 15 rounds, 11 card packs (three rated R, off by default) plus your own names.
- Room codes start with AF, so "Join a game" finds it. Profiles track identities figured out and
  how often you were first.

## 1.32.0 · December 19, 2026

**Gingerbread Showdown (a new game)**
- A new box on the shelf: Gingerbread Showdown, secret phone voting for a gingerbread house
  contest. The host names the categories on the night, builders add their house (solo or as a
  team) with a photo, nobody can vote for their own house (a switch), and the TV reveals each
  winner with a drumroll. Ties, an optional judge's pick, and a winners screen at the end.
- Room codes start with AG, so "Join a game" finds it.

## 1.31.1 · December 19, 2026

**Connecting an email to a profile works from the email link**
- The sign-in link now says when it is for connecting an email. If it opens somewhere the profile
  isn't signed in (Safari while Game Night is on the home screen, or a new tab), the hub asks for
  the profile's name and PIN and then connects the email, instead of losing track.
- Signing in by email with no profile yet now offers "I already have a profile" (PIN), which
  connects the email to it.
- Needs Supabase's Site URL set to https://friendgamenight.onrender.com and
  https://friendgamenight.onrender.com/** in its Redirect URLs.

## 1.31.0 · December 18, 2026

**Friend Frenzy (a new game)**
- A new box on the shelf: Friend Frenzy, the party board game. Hop around an island on the TV
  collecting coins and buying crowns, with lucky and whoops spaces, a shop, a piggy bank and five
  items, and a quick phone minigame for everyone after every round (ten of them). Final Frenzy for
  the last three rounds, bonus crowns at the end, bots from Rookie to Expert.
- Room codes start with AM, so "Join a game" finds it. Profiles track crowns, the best coin haul
  and minigames won.

## 1.30.0 · December 18, 2026

**Friends All In (a new game)**
- A new box on the shelf: Friends All In, Texas Hold'em poker night. Your cards stay private on
  your phone while the TV shows the table, or play phones only. Tournament with rising blinds or a
  cash game with rebuys, one-tap bet sizes, pre-actions, side pots worked out for you, and bots
  from Rookie to Expert.
- Room codes start with AK, so "Join a game" finds it. Profiles track pots won, hands played,
  biggest pot and best cash game.

## 1.29.0 · December 18, 2026

**Friends Wild (a new game)**
- A new box on the shelf: Friends Wild, the colour-matching card game. Match the top card by colour
  or number, play Skips, U-Turns, +2s and Wilds, and be first to empty your hand. One card left?
  Tap WILD! before someone taps Catch. One round or play to 100, 250 or 500, house rules for
  stacking, draw-until-it-fits and jump-ins, and bots from Rookie to Expert.
- Room codes start with AU, so "Join a game" finds it. Profiles track the best round haul, cards
  made others draw, catches and Wilds played.

## 1.28.0 · December 18, 2026

**Sketchy Friends (a new game)**
- A new box on the shelf: Sketchy Friends, a drawing and guessing game. The artist picks a word
  and draws it on their phone; the drawing appears live on the TV and every phone while everyone
  races to guess. Type guesses or shout them out, everyone for themselves or two teams with steals,
  seven word packs or your own words, bots that guess, and a gallery of every drawing at the end.
- Room codes start with AP, so "Join a game" finds it. Profiles track points, drawings guessed,
  drawings others got and the fastest guess.

## 1.27.0 · December 18, 2026

**Friend Code (a new game)**
- A new box on the shelf: Friend Code, a two-team word game. Each team's Codemaker sees which of
  25 name tags are their friends and gives one-word clues with a number; the team taps cards on
  their phones. Strangers end your turn, the Frenemy loses you the game. 430 words in two packs,
  bot Codemakers and guessers from Rookie to Expert, phones only or with a TV.
- Room codes start with AC, so "Join a game" finds it. Profiles track friends found, clues given,
  best clue and Frenemies tapped.

## 1.26.0 · December 18, 2026

**The Friend Zone (a new game)**
- A new box on the shelf: The Friend Zone, a team word-guessing game. Get your team to say the
  word on your card without saying any of the five words in its Friend Zone, while the other team
  watches the same card with a buzzer. 311 cards in six packs, 2 to 4 teams or one team, phones
  only or with a TV.
- Room codes start with AT, so "Join a game" finds it. Profiles track cards got as clue-giver,
  best single turn and buzzes.

## 1.25.0 · December 18, 2026

**Friendly Scramble (game twenty-eight)**
- A new box on the shelf: Friendly Scramble, a word grid race for 1 to 16. Shake the letter
  cubes, then everyone traces words on their own phone before the sand runs out. Longer words
  score more; words a friend also found get crossed out. Classic 4×4, Big 5×5 or Huge 6×6 grids,
  1 to 10 rounds, phones only or with a TV, bots from Rookie to Expert.
- Room codes start with AB, so "Join a game" finds it. Profiles track points, words found, longest
  word and best round.

## 1.24.0 · December 18, 2026

**Room codes for the next games**
- Every single letter now belongs to a game, so new games get a two-letter code starting with A
  (their room codes look like APXY). "Join a game" checks the first two letters before the first
  one. A on its own is never a game, so every older code works exactly as before.

## 1.23.0 · December 18, 2026

**Friends for Life (game twenty-seven)**
- A new box on the shelf: Friends for Life, a whole life on one winding road for 2 to 8. Spin on
  your phone, go to college or straight to work, pick a career, find your person, buy a home, add
  kids and pets, take gambles, survive a midlife crisis and retire. Whoever retires with the most
  wins. Quick, Classic or Epic roads; phones only or with a TV; bots from Rookie to Expert.
- Room codes start with Y, so "Join a game" finds it. Profiles track best net worth, Life
  Moments, family members and Paydays.

## 1.22.0 · December 18, 2026

**Who’s Your Friend? (game twenty-six)**
- A new box on the shelf: Who’s Your Friend?, a face-guessing game for 2 to 16. Two sides each
  hide one person from the same board, ask yes-or-no questions, flip faces down and race to guess
  who the other side is hiding. Seven people packs: The Party Crowd, Movie & TV Stars, Music
  Icons, Sports Legends, History Makers, Creature Feature, and Our Crew (your own names). Phones
  only or with a TV; bots from Rookie to Expert can take a side.
- Room codes start with U, so "Join a game" finds it. Profiles track people guessed right,
  questions asked and rounds won.

## 1.21.0 · December 18, 2026

**Five of a Friend (game twenty-five)**
- A new box on the shelf: Five of a Friend, a five-dice scorecard game for 1 to 12. Roll up to
  three times, keep what you like, and fill 13 boxes, from Full House and Long Run to five the
  same. Take turns or everyone rolls at once; bots from Rookie to Expert can sit in. Phones only
  or with a TV.
- Room codes start with I, so "Join a game" finds it. Profiles track best score, five-the-sames
  rolled, top-half bonuses and best single turn.

## 1.20.0 · December 18, 2026

**Friends of Letters (game twenty-four)**
- A new box on the shelf: Friends of Letters, a crossword tile game for 2 to 4 teams (up to 16
  players). Each team shares a rack of seven letters on their phones and builds words across one
  board, chasing bonus squares and the 50-point Clean Sweep. Real word list, Classic 15×15 or Quick
  11×11 board, bots from Rookie to Expert, phones only or with a TV. Room codes start with **Q**.
- Player profiles track its stats: points scored, best single word, Clean Sweeps, best final score.
- Fix: Friendly Fire's stats now show on profiles (its results were saved under a different name
  than the hub looked for).

## 1.19.0 · December 18, 2026

**Friendly Takeover (game twenty-three)**
- A new box on the shelf: Friendly Takeover, a world conquest game for 2 to 6 empires on a party
  map of 32 territories (the Snack Steppes, Couch Coast, Dancefloria, the Karaoke Isles, the Board
  Game Badlands and the Sleepover Shores). Place troops, roll dice for borders, trade cards for
  armies. Friends can share an empire; bots from Rookie to Expert fill the rest. Phones only or with a TV.
- Room codes start with E, so "Join a game" finds it. Profiles track territories taken, empires
  knocked out and the most territories held.

## 1.18.0 · December 18, 2026

**Tile Mates (game twenty-two)**
- A new box on the shelf: Tile Mates, a rummy tile game for 2 to 6. Lay down runs and groups of
  numbered tiles in four shaped colours, use Wilds, and rebuild the whole table to fit your tiles
  in. Phones only or with a TV; bots from Rookie to Expert can fill seats.
- Room codes start with O, so "Join a game" finds it. Profiles track tiles played, most tiles in
  one turn and table rebuilds.

## 1.17.0 · December 18, 2026

**Secret Frenemy (game twenty-one)**
- A new box on the shelf: Secret Frenemy, a hidden-role game for 5 to 10 friends. Besties, secret
  Frenemies and one Snake plan a night out; elect a Planner and Sidekick, pass Good Vibes or Drama
  plans, snoop, uninvite, and find the Snake. Phones only or with a TV; bots can fill seats.
- Room codes start with G, so "Join a game" finds it. Profiles track games as the Snake, games on
  the Frenemy side and plans passed.

## 1.16.0 · December 17, 2026

**Profile pictures**
- A profile can use a photo: pick one from the phone and it is cropped square and shrunk to a few
  KB on the phone before it is saved. Change or remove it any time.
- Or type any emoji at all, not just the 32 on the picker.
- Photos show on the hub (the button, profile pages, Everyone, Leaders, Compare). Inside the games
  players still show as their emoji.
- Needs the updated profiles/setup.sql run once in Supabase (it adds the photo column and
  gn_set_photo; the results key stays the same).

## 1.15.0 · December 17, 2026

**Player profiles (optional)**
- A new **Player profiles** button under the title. Anyone can make a profile with a name, an
  emoji and a 4-digit PIN, or sign in with an email link (and Google, once it is set up). Playing
  as a guest stays the default everywhere.
- Each profile has a page with games played, wins, win rate, best streak, last played and a few
  numbers for every game (biggest Jeopardy win, fastest bingo, ships sunk...). Games against bots
  count and are shown apart. Spill or Sip, Friend at First Sight and Friends in the Deep End are
  "just for fun" stats with no wins. Spicy Bingo is not part of it.
- **Everyone** lists every profile, **Leaders** ranks players overall or per game, and **Compare**
  puts two players side by side, game by game, with their head-to-head record.
- Signed in on the hub, opening a game hands the profile to it, and the game's join screen offers
  "Guest | <you>". Games add the results when a game ends.
- The data lives in Supabase (profiles/setup.sql); profiles-config.js holds its address and public
  key. With no address set, the button stays hidden and nothing changes.

## 1.14.0 · December 17, 2026 · commit `4cbef59`

**Game eighteen on the shelf: Friendly Fire**
- A new box for **Friendly Fire** (https://friendly-fire-1ojf.onrender.com), a sea battle for
  friends: everyone hides their fleet of party boats on their own phone, then the fleets take turns
  firing at each other's seas until one is left afloat. Two to four fleets, any mix of players and
  bots (Rookie to Expert). Works with a TV or on phones alone.
- Its room codes start with **K**, so Join a game wakes it from a code alone.
- The box uses the game's own look: a rubber duck on a night harbour, Bowlby One lettering.

## 1.13.0 · December 16, 2026 · commit `563fa55`

**Game seventeen on the shelf: Friendship**
- A new box for **Friendship** (https://friendship-yuxu.onrender.com), a co-op shouting game: every
  phone is a different control panel, every order belongs on someone else's, and the crew flies the
  ship through sector after sector before the hull gives out. Endless mode for lasting as long as
  you can. Works with a TV or on phones alone.
- Its room codes start with **Z**, so Join a game wakes it from a code alone.
- The box uses the game's own look: the little red ship with a heart window on deep space, Bungee
  lettering.

## 1.12.0 · December 16, 2026 · commit `b454f66`

**Game sixteen on the shelf: Friends in the Deep End**
- A new box for **Friends in the Deep End** (https://friends-in-the-deep-end.onrender.com), a game
  of real questions: each turn the Diver picks a card and the room answers, sinking from the Shallows
  to the Deep End. Packs for Friends, Couples, Family, Just Met and Spicy (18+, off by default), plus
  vote cards, Read me turns and hearts. Works with a TV or on phones alone.
- Its room codes start with **T**, so Join a game wakes it from a code alone.
- The box uses the game's own look: bubbles under a wave on night-dive navy, DM Serif Display lettering.

## 1.11.0 · December 16, 2026 · commit `d2b8e9f`

**Game fifteen on the shelf: Friend Clippings**
- A new box for **Friend Clippings** (https://friend-clippings.onrender.com), a cut-out word game:
  everyone answers the prompt with a ransom-note sentence built from their own pile of word tiles,
  then the table votes for the best note. Works with a TV or on phones alone.
- Its room codes start with **P**, so Join a game wakes it from a code alone.
- The box uses the game's own look: mismatched cut-out letters on cutting-mat green, Abril Fatface
  lettering (added to `fonts/`).

## 1.10.0 · December 16, 2026 · commit `d4b0eb1`

**Game fourteen on the shelf: Friend at First Sight**
- A new box for **Friend at First Sight** (https://friend-at-first-sight.onrender.com), a
  get-to-know-you game in three levels: guess what you assume about each other, ask the real
  questions, then look back on the night, with wildcards along the way and a private closing note.
  Works with a TV or on phones alone, so a phone's button reads "Play on this phone".
- Its room codes start with **N**, so Join a game wakes it from a code alone.
- The box uses the game's own look: two overlapping circles (marigold, teal, lilac) on a cream lid,
  DM Serif Display lettering (added to `fonts/`).

## 1.9.0 · December 16, 2026 · commit `04ffbfc`

**Game thirteen on the shelf: Friends in a Row**
- A new box for **Friends in a Row** (https://friends-in-a-row.onrender.com), a card-and-chip game
  for teams: play a card from your phone, claim its space on the board, five in a row is a line.
  Works with a TV or on phones alone, so a phone's button reads "Play on this phone".
- Its room codes start with **V**, so Join a game wakes it from a code alone.
- The box uses the game's own look: a cream card board with a diagonal row of chips on late-night
  plum, Bungee lettering (added to `fonts/`).

## 1.8.0 · December 16, 2026 · commit `6680e7d`

**Game twelve on the shelf: Spill or Sip**
- A new box for **Spill or Sip** (https://spill-or-sip.onrender.com), an 18+ party game: ask a
  friend a question, and they answer out loud or take a sip. The questions heat up from Warm-up to
  No Filter, and anyone not drinking takes dares instead. Works with a TV or on phones alone, so a
  phone's button reads "Play on this phone".
- Its room codes start with **D**, so Join a game wakes it from a code alone.
- The box uses the game's own look: a tipped coupe glass on late-night plum, Bagel Fat One
  lettering (added to `fonts/`).
- `npm test`: 95 of 95 (the fonts check includes Bagel Fat One; twelve boxes now).

## 1.7.0 · December 11, 2026 · commit `0e94532`

**Game Night as an app on your phone**
- Game Night can now go on a phone's home screen and open like a real app: full screen, its own
  icon, no browser bars. No App Store and no computer needed, so it works on any iPhone or Android.
- A new **Get the app** button under Join a game opens a big QR code for the hub, a **Share the
  link** button (AirDrop, Messages, WhatsApp… whatever the phone offers), and step-by-step
  "Add to Home Screen" instructions for that phone. On Android phones that offer it, there is a
  one-tap **Install the app** button instead of the steps. On a computer it reads **Get it on your
  phone** and shows the code to scan.
- Once Game Night is on someone's home screen, the button reads **Share with a friend**: hold the
  phone out, a friend scans the code, and they add it too. That's how it spreads at a party.
- The app keeps a copy of the hub's own page, pictures and lettering, so it opens instantly even on
  bad Wi-Fi. The games themselves still need the internet. New versions show up on the next open.
- Long-press the app icon on Android for **Join a game** and **Share** shortcuts.
- New Android icon that fits round and squircle icon shapes without clipping the boxes.
- The hidden game isn't mentioned anywhere in the new parts.
- `npm test` now checks 95 things (24 new ones: the app details, the helper, opening offline, the
  share box on a computer, an iPhone, an installed iPhone and an Android phone).

## 1.6.0 · December 11, 2026 · commit `2d988bb`

**Join a game**
- A gold **Join a game** button at the top of the page, for friends who weren't there when the
  game was started. They type the four-letter room code and land in that room on their phone, so
  the host only ever shares this one address, never each game's own link.
- Every game's room codes now start with that game's own letter (Feud **F**, Jeopardy **J**, Wheel
  **W**, Monopoly **M**, Clue **C**, Legendary Friends **L**, Bingo **B**, Settlers **S**,
  Household Names **H**, Frequency **R**, Friend or Faux **X**). The page reads the first letter,
  wakes only that one game, asks it whether the room is open, and sends the friend in. A wrong or
  finished code says so instead of dropping them into the game.
- No code? Pick the game your host started from the list under the code box. One room open: you go
  straight in. Several: they are listed with their codes and how many people are in. None: it says
  so, and offers to open the game anyway.
- Links work too: `…/#join` opens the join box, and `…/?code=FKMT` (or `…/#join-FKMT`) looks for
  that room right away.
- The hidden game is not in the list and is never asked.
- This needed a small change in each of the eleven games (the code letter and a `/rooms` address
  that lists open rooms); each game's own changelog has it. A game that hasn't been updated still
  works: the code is simply handed to the game.
- `npm test` now checks 71 things (24 new ones for joining, on a computer and a phone).

## 1.5.0 · December 6, 2026 · commit `c22e643`

**A hidden lock for Spicy Bingo**
- A small, faint lock at the very bottom of the page, next to the version number. Tapping it opens
  a PIN pad. Nothing on the page names the game behind it.
- While the PIN is typed, the hidden game is woken up (like opening a box). The PIN is checked by
  the game's own server (spicy-bingo.onrender.com), where it lives as a setting on Render. It is not
  in this repo.
- A wrong PIN shakes and says "That's not it." The right one offers "Put it on this screen" or
  "Join as a player on this device" (the other way round on a phone), and hands over a two-minute
  ticket so the game opens without asking again.
- Fixed: a hidden row of buttons in a dialog could still show (the `hidden` attribute lost to the
  button grid's layout).
- `npm test` now checks 47 things (8 new ones for the lock and PIN pad).

## 1.4.0 · December 5, 2026

**Game eleven: Friend or Faux**
- An eleventh box on the page for Friend or Faux, the bluffing game: sixteen words go up, everyone
  is told the secret one except the Chameleon, everyone gives a one-word clue, and the table votes
  on who was faking it. Bots fill the table, so it works with two players.
- A TV is optional for this one, so on a phone its button reads "Play on this phone".
- The box wears that game's colours (leaf green with lime lettering), its chameleon picture and its
  lettering (Shrikhand, added to the fonts).
- It opens directly at `…/#faux`, and it is in the no-JavaScript list too.
- `npm test` still checks 39 things; the fonts check now includes the new lettering and the box
  count expects at least eleven.

## 1.3.0 · December 5, 2026

**Game ten: Friend Frequency**
- A tenth box on the page for Friend Frequency, the mind-reading dial game: one player knows where
  a hidden target sits between two opposites and gives one clue, and everyone else turns the needle
  to where the clue points.
- A TV is optional for this one, like Settlers of Friends, so on a phone its button reads
  "Play on this phone".
- The box wears that game's colours (bright orange with black lettering), its dial picture and its
  lettering (Righteous, added to the fonts).
- It opens directly at `…/#frequency`, and it is in the no-JavaScript list too.
- `npm test` still checks 39 things; the fonts check now includes the new lettering and the box
  count expects at least ten.

## 1.2.0 · November 26, 2026

**Game nine: Household Names**
- A ninth box on the page for Household Names, the team guessing game: get your team to say the
  name on your phone before the clock runs out, with the same cards coming back each round under
  tighter rules (say anything, then one word, then charades).
- The box wears that game's colours (dark aubergine with cream and gold), its red house-and-star
  picture and its lettering (Fraunces, added to the fonts).
- It opens directly at `…/#names`, and it is in the no-JavaScript list too.
- `npm test` still checks 39 things; the fonts check now includes the new lettering and the box
  count expects at least nine.

## 1.1.0 · November 17, 2026

**A new look, to match the games**
- The page is now a dark stage instead of the rec-room wall and walnut shelf: deep navy, a row of
  gold marquee bulbs across the top, and GAME NIGHT in the same tall lettering Friend Feud uses.
- The eight boxes still wear their own game's colours and lettering. They are now even-sized cards
  in a grid (four across on a computer, two across on a phone) instead of boxes on shelves.
- The opened box is dark too: the facts are easier to scan, the main button is a big gold one, and
  the waiting bar is gold.
- Friend Feud's box has a new picture, a red strike tile, to match its new logo.
- New home-screen icon and browser colour in the same navy.
- Nothing about how the page works has changed: same boxes, same wording, same waking of a
  sleeping game. `npm test` still checks 39 things (5 of them now ignore capital letters, because
  the big buttons and the waiting headline are shown in capitals).

## 1.0.0 · November 16, 2026

**First version: one address for every game**
- A shelf with a box for each of the eight games: Friend Feud, Friend Jeopardy, Friend Wheel,
  Friend Monopoly, Friend Clue, Legendary Friends, Friend Bingo and Settlers of Friends. Each box
  wears its own game's colours and lettering.
- Open a box to see what the game is, how many can play, whether it needs a TV and whether someone
  has to host. On a computer the main button puts the game on that screen; on a phone it joins as a
  player.
- **Waking a sleeping game.** The free hosting puts a game to sleep after 15 minutes with nobody on
  it. Opening a box wakes that one game, and if you press a button before it is up you get a
  "Setting up…" screen that opens the game by itself the moment it answers. Only the game you
  opened is woken, never all eight.
- A link with the game's short name on the end opens that box directly, for example `…/#clue`.
- The page can be saved to a phone's home screen and gets its own icon.
- The page asks search engines not to list it. Anyone with the address can still use it.
- The list of games is one file, `public/games.js`. Adding a game is one entry there.
- `npm test` opens the page in a real browser and checks 39 things, including a game that is
  awake, one that is asleep, one that is slow to answer and one that never answers.
