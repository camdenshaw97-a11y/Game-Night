/* The shelf. Every game on the site is one entry in this list, in shelf order.
   To add a game: copy an entry, change the words and the address, and push. That's the whole job.

   id       short word for links: the hub's address + #id opens that game's box (…/#clue)
   name     full name, shown inside the opened box
   box      the name as printed on the box (keep it short; defaults to name)
   url      the game's own address, no slash at the end
   tv       page for the big screen (every game so far uses /tv)
   phone    page for players' phones (every game so far uses /)
   pitch    one sentence, shown inside the opened box
   players  who can play
   screen   'needs' = a big screen is part of the game · 'optional' = phones alone work
   host     who runs it
   code     the letter every room code of this game starts with (the game's server makes its codes
            that way). The "Join a game" button reads a code's first letter to know which game to
            wake. Each game needs its own letter.
   look     lid = box colour · ink = lettering · trim = the thin frame and accents
            font = one of the fonts in fonts/ (Anton, Cinzel, Lilita One, Germania One, Fraunces, Righteous, Shrikhand, Bagel Fat One, Bungee, DM Serif Display, Abril Fatface, Bowlby One, Alfa Slab One, Fredoka) or leave out
            art = picture on the lid, a file in art/ (leave out and the box shows the first letter) */

window.GAMES = [
  {
    id: 'feud', name: 'Friend Feud',
    url: 'https://feudnight.onrender.com', tv: '/tv', phone: '/',
    code: 'F',
    pitch: 'Two teams guess the most popular survey answers, with face-off buzzers, three strikes and a Fast Money finish.',
    players: 'Two teams, any size', screen: 'needs', host: 'One person hosts from their phone',
    look: { lid: '#1740b8', ink: '#ffffff', trim: '#f7c948', font: 'Anton', art: 'art/feud.svg' }
  },
  {
    id: 'jeopardy', name: 'Friend Jeopardy',
    url: 'https://friend-jeopardy.onrender.com', tv: '/tv', phone: '/',
    code: 'J',
    pitch: 'Pick a clue, buzz in, answer out loud. Two rounds, Daily Doubles and a Final wager, by the show’s rules.',
    players: '2 to 8, plus a host', screen: 'needs', host: 'One person reads the clues and judges',
    look: { lid: '#0a1f9c', ink: '#f5c542', trim: '#f5c542', font: 'Anton', art: 'art/jeopardy.svg' }
  },
  {
    id: 'wheel', name: 'Friend Wheel',
    url: 'https://wheel-of-fortune-ov4a.onrender.com', tv: '/tv', phone: '/',
    code: 'W',
    pitch: 'Swipe your phone to spin, call letters, buy vowels and solve the puzzle before anyone else does.',
    players: '2 to 8', screen: 'needs', host: 'Optional. The game checks answers itself',
    look: { lid: '#ffcc33', ink: '#20124d', trim: '#20124d', font: 'Anton', art: 'art/wheel.svg' }
  },
  {
    id: 'monopoly', name: 'Friend Monopoly',
    url: 'https://friend-monopoly.onrender.com', tv: '/tv', phone: '/',
    code: 'M',
    pitch: 'The official rules with the board on the TV: buy, build, trade and auction from your phone. Save it and pick up another night.',
    players: '2 to 8, bots can fill seats', screen: 'needs', host: 'None. The game runs itself',
    look: { lid: '#d5202a', ink: '#fff6df', trim: '#fff6df', font: 'Anton', art: 'art/monopoly.svg' }
  },
  {
    id: 'clue', name: 'Friend Clue',
    url: 'https://clue-4fcu.onrender.com', tv: '/tv', phone: '/',
    code: 'C',
    pitch: 'Who did it, with what, and where? Move room to room, make suggestions and keep a detective notebook on your phone.',
    players: '2 to 6, bots can fill seats', screen: 'needs', host: 'None. The game runs itself',
    look: { lid: '#1b3127', ink: '#f4ead5', trim: '#c9a050', font: 'Anton', art: 'art/clue.svg' }
  },
  {
    id: 'legendary', name: 'Legendary Friends: Quest for Trivia', box: 'Legendary Friends',
    url: 'https://legendary-friends-trivia-night.onrender.com', tv: '/tv', phone: '/',
    code: 'L',
    pitch: 'Team up as heroes and fight monsters by answering trivia together, world by world, all the way to the final boss.',
    players: '2 to 8, on one team', screen: 'needs', host: 'None. The game runs itself',
    look: { lid: '#3b3e47', ink: '#f0d48a', trim: '#d9b45a', font: 'Cinzel', art: 'art/legendary.svg' }
  },
  {
    id: 'bingo', name: 'Friend Bingo',
    url: 'https://bingo-9asx.onrender.com', tv: '/tv', phone: '/',
    code: 'B',
    pitch: 'The TV calls the balls, you daub your cards and shout BINGO. Rounds of patterns from one line to a blackout.',
    players: '1 to 12, bots can fill seats', screen: 'needs', host: 'None. The TV is the caller',
    look: { lid: '#14153d', ink: '#ffffff', trim: '#ff3d8b', font: 'Lilita One', art: 'art/bingo.svg' }
  },
  {
    id: 'settlers', name: 'Settlers of Friends',
    url: 'https://settlers-of-friends.onrender.com', tv: '/tv', phone: '/',
    code: 'S',
    pitch: 'Settle an island: collect resources, build roads and cities, and trade with the table. First to the points target wins.',
    players: '2 to 6, bots can fill seats', screen: 'optional', host: 'None. The game runs itself',
    look: { lid: '#1d5fa8', ink: '#fff3d1', trim: '#f2c14e', font: 'Germania One', art: 'art/settlers.svg' }
  },
  {
    id: 'names', name: 'Household Names',
    url: 'https://household-names.onrender.com', tv: '/tv', phone: '/',
    code: 'H',
    pitch: 'Get your team to say the name on your phone before the clock runs out. Same cards every round: say anything, then one word, then charades.',
    players: '4 to 20, in 2 to 4 teams', screen: 'needs', host: 'None. The first player in runs the settings',
    look: { lid: '#221d33', ink: '#fff6e5', trim: '#f2b01e', font: 'Fraunces', art: 'art/names.svg' }
  },
  {
    id: 'frequency', name: 'Friend Frequency',
    url: 'https://friend-frequency.onrender.com', tv: '/tv', phone: '/',
    code: 'R',
    pitch: 'One clue, one dial. The Psychic knows where a hidden target sits between two opposites, and everyone else turns the needle to where the clue points.',
    players: '2 to 20, teams or all together', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#f04e23', ink: '#17110f', trim: '#f6f4ee', font: 'Righteous', art: 'art/frequency.svg' }
  },
  {
    id: 'faux', name: 'Friend or Faux',
    url: 'https://friend-or-faux.onrender.com', tv: '/tv', phone: '/',
    code: 'X',
    pitch: 'Sixteen words, one secret. Everyone knows which word it is except the Chameleon, who has to bluff a one-word clue and survive the vote.',
    players: '1 to 8, bots fill the table for two', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#12493a', ink: '#c6f432', trim: '#fff4d6', font: 'Shrikhand', art: 'art/faux.svg' }
  },
  {
    id: 'spill', name: 'Spill or Sip',
    url: 'https://spill-or-sip.onrender.com', tv: '/tv', phone: '/',
    code: 'D',
    pitch: '18+. Ask a friend a question: they answer out loud, or they drink. The questions heat up from Warm-up to No Filter, and anyone not drinking takes dares instead.',
    players: '2 to 16, adults only', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1b0a1f', ink: '#ffd36e', trim: '#ff4f6d', font: 'Bagel Fat One', art: 'art/spill.svg' }
  },
  {
    id: 'row', name: 'Friends in a Row',
    url: 'https://friends-in-a-row.onrender.com', tv: '/tv', phone: '/',
    code: 'V',
    pitch: 'Play a card, claim its space on the board, and race the other team to five chips in a row. Wild Jacks go anywhere; Bump Jacks knock a chip off.',
    players: '2 to 12 in two or three teams, bots fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#2a1550', ink: '#ffc53d', trim: '#fbf3e4', font: 'Bungee', art: 'art/row.svg' }
  },
  {
    id: 'firstsight', name: 'Friend at First Sight',
    url: 'https://friend-at-first-sight.onrender.com', tv: '/tv', phone: '/',
    code: 'N',
    pitch: 'Get past small talk in three levels: guess what you assume about each other, ask the real questions, then look back on the night. Wildcards along the way and a private note to finish.',
    players: '2 to 16', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#fbf4e6', ink: '#2b1b33', trim: '#2fa59a', font: 'DM Serif Display', art: 'art/firstsight.svg' }
  },
  {
    id: 'clippings', name: 'Friend Clippings',
    url: 'https://friend-clippings.onrender.com', tv: '/tv', phone: '/',
    code: 'P',
    pitch: 'Everyone gets a pile of cut-out words. Answer the prompt with a ransom-note sentence built only from your tiles, then vote for the funniest note.',
    players: '3 to 16, phones or a TV', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1F5A48', ink: '#F4EFE3', trim: '#FFE14D', font: 'Abril Fatface', art: 'art/clippings.svg' }
  },
  {
    id: 'deepend', name: 'Friends in the Deep End',
    url: 'https://friends-in-the-deep-end.onrender.com', tv: '/tv', phone: '/',
    code: 'T',
    pitch: 'Real questions, one card at a time. Start in the Shallows and sink to the Deep End, with packs for friends, couples, family, people who just met, and a Spicy 18+ pack.',
    players: '2 to 20', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#041a2b', ink: '#f4f1ea', trim: '#2ee6c5', font: 'DM Serif Display', art: 'art/deepend.svg' }
  },
  {
    id: 'friendship', name: 'Friendship',
    url: 'https://friendship-yuxu.onrender.com', tv: '/tv', phone: '/',
    code: 'Z',
    pitch: 'Fly a rickety spaceship together. Every phone is a different control panel and every order belongs on someone else’s, so shout! Dodge asteroids, scrub off space goo, and clear every sector, or go Endless and see how long you last.',
    players: '2 to 8, phones or a TV', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0B0A23', ink: '#FFD23F', trim: '#FF5A5F', font: 'Bungee', art: 'art/friendship.svg' }
  },
  {
    id: 'friendlyfire', name: 'Friendly Fire',
    url: 'https://friendly-fire-1ojf.onrender.com', tv: '/tv', phone: '/',
    code: 'K',
    pitch: 'Hide your fleet of party boats on your phone, then take turns firing at your friends’ seas until one fleet is left afloat. Two to four fleets, team up or go solo, and fill any empty fleet with a bot from Rookie to Expert.',
    players: '2 to 16, bots can fill fleets', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0A1B2E', ink: '#FFD23F', trim: '#FF5A4E', font: 'Bowlby One', art: 'art/friendlyfire.svg' }
  },
  {
    id: 'frenemy', name: 'Secret Frenemy',
    url: 'https://secret-frenemy.onrender.com', tv: '/tv', phone: '/',
    code: 'G',
    pitch: 'Your group chat is planning a night out, and some of you secretly want it ruined. Elect a Planner and Sidekick, pass Good Vibes or Drama plans, snoop, uninvite, and find the Snake before it gets voted in.',
    players: '5 to 10, bots can fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#160B24', ink: '#B6F03C', trim: '#FF3D6E', font: 'Shrikhand', art: 'art/frenemy.svg' }
  },
  {
    id: 'tilemates', name: 'Tile Mates',
    url: 'https://tile-mates.onrender.com', tv: '/tv', phone: '/',
    code: 'O',
    pitch: 'A rummy tile game: lay down runs and groups of numbered tiles, then pull apart and rebuild the whole table to fit your own in. Four shaped colours, Wilds, rounds and a turn timer; bots from Rookie to Expert fill empty seats.',
    players: '2 to 6, bots can fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1E6B57', ink: '#FFF6E6', trim: '#FFC94A', font: 'Lilita One', art: 'art/tilemates.svg' }
  },
  {
    id: 'takeover', name: 'Friendly Takeover',
    url: 'https://friendly-takeover.onrender.com', tv: '/tv', phone: '/',
    code: 'E',
    pitch: 'Split up a party world of 32 territories, from the Snack Steppes to the Karaoke Isles. Place troops, roll dice for every border, trade cards for armies, and take the world. Team up on an empire or fill the map with bots from Rookie to Expert.',
    players: '2 to 16, bots can fill empires', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#2A1B47', ink: '#FFF4DE', trim: '#EF4B3F', font: 'Lilita One', art: 'art/takeover.svg' }
  },
  {
    id: 'letters', name: 'Friends of Letters',
    url: 'https://friends-of-letters.onrender.com', tv: '/tv', phone: '/',
    code: 'Q',
    pitch: 'The crossword tile game. Share a rack of seven letters with your team, build words across one board, chase the bonus squares and the 50-point Clean Sweep. Two to four teams, a real word list, and bots from Rookie to Expert.',
    players: '2 to 16, bots can fill teams', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1B1430', ink: '#FFF3DD', trim: '#FFC94A', font: 'Alfa Slab One', art: 'art/letters.svg' }
  },
  {
    id: 'fiveofafriend', name: 'Five of a Friend',
    url: 'https://five-of-a-friend.onrender.com', tv: '/tv', phone: '/',
    code: 'I',
    pitch: 'Roll five dice up to three times, keep the ones you like, and fill a 13-box scorecard: runs, full houses, three and four alike, and the big one, all five the same. Take turns or all roll at once; bots from Rookie to Expert can sit in.',
    players: '1 to 12, bots can sit in', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0C3B36', ink: '#FFC23D', trim: '#E8384F', font: 'Bagel Fat One', art: 'art/fiveofafriend.svg' }
  },
  {
    id: 'whosyourfriend', name: 'Who’s Your Friend?',
    url: 'https://whos-your-friend.onrender.com', tv: '/tv', phone: '/',
    code: 'U',
    pitch: 'Each side hides one face from the same board. Ask yes-or-no questions, flip down everyone it can’t be, and be first to guess who the other side is hiding. Seven people packs: drawn party faces, movie stars, music icons, sports legends, history makers, animals, or your own crew.',
    players: '2 to 16, bots can fill a side', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#26164A', ink: '#FFD23F', trim: '#FF6B5A', font: 'Lilita One', art: 'art/whosyourfriend.svg' }
  },
  {
    id: 'friendsforlife', name: 'Friends for Life', stats: 'life',
    url: 'https://friends-for-life.onrender.com', tv: '/tv', phone: '/',
    code: 'Y',
    pitch: 'A whole life on one winding road. Spin on your phone, go to college or straight to work, land a career, find your person, buy a home, fill the car with kids and pets, take a gamble and survive a midlife crisis. Whoever retires with the most wins.',
    players: '2 to 8, bots can fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#4AA8FF', ink: '#FFF8EC', trim: '#FFC93C', font: 'Bagel Fat One', art: 'art/friendsforlife.svg' }
  },
  {
    id: 'scramble', name: 'Friendly Scramble',
    url: 'https://friendly-scramble.onrender.com', tv: '/tv', phone: '/',
    code: 'AB',
    pitch: 'Shake a grid of letter cubes and race the sand timer: drag through touching letters on your phone to spell words. Longer words score more, and any word a friend also found gets crossed out, so hunt for the ones only you can see. Bots from Rookie to Expert can play too.',
    players: '1 to 16, bots can play', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0F3B3C', ink: '#FFF7E8', trim: '#FF7A45', font: 'Fredoka', art: 'art/scramble.svg' }
  },
  {
    id: 'friendzone', name: 'The Friend Zone', box: 'Friend Zone',
    url: 'https://the-friend-zone.onrender.com', tv: '/tv', phone: '/',
    code: 'AT',
    pitch: 'Get your team to say the word on your card without saying any of the five words in its Friend Zone. The other team sees the card too, finger on the buzzer. 311 cards in six packs, two to four teams or one team chasing a high score.',
    players: '4 to 20 in teams, or 2 and up as one team', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#17121F', ink: '#FFD23F', trim: '#FF4757', font: 'Bungee', art: 'art/friendzone.svg' }
  },
  {
    id: 'friendcode', name: 'Friend Code',
    url: 'https://friend-code.onrender.com', tv: '/tv', phone: '/',
    code: 'AC',
    pitch: 'Twenty-five name tags on the table, and your friends are hiding in the crowd. Your Codemaker sees who is who and gives one-word clues with a number; your team taps the cards. Find all your friends first, and never tap the Frenemy. Bots can give the clues or guess.',
    players: '2 to 16 in two teams, bots can fill in', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1EC8B4', ink: '#14112B', trim: '#FF5A4E', font: 'Bungee', art: 'art/friendcode.svg' }
  },
  {
    id: 'sketchy', name: 'Sketchy Friends',
    url: 'https://sketchy-friends.onrender.com', tv: '/tv', phone: '/',
    code: 'AP',
    pitch: 'One of you draws on your phone, everyone else races to guess as the drawing appears on the TV and their phones. Type guesses (near misses say so close) or shout them out. Everyone for themselves or two teams with steals, seven word packs or your own words, and a gallery of every masterpiece at the end.',
    players: '2 to 16, bots can guess', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#FFFDF5', ink: '#1D1B26', trim: '#FF6FAE', font: 'Permanent Marker', art: 'art/sketchy.svg' }
  },
  {
    id: 'friendswild', name: 'Friends Wild',
    url: 'https://friends-wild.onrender.com', tv: '/tv', phone: '/',
    code: 'AU',
    pitch: 'The colour-matching card game. Match the top card by colour or number, hit your friends with Skips, U-Turns, +2s and Wild +4s, and be first to empty your hand. Down to one card? Tap WILD! before someone catches you. House rules for stacking, jump-ins and playing to 500; bots from Rookie to Expert.',
    players: '2 to 10, bots can fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#1C1440', ink: '#FFD84A', trim: '#F2445A', font: 'Titan One', art: 'art/friendswild.svg' }
  },
  {
    id: 'allin', name: 'Friends All In',
    url: 'https://friends-all-in.onrender.com', tv: '/tv', phone: '/',
    code: 'AK',
    pitch: 'Texas Hold’em poker night with a clean, quiet table. Your cards stay on your phone while the TV shows the felt, or play phones only. Tournament with rising blinds or a cash game with rebuys, one-tap bet sizes, pre-actions, side pots done for you, and bots from Rookie to Expert to fill the seats.',
    players: '2 to 10 at the table, bots can fill in', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0D0E12', ink: '#F5F3EE', trim: '#FFB547', font: 'Bricolage', art: 'art/allin.svg' }
  },
  {
    id: 'friendfrenzy', name: 'Friend Frenzy',
    url: 'https://friend-frenzy.onrender.com', tv: '/tv', phone: '/',
    code: 'AM',
    pitch: 'The party board game. Hop around a tropical island on the TV grabbing coins, dodging whoops spaces and racing to buy the crown, then everyone plays a quick minigame on their phones after every round. Ten minigames, five sneaky items, a piggy bank, a Final Frenzy and bonus crowns at the end. Bots from Rookie to Expert.',
    players: '2 to 8, bots can fill seats', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#2A1658', ink: '#FFC83D', trim: '#FF4D8D', font: 'Luckiest Guy', art: 'art/friendfrenzy.svg' }
  },
  {
    id: 'gingerbread', name: 'Gingerbread Showdown',
    url: 'https://gingerbread-showdown.onrender.com', tv: '/tv', phone: '/',
    code: 'AG',
    pitch: 'Secret phone voting for a gingerbread house contest. The host names the categories on the night, builders snap a photo of their house (solo or as a couple), nobody can vote for their own, and the TV reveals each winner with a drumroll. Ties, a judge’s pick and a winners screen for the group photo.',
    players: 'Any number. Builders and voters', screen: 'optional', host: 'The first phone in names the categories',
    look: { lid: '#3A1E0E', ink: '#FFF8EE', trim: '#E23B3B', font: 'Luckiest Guy', art: 'art/gingerbread.svg' }
  },
  {
    id: 'friendentity', name: 'Friendentity Crisis',
    url: 'https://friendentity-crisis.onrender.com', tv: '/tv', phone: '/',
    code: 'AF',
    pitch: 'Everyone gets a secret identity, and everyone can see it but you. Ask yes or no questions until you work out who you are, taking turns or as a free-for-all. Athletes, actors, singers, comedians, politicians and cartoons, three rated R packs that start switched off, and names of your own.',
    players: '2 to 20', screen: 'optional', host: 'None. The first player in runs the settings',
    look: { lid: '#0F3B3D', ink: '#FFFDF6', trim: '#E5383B', font: 'Permanent Marker', art: 'art/friendentity.svg' }
  }
];

/* Not on the shelf. The little lock at the bottom of the page opens a PIN pad; the game's own
   server checks the PIN (it lives only in that server's settings on Render, never here) and then
   lets the visitor in. Nothing about this game shows on the page until the PIN is right. */
window.SECRET = { id: 'secret', url: 'https://spicy-bingo.onrender.com', tv: '/tv', phone: '/' };

