/* Game Night: player profiles.
   Optional. Anyone can make a profile (a name, an emoji and a 4-digit PIN, or a code sent
   by email or text), and the games save the results of everyone who plays as their profile. This file is
   the hub's side: signing in, a profile page with stats for every game, leaderboards, and
   comparing two players.

   The data lives in Supabase (see profiles/setup.sql in this repo). The page only ever calls the
   database's gn_* functions with the public key; the functions check PINs and sign-ins
   themselves.

   Signed in, the hub hands the profile to a game in the address it opens (#gnp=...). The game
   keeps it on that phone, and its join screen offers "Play as <you>" next to Guest. */

(function () {
  'use strict';

  var CFG = window.GN_PROFILES || {};
  var ON = !!(CFG.url && CFG.key);
  var GAMES = window.GAMES || [];
  var HUB = location.origin + location.pathname;
  var KEY = 'gn-me';
  var EMOJI = ['🦊', '🐻', '🐼', '🐸', '🐙', '🦄', '🐯', '🦁', '🐵', '🐧', '🦉', '🐢', '🦖', '🐝', '🐳', '🦩',
    '🍕', '🌮', '🍩', '🎸', '🎲', '👾', '🚀', '🌈', '🔥', '⭐', '👑', '💎', '🌵', '🍄', '🎯', '🧠'];

  /* What each game saves, and how the hub shows it. agg: 'total' adds every game up, 'best' keeps
     the best single game. fmt: 'money' shows $1,200, 'sec' shows 0.8 s. lower: smaller is better. */
  var STATS = {
    feud: [{ k: 'points', label: 'Points won for the family', agg: 'total' }, { k: 'tops', label: 'Top answers', agg: 'total' }, { k: 'fastest', label: 'Fastest buzz', agg: 'best', fmt: 'sec', lower: true }],
    jeopardy: [{ k: 'money', label: 'Total winnings', agg: 'total', fmt: 'money' }, { k: 'money', label: 'Best game', agg: 'best', fmt: 'money' }, { k: 'right', label: 'Right answers', agg: 'total' }, { k: 'dd', label: 'Daily Doubles found', agg: 'total' }, { k: 'fastest', label: 'Fastest buzz', agg: 'best', fmt: 'sec', lower: true }],
    wheel: [{ k: 'cash', label: 'Total winnings', agg: 'total', fmt: 'money' }, { k: 'cash', label: 'Best game', agg: 'best', fmt: 'money' }, { k: 'solves', label: 'Puzzles solved', agg: 'total' }, { k: 'bankrupts', label: 'Bankrupts', agg: 'total' }],
    monopoly: [{ k: 'net_worth', label: 'Best net worth', agg: 'best', fmt: 'money' }, { k: 'rent', label: 'Rent collected', agg: 'total', fmt: 'money' }, { k: 'bought', label: 'Properties bought', agg: 'total' }, { k: 'bankrupt', label: 'Bankruptcies', agg: 'total' }],
    clue: [{ k: 'solved', label: 'Cases solved', agg: 'total' }, { k: 'wrong_accusation', label: 'Wrong accusations', agg: 'total' }, { k: 'suggestions', label: 'Suggestions made', agg: 'total' }],
    legendary: [{ k: 'fights', label: 'Fights won', agg: 'total' }, { k: 'bosses', label: 'Bosses beaten', agg: 'total' }, { k: 'right', label: 'Right answers', agg: 'total' }, { k: 'damage', label: 'Damage dealt', agg: 'total' }],
    bingo: [{ k: 'bingos', label: 'Bingos', agg: 'total' }, { k: 'falses', label: 'False alarms', agg: 'total' }, { k: 'fastest', label: 'Fastest bingo', agg: 'best', fmt: 'sec', lower: true }],
    settlers: [{ k: 'points', label: 'Best score', agg: 'best' }, { k: 'trades', label: 'Trades made', agg: 'total' }, { k: 'stole', label: 'Cards stolen', agg: 'total' }],
    names: [{ k: 'points', label: 'Points as clue-giver', agg: 'total' }, { k: 'cards', label: 'Cards guessed', agg: 'total' }, { k: 'streak', label: 'Best turn', agg: 'best' }],
    frequency: [{ k: 'bullseyes', label: 'Bullseyes', agg: 'total' }, { k: 'points', label: 'Points scored', agg: 'total' }, { k: 'coop', label: 'Best co-op score', agg: 'best' }],
    faux: [{ k: 'escapes', label: 'Escapes as the Chameleon', agg: 'total' }, { k: 'caught', label: 'Chameleons caught', agg: 'total' }, { k: 'points', label: 'Best score', agg: 'best' }],
    spill: [{ k: 'spills', label: 'Questions answered', agg: 'total' }, { k: 'sips', label: 'Sips taken', agg: 'total' }, { k: 'dares', label: 'Dares done', agg: 'total' }, { k: 'chickens', label: 'Chickened out', agg: 'total' }],
    row: [{ k: 'lines', label: 'Rows made', agg: 'total' }, { k: 'chips', label: 'Chips played', agg: 'total' }, { k: 'blocks', label: 'Rows blocked', agg: 'total' }],
    firstsight: [{ k: 'answered', label: 'Cards answered', agg: 'total' }, { k: 'right', label: 'Snap judgments right', agg: 'total' }, { k: 'spicy', label: 'Nights with Late Shift', agg: 'total' }],
    clippings: [{ k: 'tops', label: 'Rounds won', agg: 'total' }, { k: 'votes', label: 'Votes received', agg: 'total' }, { k: 'points', label: 'Best score', agg: 'best' }],
    deepend: [{ k: 'hearts', label: 'Hearts for answers', agg: 'total' }, { k: 'deep', label: 'Deep End cards taken', agg: 'total' }, { k: 'reads', label: 'Mind reads', agg: 'total' }, { k: 'spicy', label: 'Nights with the Spicy pack', agg: 'total' }],
    friendship: [{ k: 'endless', label: 'Best Endless run (sectors)', agg: 'best' }, { k: 'sectors', label: 'Sectors cleared', agg: 'total' }, { k: 'done', label: 'Orders carried out', agg: 'total' }],
    fire: [{ k: 'hits', label: 'Hits', agg: 'total' }, { k: 'sinks', label: 'Ships sunk', agg: 'total' }, { k: 'streak', label: 'Longest hit streak', agg: 'best' }],
    frenemy: [{ k: 'snake', label: 'Games as the Snake', agg: 'total' }, { k: 'frenemy', label: 'Games on the Frenemy side', agg: 'total' }, { k: 'good', label: 'Good Vibes plans passed', agg: 'total' }, { k: 'drama', label: 'Drama plans passed', agg: 'total' }],
    tilemates: [{ k: 'tiles', label: 'Tiles played', agg: 'total' }, { k: 'best', label: 'Most tiles in one turn', agg: 'best' }, { k: 'rebuilds', label: 'Table rebuilds', agg: 'total' }],
    takeover: [{ k: 'captures', label: 'Territories taken', agg: 'total' }, { k: 'knocked', label: 'Empires knocked out', agg: 'total' }, { k: 'most', label: 'Most territories held', agg: 'best' }],
    letters: [{ k: 'points', label: 'Points scored', agg: 'total' }, { k: 'best', label: 'Best single word', agg: 'best' }, { k: 'sweeps', label: 'Clean Sweeps', agg: 'total' }, { k: 'score', label: 'Best final score', agg: 'best' }],
    fiveofafriend: [{ k: 'total', label: 'Best score', agg: 'best' }, { k: 'fives', label: 'Five of a Friends rolled', agg: 'total' }, { k: 'bonus', label: 'Top-half bonuses', agg: 'total' }, { k: 'best', label: 'Best single turn', agg: 'best' }],
    friendcode: [{ k: 'found', label: 'Friends found', agg: 'total' }, { k: 'clues', label: 'Clues given', agg: 'total' }, { k: 'best_clue', label: 'Best clue (friends found)', agg: 'best' }, { k: 'frenemy', label: 'Frenemies tapped', agg: 'total' }],
    friendfrenzy: [{ k: 'crowns', label: 'Crowns', agg: 'total' }, { k: 'coins', label: 'Best coin haul', agg: 'best' }, { k: 'mgwins', label: 'Minigames won', agg: 'total' }],
    friendswild: [{ k: 'points', label: 'Best round haul', agg: 'best' }, { k: 'dealt', label: 'Cards made others draw', agg: 'total' }, { k: 'catches', label: 'Caught not calling WILD!', agg: 'total' }, { k: 'wilds', label: 'Wilds played', agg: 'total' }],
    allin: [{ k: 'pots', label: 'Pots won', agg: 'total' }, { k: 'hands', label: 'Hands played', agg: 'total' }, { k: 'biggest', label: 'Biggest pot won', agg: 'best' }, { k: 'net', label: 'Best cash game (chips)', agg: 'best' }],
    sketchy: [{ k: 'points', label: 'Points scored', agg: 'total' }, { k: 'guessed', label: 'Drawings guessed', agg: 'total' }, { k: 'drawn', label: 'Drawings others got', agg: 'total' }, { k: 'fastest', label: 'Fastest guess', agg: 'best', fmt: 'sec', lower: true }],
    whosyourfriend: [{ k: 'right', label: 'People guessed right', agg: 'total' }, { k: 'questions', label: 'Questions asked', agg: 'total' }, { k: 'rounds', label: 'Rounds won', agg: 'total' }],
    scramble: [{ k: 'points', label: 'Points scored', agg: 'total' }, { k: 'words', label: 'Words found', agg: 'total' }, { k: 'longest', label: 'Longest word (letters)', agg: 'best' }, { k: 'best', label: 'Best round', agg: 'best' }],
    life: [{ k: 'worth', label: 'Best net worth', agg: 'best', fmt: 'money' }, { k: 'moments', label: 'Life Moments', agg: 'total' }, { k: 'family', label: 'Family members', agg: 'total' }, { k: 'paydays', label: 'Paydays', agg: 'total' }],
    friendzone: [{ k: 'got', label: 'Cards got as clue-giver', agg: 'total' }, { k: 'best', label: 'Best single turn', agg: 'best' }, { k: 'buzzes', label: 'Buzzes on the other team', agg: 'total' }],
    friendentity: [{ k: 'solved', label: 'Identities figured out', agg: 'total' }, { k: 'firsts', label: 'First to figure it out', agg: 'total' }]
  };
  // Games with nobody winning: their stats are just for fun.
  var FUN = { spill: true, firstsight: true, deepend: true };
  // How each game's stats id maps to the hub's box (most are the same word). Friendly Fire's server
  // saves its results as 'fire'.
  var GAME_OF = { fire: 'friendlyfire' };

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gameFor(id) {
    var want = GAME_OF[id] || id;
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === want || GAMES[i].stats === id) return GAMES[i];
    return null;
  }
  function gameName(id) { var g = gameFor(id); return g ? (g.box || g.name) : id; }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function fmt(v, f) {
    if (v == null || v === '') return '–';
    if (f === 'money') return (v < 0 ? '−$' : '$') + num(Math.abs(Math.round(v)));
    if (f === 'sec') return Number(v).toFixed(2).replace(/0$/, '') + ' s';
    return num(v);
  }
  function pct(w, n) { return n ? Math.round(100 * w / n) + '%' : '–'; }
  function ago(t) {
    if (!t) return '';
    var d = (Date.now() - new Date(t).getTime()) / 1000;
    if (d < 90) return 'just now';
    if (d < 3600) return Math.round(d / 60) + ' min ago';
    if (d < 86400) return Math.round(d / 3600) + ' h ago';
    if (d < 86400 * 30) { var n = Math.round(d / 86400); return n === 1 ? 'yesterday' : n + ' days ago'; }
    return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  // A player's picture: their photo when they have one, else their emoji.
  function face(p, big) {
    p = p || {};
    return '<span class="plface' + (big ? ' big' : '') + '" aria-hidden="true">' +
      (p.photo ? '<img src="' + esc(p.photo) + '" alt="">' : esc(p.emoji || '🙂')) + '</span>';
  }
  function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  /* ------------------------------------------------------------- the database */

  function rpc(name, args, jwt) {
    if (!ON) return Promise.reject(new Error('Profiles aren’t switched on yet.'));
    var h = { 'content-type': 'application/json', apikey: CFG.key };
    if (jwt) h.authorization = 'Bearer ' + jwt;
    return fetch(CFG.url + '/rest/v1/rpc/' + name, { method: 'POST', headers: h, body: JSON.stringify(args || {}) })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok) throw new Error((j && (j.message || j.error_description || j.error)) || 'Couldn’t reach the profiles. Try again.');
          if (j && j.error) throw new Error(j.error);
          return j;
        });
      }, function () { throw new Error('Couldn’t reach the profiles. Check the connection and try again.'); });
  }

  /* ------------------------------------------------------------ who's signed in */

  function me() { try { var m = JSON.parse(localStorage.getItem(KEY) || 'null'); return m && m.token && m.profile ? m : null; } catch (e) { return null; } }
  function setMe(m) { try { if (m) localStorage.setItem(KEY, JSON.stringify(m)); else localStorage.removeItem(KEY); } catch (e) { /* private mode */ } badge(); }

  window.GNPHub = {
    me: me,
    // The address of a game page, with the signed-in profile riding along (only for game pages).
    link: function (url, use) {
      var m = me();
      if (!m || !gameAt(url)) return url;
      var p = { token: m.token, name: m.profile.name, emoji: m.profile.emoji };
      if (use) p.use = 1;
      return url + (url.indexOf('#') >= 0 ? '&' : '#') + 'gnp=' + b64(JSON.stringify(p));
    }
  };
  function gameAt(url) {
    try { var o = new URL(url, location.href).origin; } catch (e) { return null; }
    for (var i = 0; i < GAMES.length; i++) { try { if (new URL(GAMES[i].url).origin === o) return GAMES[i]; } catch (e) { /* bad entry */ } }
    return null;
  }

  /* ---------------------------------------------------------------- the page */

  var dlg = $('players'), body = $('pl-body'), tabs = $('pl-tabs');
  if (!dlg) return;
  var view = { tab: 'me' }, back = null, pendingAuth = null, done = '';
  var CONNECTED = 'That’s connected. If you forget your PIN, tap “Forgot your PIN?” and we’ll send you a code.';

  function badge() {
    var b = $('players-open'); if (!b) return;
    var m = me();
    b.hidden = !ON;
    b.innerHTML = m ? face(m.profile) + esc(m.profile.name) : 'Player profiles';
    b.setAttribute('aria-label', m ? 'Your profile: ' + m.profile.name : 'Player profiles');
  }

  function show(tab, extra) {
    view = Object.assign({ tab: tab }, extra || {});
    var ts = tabs.querySelectorAll('button');
    for (var i = 0; i < ts.length; i++) ts[i].setAttribute('aria-selected', String(ts[i].getAttribute('data-tab') === (tab === 'player' ? 'everyone' : tab)));
    if (!dlg.open) { var others = document.querySelectorAll('dialog[open]'); for (var j = 0; j < others.length; j++) others[j].close(); dlg.showModal(); }
    draw();
  }
  function say(html) { body.innerHTML = html; }
  function loading(what) { say('<p class="plwait" role="status">' + esc(what || 'Loading…') + '</p>'); }
  function oops(e, retry) {
    say('<p class="plerr" role="alert">' + esc(e && e.message || 'Something went wrong.') + '</p>' + (retry ? '<button class="btn" type="button" data-do="retry">Try again</button>' : ''));
    var b = body.querySelector('[data-do="retry"]'); if (b) b.onclick = retry;
  }

  function draw() {
    if (!ON) return say('<p class="plnote">Player profiles aren’t switched on yet.</p>');
    if (view.tab === 'me') return drawMe();
    if (view.tab === 'everyone') return drawEveryone();
    if (view.tab === 'player') return drawPlayer(view.id);
    if (view.tab === 'leaders') return drawLeaders(view.game || 'all');
    if (view.tab === 'compare') return drawCompare(view.a, view.b);
  }

  /* ---- me: sign in, make a profile, or your own page */

  function backBox() {
    if (!back) return '';
    var g = gameAt(back);
    return '<div class="plback"><p>Signed in. Head back to ' + esc(g ? (g.box || g.name) : 'the game') + ' and pick your profile on the join screen.</p>' +
      '<a class="btn main" id="pl-back" href="' + esc(window.GNPHub.link(back, true)) + '">Back to ' + esc(g ? (g.box || g.name) : 'the game') + '</a></div>';
  }

  function drawMe() {
    var m = me(), w = waiting();
    if (w && !pendingAuth && (w.how === 'link') === !!m) return drawCode();
    if (m) {
      loading('Loading your stats…');
      return Promise.all([rpc('gn_profile', { p_id: m.profile.id }), ways()]).then(function (got) {
        var d = got[0];
        if (view.tab !== 'me') return;
        var ok = done ? '<p class="plok" role="status">' + esc(done) + '</p>' : '';
        done = '';
        // Without an email or phone there's no way to check who's asking for a new PIN.
        if (!m.profile.has_login) ok += '<div class="plback" id="pl-nudge"><p>Forget your PIN and there’s no way back in yet. Add an ' + wayName() + ' so you can reset it.</p><button class="btn main" type="button" data-do="link">Set up PIN reset</button></div>';
        say(ok + backBox() + playerHtml(d, true) +
          '<div class="placts">' +
          '<button class="btn" type="button" data-do="edit">Change name, picture or PIN</button>' +
          (m.profile.has_login ? '<button class="btn" type="button" data-do="link">Change how I reset my PIN</button>' : '') +
          '<button class="btn" type="button" data-do="out">Sign out on this device</button>' +
          '<button class="btn danger" type="button" data-do="delete">Delete my profile</button></div>');
        wirePlayer();
        body.querySelector('[data-do="edit"]').onclick = drawEdit;
        var l = body.querySelector('[data-do="link"]'); if (l) l.onclick = function () { drawLogin('link'); };
        body.querySelector('[data-do="out"]').onclick = function () { rpc('gn_logout', { p_token: m.token }).catch(function () {}); setMe(null); back = null; draw(); };
        body.querySelector('[data-do="delete"]').onclick = drawDelete;
      }, function (e) { oops(e, drawMe); });
    }
    if (pendingAuth && pendingAuth.link) return drawLinkSignIn();
    if (pendingAuth && pendingAuth.needs) return drawNewFromLogin();
    drawSignIn(view.mode || 'new');
  }

  function emojiPicker(sel) {
    return '<div class="plemoji" role="radiogroup" aria-label="Pick an emoji">' + EMOJI.map(function (e) {
      return '<button type="button" role="radio" aria-checked="' + (e === sel) + '" data-e="' + e + '">' + e + '</button>';
    }).join('') + '</div>';
  }
  // The picture part of a form. st = { emoji, photo, changed }: the forms read it when saving.
  function pictureField(st) {
    return '<div class="plfield">Picture' +
      '<div class="plpic"><span id="pl-prev">' + face(st, true) + '</span><div class="plpicacts">' +
      '<label class="btn plphoto" tabindex="0"><span id="pl-photo-say">' + (st.photo ? 'Change photo' : 'Use a photo') + '</span>' +
      '<input type="file" id="pl-file" accept="image/*" hidden></label>' +
      '<button type="button" class="btn" id="pl-nophoto"' + (st.photo ? '' : ' hidden') + '>Remove photo</button></div></div>' +
      '<p class="plsmall" id="pl-pic-note"></p>' +
      emojiPicker(st.emoji) +
      '<label class="plany">Or type any emoji<input id="pl-anyemoji" maxlength="16" autocomplete="off" autocapitalize="off" placeholder="😎"' +
      (EMOJI.indexOf(st.emoji) < 0 ? ' value="' + esc(st.emoji) + '"' : '') + '></label></div>';
  }
  function firstEmoji(t) {
    t = String(t || '').trim();
    if (!t || /[A-Za-z0-9<>"]/.test(t)) return '';
    if (window.Intl && Intl.Segmenter) { var it = new Intl.Segmenter().segment(t)[Symbol.iterator]().next(); if (!it.done) t = it.value.segment; }
    return /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(t) ? t : '';
  }
  // A photo, cropped square and shrunk to 128 px on the phone, so it stays tiny (a few KB).
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      if (!file || (file.type && !/^image\//.test(file.type))) return reject(new Error('That isn’t a picture. Try a photo.'));
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var S = 128, c = document.createElement('canvas'), w = im.naturalWidth, h = im.naturalHeight, side = Math.min(w, h);
        c.width = c.height = S;
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
        g.drawImage(im, (w - side) / 2, (h - side) / 2, side, side, 0, 0, S, S);
        URL.revokeObjectURL(u);
        var q = 0.82, d;
        do {
          d = c.toDataURL('image/webp', q);
          if (d.indexOf('data:image/webp') !== 0) d = c.toDataURL('image/jpeg', q);
          q -= 0.15;
        } while (d.length > 28000 && q > 0.2);
        if (d.length > 30000) return reject(new Error('That picture is too big. Try another one.'));
        resolve(d);
      };
      im.onerror = function () { URL.revokeObjectURL(u); reject(new Error('This phone couldn’t open that picture. Try a JPEG or PNG.')); };
      im.src = u;
    });
  }
  function wirePicture(st) {
    var prev = $('pl-prev'), any = $('pl-anyemoji'), file = $('pl-file'), none = $('pl-nophoto'), bs = body.querySelectorAll('.plemoji button');
    function paint() {
      prev.innerHTML = face(st, true);
      $('pl-photo-say').textContent = st.photo ? 'Change photo' : 'Use a photo';
      none.hidden = !st.photo;
      $('pl-pic-note').textContent = st.photo ? 'Your photo shows on the hub. In the games you show up as your emoji.' : 'Pick an emoji, type any emoji you like, or use a photo.';
    }
    function mark(e) { for (var j = 0; j < bs.length; j++) bs[j].setAttribute('aria-checked', String(bs[j].getAttribute('data-e') === e)); }
    for (var i = 0; i < bs.length; i++) bs[i].onclick = function () { st.emoji = this.getAttribute('data-e'); any.value = ''; mark(st.emoji); formErr(''); paint(); };
    any.oninput = function () {
      if (!any.value.trim()) return;
      var e = firstEmoji(any.value);
      if (!e) return formErr('Only an emoji goes in that box.');
      formErr(''); st.emoji = e; mark(e); paint();
    };
    file.onchange = function () {
      var f = file.files && file.files[0]; file.value = '';
      if (!f) return;
      formErr(''); $('pl-photo-say').textContent = 'Shrinking it…';
      shrink(f).then(function (d) { st.photo = d; st.changed = true; paint(); }, function (e) { paint(); formErr(e.message); });
    };
    file.parentNode.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); file.click(); } };
    none.onclick = function () { st.photo = null; st.changed = true; paint(); };
    paint();
  }
  // After saving the rest, save the photo too if it changed.
  function savePhoto(token, st, profile) {
    if (!st.changed) return Promise.resolve(profile);
    return rpc('gn_set_photo', { p_token: token, p_photo: st.photo || '' }).then(function (r) { st.changed = false; return r.profile; });
  }
  function pinField(id, label, optional) {
    return '<label class="plfield">' + label + '<input id="' + id + '" class="plpin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"' + (optional ? ' placeholder="Leave blank to keep it"' : ' placeholder="••••"') + '></label>';
  }
  function busy(form, on) { var b = form.querySelector('button[type="submit"]'); if (b) { b.disabled = on; b.classList.toggle('busy', on); } }
  function formErr(t) { var e = $('pl-err'); if (e) e.textContent = t || ''; }

  function drawSignIn(mode) {
    view.mode = mode;
    var pic = { emoji: EMOJI[Math.floor(Math.random() * EMOJI.length)], photo: null };
    var seg = '<div class="plseg" role="tablist">' +
      '<button type="button" role="tab" data-m="new" aria-selected="' + (mode === 'new') + '">New profile</button>' +
      '<button type="button" role="tab" data-m="pin" aria-selected="' + (mode === 'pin') + '">Sign in</button>' +
      '<button type="button" role="tab" data-m="email" aria-selected="' + (mode === 'email') + '">' + (CFG.google ? 'Email or Google' : 'Use a code') + '</button></div>';
    var intro = '<p class="plnote">' + (back ? 'Sign in, then head back to your game to play as yourself.' : 'Track your wins in every game and see how you stack up. Totally optional: you can always play as a guest.') + '</p>';
    var form;
    if (mode === 'new') {
      form = '<form id="pl-form" class="plform" autocomplete="off">' +
        '<label class="plfield">Name<input id="pl-name" maxlength="16" autocapitalize="words" placeholder="What friends call you"></label>' +
        pictureField(pic) +
        pinField('pl-pin', 'Pick a 4-digit PIN') +
        '<p class="plsmall">The PIN lets you sign in on another phone. Names are unique, so you can find each other.</p>' +
        '<p class="plerr" id="pl-err" role="alert"></p>' +
        '<button class="btn main" type="submit">Make my profile</button></form>';
    } else if (mode === 'pin') {
      form = '<form id="pl-form" class="plform" autocomplete="off">' +
        '<label class="plfield">Name<input id="pl-name" maxlength="16" autocapitalize="words" placeholder="Your profile name"></label>' +
        pinField('pl-pin', 'PIN') +
        '<p class="plerr" id="pl-err" role="alert"></p>' +
        '<button class="btn main" type="submit">Sign in</button>' +
        '<button class="pllink" type="button" id="pl-forgot">Forgot your PIN?</button></form>';
    } else {
      form = loginForm('signin');
    }
    say(intro + seg + form);
    var ss = body.querySelectorAll('.plseg button');
    for (var i = 0; i < ss.length; i++) ss[i].onclick = function () { drawSignIn(this.getAttribute('data-m')); };
    if (mode === 'email') return wireLogin('signin');
    if (mode === 'pin') $('pl-forgot').onclick = function () { drawLogin('reset'); };
    if (mode === 'new') wirePicture(pic);
    var f = $('pl-form');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var name = $('pl-name').value.trim(), pin = $('pl-pin').value.trim();
      if (!name) return formErr('Type a name first.');
      if (!/^[0-9]{4}$/.test(pin)) return formErr('The PIN is 4 numbers.');
      busy(f, true); formErr('');
      (mode === 'new' ? rpc('gn_create', { p_name: name, p_emoji: pic.emoji, p_pin: pin }) : rpc('gn_login', { p_name: name, p_pin: pin }))
        .then(function (r) {
          setMe({ token: r.token, profile: r.profile });
          return savePhoto(r.token, pic, r.profile).then(function (p) { setMe({ token: r.token, profile: p }); }, function () { /* the profile is made; the photo can be added later */ });
        }).then(function () { draw(); }, function (e) { busy(f, false); formErr(e.message); });
    };
    setTimeout(function () { var n = $('pl-name'); if (n && !('ontouchstart' in window)) n.focus(); }, 30);
  }

  /* ---- codes by email or text: signing in, connecting an email or phone, and a forgotten PIN.
     The code is typed here instead of opening a link, so it works in the home-screen app too.
     A step waiting for its code is remembered for an hour: an iPhone can restart the app while
     you're off reading the message. */

  var WAIT = 'gn-code';
  function waiting() {
    try { var w = JSON.parse(localStorage.getItem(WAIT) || 'null'); if (w && w.to && Date.now() - w.at < 3600e3) return w; localStorage.removeItem(WAIT); } catch (e) { /* private mode */ }
    return null;
  }
  function setWaiting(w) { try { if (w) localStorage.setItem(WAIT, JSON.stringify(w)); else localStorage.removeItem(WAIT); } catch (e) { /* private mode */ } }

  // Texts show up as a choice by themselves once a text service is switched on in Supabase.
  var texts = false, asked = null;
  function ways() {
    if (!asked) asked = fetch(CFG.url + '/auth/v1/settings', { headers: { apikey: CFG.key } })
      .then(function (r) { return r.json(); }).then(function (j) { texts = !!(j && j.external && j.external.phone); }, function () { asked = null; });
    return asked;
  }
  function wayName() { return texts ? 'email or phone number' : 'email'; }

  // What was typed: { email } or { phone: '+1...' }, or null. Ten digits means a US number.
  function contact(t) {
    t = String(t || '').trim();
    if (/^\S+@\S+\.\S+$/.test(t)) return { email: t.toLowerCase() };
    if (!texts || /[^0-9+().\s-]/.test(t)) return null;
    var d = t.replace(/\D/g, '');
    if (t.charAt(0) === '+') return d.length >= 8 && d.length <= 15 ? { phone: '+' + d } : null;
    if (d.length === 10) return { phone: '+1' + d };
    return d.length === 11 && d.charAt(0) === '1' ? { phone: '+' + d } : null;
  }
  function authErr(j, to, how) {
    var c = String(j.error_code || j.code || ''), t = String(j.msg || j.message || j.error_description || ''), kind = to.phone ? 'phone number' : 'email';
    if (how === 'reset' && (c === 'otp_disabled' || c === 'user_not_found' || /signups not allowed/i.test(t))) return 'No profile uses that ' + kind + '. Check the spelling, or see below.';
    if (c === 'otp_expired' || /expired|invalid.*token|token.*invalid/i.test(t)) return 'That code isn’t right, or it ran out. Check it, or send a new one.';
    if (/rate_limit/.test(c) || /security purposes|rate limit/i.test(t)) return 'Too many codes for now. Wait a minute, then try again.';
    if (c === 'email_address_not_authorized' || c === 'phone_provider_disabled' || c === 'sms_send_failed' || /not authorized|error sending|unsupported phone provider/i.test(t)) return 'Game Night couldn’t send to that ' + kind + '. Tell whoever runs it.';
    return t || 'That didn’t work. Try again in a minute.';
  }
  function auth(path, data, to, how) {
    return fetch(CFG.url + '/auth/v1/' + path, { method: 'POST', headers: { 'content-type': 'application/json', apikey: CFG.key }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(authErr(j || {}, to, how)); return j; }); },
        function () { throw new Error('Couldn’t reach the profiles. Check the connection and try again.'); });
  }
  // Only signing in and connecting may start a new login; a reset has to match one that exists.
  function sendCode(to, how) { return auth('otp', Object.assign({ create_user: how !== 'reset' }, to), to, how); }
  function checkCode(to, code, how) {
    return auth('verify', Object.assign({ token: code, type: to.phone ? 'sms' : 'email' }, to), to, how)
      .then(function (j) { if (!j.access_token) throw new Error('That didn’t work. Send a new code.'); return j.access_token; });
  }

  // Step 1: where to send it. how: 'signin', 'link' or 'reset'.
  function loginForm(how) {
    var note = how === 'link' ? '<p class="plnote">If you forget your PIN, we’ll send a code here so you can pick a new one. You can sign in with it too. Nobody else sees it, and your PIN keeps working.</p>'
      : how === 'reset' ? '<h3 class="plh">Forgot your PIN?</h3><p class="plnote">Type the <span class="plway">' + wayName() + '</span> on your profile. We’ll send you a code, then you pick a new PIN.</p>'
      : '<p class="plsmall">We’ll send you a code to type here. If you don’t have a profile yet, you’ll pick a name next.</p>';
    return '<form id="pl-form" class="plform" autocomplete="on">' + note +
      '<label class="plfield"><span class="plway plcap">' + wayName() + '</span><input id="pl-to" type="text" autocomplete="email" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="120"></label>' +
      '<p class="plsmall" id="pl-rates"' + (texts ? '' : ' hidden') + '>If you use a phone number, we’ll text you one code. Message and data rates may apply.</p>' +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn main" type="submit">Send me a code</button>' +
      (CFG.google && how !== 'reset' ? '<div class="plor">or</div><button class="btn plgoogle" type="button" id="pl-google"><span aria-hidden="true">G</span> Continue with Google</button>' : '') +
      (how !== 'signin' ? '<button class="btn" type="button" id="pl-cancel">Cancel</button>' : '') +
      (how === 'reset' ? '<p class="plsmall">Never added one? If a phone is still signed in to your profile, open Player profiles there and tap “Change name, picture or PIN”. Otherwise, ask whoever runs Game Night.</p>' : '') +
      '</form>';
  }
  function wireLogin(how) {
    var f = $('pl-form'), linking = how === 'link';
    try { if (linking) sessionStorage.setItem('gn-link', '1'); else sessionStorage.removeItem('gn-link'); if (back) sessionStorage.setItem('gn-back', back); } catch (e) { /* private mode */ }
    ways().then(function () {
      if (!f.isConnected) return;
      var ws = f.querySelectorAll('.plway'); for (var i = 0; i < ws.length; i++) ws[i].textContent = wayName();
      $('pl-rates').hidden = !texts;
    });
    f.onsubmit = function (ev) {
      ev.preventDefault();
      busy(f, true); formErr('');
      ways().then(function () {
        var to = contact($('pl-to').value);
        if (!to) throw new Error('Type your ' + wayName() + '.');
        return sendCode(to, how).then(function () { setWaiting({ to: to, how: how, at: Date.now() }); if (f.isConnected) drawCode(); });
      }).catch(function (e) { busy(f, false); formErr(e.message); });
    };
    var g = $('pl-google');
    if (g) g.onclick = function () { location.assign(CFG.url + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(HUB + (linking ? '?gnlink=1' : ''))); };
    var c = $('pl-cancel'); if (c) c.onclick = function () { try { sessionStorage.removeItem('gn-link'); } catch (e) { /* */ } draw(); };
  }
  function drawLogin(how) { say(loginForm(how)); wireLogin(how); }

  // Step 2: type the code (and the new PIN, for a reset).
  function drawCode() {
    var w = waiting(); if (!w) return draw();
    var how = w.how, to = w.to, jwt = null;
    say('<form id="pl-form" class="plform" autocomplete="off"><h3 class="plh">' + (to.phone ? 'Check your texts' : 'Check your email') + '</h3>' +
      '<p class="plnote">We sent a code to <b>' + esc(to.phone || to.email) + '</b>.' + (to.phone ? '' : ' If it isn’t there in a minute, look in spam.') + '</p>' +
      '<label class="plfield">Code<input id="pl-code" class="plcode" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="10" autocomplete="one-time-code"></label>' +
      (how === 'reset' ? pinField('pl-pin', 'Pick a new 4-digit PIN') : '') +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn main" type="submit">' + (how === 'reset' ? 'Save my new PIN' : how === 'link' ? 'Connect it' : 'Sign in') + '</button>' +
      '<button class="btn" type="button" id="pl-again">Send a new code</button>' +
      '<button class="btn" type="button" id="pl-cancel">Cancel</button></form>');
    $('pl-cancel').onclick = function () { setWaiting(null); draw(); };
    $('pl-again').onclick = function () {
      var b = this; b.disabled = true; formErr('');
      sendCode(to, how).then(function () { jwt = null; setWaiting({ to: to, how: how, at: Date.now() }); b.textContent = 'New code sent'; }, function (e) { formErr(e.message); })
        .then(function () { setTimeout(function () { b.disabled = false; b.textContent = 'Send a new code'; }, 5000); });
    };
    var f = $('pl-form');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var code = $('pl-code').value.replace(/\D/g, ''), pin = how === 'reset' ? $('pl-pin').value.trim() : '', m = me();
      if (code.length < 6) return formErr('Type the code we sent you.');
      if (how === 'reset' && !/^[0-9]{4}$/.test(pin)) return formErr('The PIN is 4 numbers.');
      busy(f, true); formErr('');
      // A code works once, so if a later step fails, trying again reuses the sign-in it gave.
      (jwt ? Promise.resolve(jwt) : checkCode(to, code, how)).then(function (t) {
        jwt = t;
        if (how === 'reset') return rpc('gn_reset_pin', { p_pin: pin }, jwt).then(function (r) { setMe({ token: r.token, profile: r.profile }); done = 'Your new PIN is saved, and you’re signed in.'; });
        if (how === 'link' && m) return rpc('gn_link_auth', { p_token: m.token }, jwt).then(function (r) { setMe({ token: m.token, profile: r.profile }); done = CONNECTED; });
        if (how === 'link') { pendingAuth = { jwt: jwt, link: true }; return; }
        return rpc('gn_auth_session', {}, jwt).then(function (r) {
          if (r.needs) pendingAuth = { jwt: jwt, needs: true }; else setMe({ token: r.token, profile: r.profile });
        });
      }).then(function () { setWaiting(null); if (f.isConnected) draw(); }, function (e) { busy(f, false); formErr(e.message); });
    };
  }

  // Signed in with email/Google for the first time: pick a name and emoji.
  function drawNewFromLogin() {
    var pic = { emoji: EMOJI[Math.floor(Math.random() * EMOJI.length)], photo: null };
    say('<p class="plnote">You’re signed in. Last step: pick the name and emoji your friends will see.</p>' +
      '<form id="pl-form" class="plform" autocomplete="off">' +
      '<label class="plfield">Name<input id="pl-name" maxlength="16" autocapitalize="words" placeholder="What friends call you"></label>' +
      pictureField(pic) +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn main" type="submit">Make my profile</button>' +
      '<button class="btn" type="button" id="pl-have">I already have a profile</button>' +
      '<button class="btn" type="button" id="pl-cancel">Cancel</button></form>');
    wirePicture(pic);
    $('pl-have').onclick = function () { pendingAuth.link = true; draw(); };
    $('pl-cancel').onclick = function () { pendingAuth = null; draw(); };
    var f = $('pl-form');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var name = $('pl-name').value.trim();
      if (!name) return formErr('Type a name first.');
      busy(f, true); formErr('');
      rpc('gn_auth_session', { p_name: name, p_emoji: pic.emoji }, pendingAuth.jwt).then(function (r) {
        pendingAuth = null; setMe({ token: r.token, profile: r.profile });
        return savePhoto(r.token, pic, r.profile).then(function (p) { setMe({ token: r.token, profile: p }); }, function () { /* add it later */ });
      }).then(function () { draw(); }, function (e) { busy(f, false); formErr(e.message); });
    };
  }

  // Back from an email link (or Google) to connect it, in a browser where the profile isn't signed
  // in (the link opened in Safari while the app is on the home screen, or in another tab):
  // sign in with the PIN here, then the login gets connected.
  function drawLinkSignIn() {
    say('<p class="plnote">Almost done. Sign in to your profile with its PIN, and this login gets connected to it.</p>' +
      '<form id="pl-form" class="plform" autocomplete="off">' +
      '<label class="plfield">Name<input id="pl-name" maxlength="16" autocapitalize="words" placeholder="Your profile name"></label>' +
      pinField('pl-pin', 'PIN') +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn main" type="submit">Connect it</button>' +
      '<button class="btn" type="button" id="pl-cancel">Cancel</button></form>');
    $('pl-cancel').onclick = function () { pendingAuth = null; draw(); };
    var f = $('pl-form');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var name = $('pl-name').value.trim(), pin = $('pl-pin').value.trim();
      if (!name) return formErr('Type your profile name.');
      if (!/^[0-9]{4}$/.test(pin)) return formErr('The PIN is 4 numbers.');
      busy(f, true); formErr('');
      rpc('gn_login', { p_name: name, p_pin: pin }).then(function (r) {
        setMe({ token: r.token, profile: r.profile });
        return rpc('gn_link_auth', { p_token: r.token }, pendingAuth.jwt).then(function (l) {
          pendingAuth = null; setMe({ token: r.token, profile: l.profile }); done = CONNECTED; draw();
        });
      }).catch(function (e) { busy(f, false); formErr(e.message); });
    };
  }

  function drawEdit() {
    var m = me(), pic = { emoji: m.profile.emoji, photo: m.profile.photo || null };
    say('<form id="pl-form" class="plform" autocomplete="off"><h3 class="plh">Change your profile</h3>' +
      '<label class="plfield">Name<input id="pl-name" maxlength="16" value="' + esc(m.profile.name) + '"></label>' +
      pictureField(pic) +
      pinField('pl-pin', m.profile.has_pin ? 'New PIN' : 'Add a PIN', true) +
      '<p class="plsmall">Phones that already have your profile keep the old name until you open a game from here again.</p>' +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn main" type="submit">Save</button><button class="btn" type="button" id="pl-cancel">Cancel</button></form>');
    wirePicture(pic);
    $('pl-cancel').onclick = draw;
    var f = $('pl-form');
    f.onsubmit = function (ev) {
      ev.preventDefault();
      var name = $('pl-name').value.trim(), pin = $('pl-pin').value.trim();
      if (!name) return formErr('Type a name first.');
      if (pin && !/^[0-9]{4}$/.test(pin)) return formErr('The PIN is 4 numbers.');
      busy(f, true); formErr('');
      rpc('gn_update', { p_token: m.token, p_name: name, p_emoji: pic.emoji, p_pin: pin || null }).then(function (r) {
        setMe({ token: m.token, profile: r.profile });
        return savePhoto(m.token, pic, r.profile).then(function (p) { setMe({ token: m.token, profile: p }); });
      }).then(function () { draw(); }, function (e) { busy(f, false); formErr(e.message); });
    };
  }

  function drawDelete() {
    var m = me();
    say('<div class="plform"><h3 class="plh">Delete your profile?</h3><p class="plnote">This deletes <b>' + esc(m.profile.emoji + ' ' + m.profile.name) +
      '</b> and every stat it has, for good. Games you played stay in your friends’ stats, without you.</p>' +
      '<p class="plerr" id="pl-err" role="alert"></p>' +
      '<button class="btn danger" type="button" id="pl-yes">Delete it for good</button><button class="btn" type="button" id="pl-cancel">Keep it</button></div>');
    $('pl-cancel').onclick = draw;
    $('pl-yes').onclick = function () {
      this.disabled = true;
      rpc('gn_delete', { p_token: m.token }).then(function () { setMe(null); draw(); }, function (e) { formErr(e.message); });
    };
  }

  /* ---- one player's page */

  function statCards(games, fullRow) {
    var ids = Object.keys(games || {}).sort(function (a, b) { return (games[b].played - games[a].played) || gameName(a).localeCompare(gameName(b)); });
    if (!ids.length) return '<p class="plnote">No games yet. Pick “Play as” on a game’s join screen and the results land here.</p>';
    return '<div class="plgames">' + ids.map(function (id) {
      var s = games[id], g = gameFor(id), look = (g && g.look) || {}, fun = FUN[id] || s.kind === 'fun';
      var rows = [];
      rows.push(['Played', num(s.played)]);
      if (!fun) {
        rows.push(['Wins', num(s.wins) + (s.decided ? ' <span class="plsub">(' + pct(s.wins, s.decided) + ')</span>' : '')]);
        if (s.bot_played) rows.push(['With bots', num(s.bot_wins) + ' of ' + num(s.bot_played) + ' won']);
        rows.push(['Best streak', num(s.best_streak) + (s.streak > 1 ? ' <span class="plsub">(' + s.streak + ' now)</span>' : '')]);
      }
      (STATS[id] || []).forEach(function (d) {
        var n = s.nums && s.nums[d.k]; if (!n) return;
        var v = d.agg === 'best' ? (d.lower ? n.low : n.best) : n.total;
        if (d.lower && v == null) return;
        rows.push([d.label, fmt(v, d.fmt)]);
      });
      return '<section class="plgame" style="--lid:' + esc(look.lid || '#333') + ';--ink2:' + esc(look.ink || '#fff') + ';--trim:' + esc(look.trim || '#fff') + ';--face:\'' + esc(look.font || 'Bricolage') + '\'">' +
        '<h4>' + (look.art ? '<img src="' + esc(look.art) + '" alt="" width="28" height="28">' : '') + '<span>' + esc(gameName(id)) + '</span>' + (fun ? '<em>Just for fun</em>' : '') + '</h4>' +
        '<dl>' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl>' +
        '<p class="plwhen">Last played ' + esc(ago(s.last)) + '</p></section>';
    }).join('') + '</div>';
  }

  function totals(games) {
    var t = { played: 0, wins: 0, decided: 0, games: 0 };
    Object.keys(games || {}).forEach(function (id) { var s = games[id]; t.played += s.played; t.wins += s.wins; t.decided += s.decided; t.games++; });
    return t;
  }

  function playerHtml(d, mine) {
    var p = d.profile, t = totals(d.games), m = me();
    var head = '<div class="plhead">' + face(p, true) + '<div><h3>' + esc(p.name) + (mine ? ' <span class="plyou">You</span>' : '') + '</h3>' +
      '<p>Playing since ' + esc(new Date(p.since).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })) + '</p></div></div>';
    var big = '<div class="pltotals"><div><b>' + num(t.played) + '</b><span>games</span></div><div><b>' + num(t.wins) + '</b><span>wins</span></div>' +
      '<div><b>' + pct(t.wins, t.decided) + '</b><span>win rate</span></div><div><b>' + num(t.games) + '</b><span>different games</span></div></div>';
    var cmp = !mine ? '<div class="placts row"><button class="btn" type="button" data-cmp="' + esc(p.id) + '">' + (m ? 'Compare with me' : 'Compare') + '</button></div>' : '';
    var recent = (d.recent || []).length ? '<h4 class="plh4">Recent games</h4><ul class="plrecent">' + d.recent.map(function (r) {
      var res = r.won === true ? '<b class="win">Won</b>' : r.won === false ? '<b class="loss">Lost</b>' : '<b>Played</b>';
      var withWho = (r.with || []).map(function (w) { return '<button type="button" class="plname" data-p="' + esc(w.id) + '">' + esc(w.emoji + ' ' + w.name) + '</button>'; }).join(' ');
      return '<li>' + res + '<span>' + esc(gameName(r.game)) + (r.score != null && !FUN[r.game] ? ' · ' + esc(fmt(r.score, r.game === 'jeopardy' || r.game === 'wheel' || r.game === 'monopoly' || r.game === 'life' ? 'money' : '')) : '') +
        (r.bots ? ' · with bots' : '') + '</span>' + (withWho ? '<span class="plwith">with ' + withWho + '</span>' : '') + '<time>' + esc(ago(r.at)) + '</time></li>';
    }).join('') + '</ul>' : '';
    return head + big + cmp + '<h4 class="plh4">By game</h4>' + statCards(d.games) + recent;
  }
  function wirePlayer() {
    var ns = body.querySelectorAll('[data-p]');
    for (var i = 0; i < ns.length; i++) ns[i].onclick = function () { show('player', { id: this.getAttribute('data-p') }); };
    var c = body.querySelector('[data-cmp]');
    if (c) c.onclick = function () { var m = me(); show('compare', { a: m ? m.profile.id : null, b: this.getAttribute('data-cmp') }); };
  }
  function drawPlayer(id) {
    var m = me();
    if (m && m.profile.id === id) return show('me');
    loading();
    rpc('gn_profile', { p_id: id }).then(function (d) {
      if (view.tab !== 'player' || view.id !== id) return;
      say('<button class="pllink" type="button" data-do="all">← Everyone</button>' + playerHtml(d, false));
      body.querySelector('[data-do="all"]').onclick = function () { show('everyone'); };
      wirePlayer();
    }, function (e) { oops(e, function () { drawPlayer(id); }); });
  }

  /* ---- everyone */

  var people = null;
  function loadPeople() { return rpc('gn_list').then(function (l) { people = l || []; return people; }); }
  function drawEveryone() {
    loading();
    loadPeople().then(function (l) {
      if (view.tab !== 'everyone') return;
      if (!l.length) return say('<p class="plnote">No profiles yet. Make the first one on the Me tab.</p>');
      var m = me();
      say('<ul class="plpeople">' + l.map(function (p) {
        return '<li><button type="button" data-p="' + esc(p.id) + '">' + face(p) +
          '<span class="plwho"><b>' + esc(p.name) + (m && m.profile.id === p.id ? ' <span class="plyou">You</span>' : '') + '</b>' +
          '<span>' + num(p.played) + ' game' + (p.played === 1 ? '' : 's') + ' · ' + num(p.wins) + ' win' + (p.wins === 1 ? '' : 's') + (p.last ? ' · ' + esc(ago(p.last)) : '') + '</span></span></button></li>';
      }).join('') + '</ul>');
      wirePlayer();
    }, function (e) { oops(e, drawEveryone); });
  }

  /* ---- leaderboards */

  function gameOptions(sel, withAll) {
    var ids = Object.keys(STATS);
    return (withAll ? '<option value="all"' + (sel === 'all' ? ' selected' : '') + '>All games</option>' : '') +
      ids.map(function (id) { return { id: id, n: gameName(id) }; }).sort(function (a, b) { return a.n.localeCompare(b.n); })
        .map(function (o) { return '<option value="' + o.id + '"' + (o.id === sel ? ' selected' : '') + '>' + esc(o.n) + (FUN[o.id] ? ' (just for fun)' : '') + '</option>'; }).join('');
  }
  function drawLeaders(game) {
    say('<label class="plfield plpick">Leaderboard<select id="pl-game">' + gameOptions(game, true) + '</select></label><div id="pl-board"><p class="plwait">Loading…</p></div>');
    $('pl-game').onchange = function () { view.game = this.value; drawLeaders(this.value); };
    var fun = !!FUN[game];
    rpc('gn_leaderboard', { p_game: game }).then(function (rows) {
      if (view.tab !== 'leaders' || (view.game || 'all') !== game) return;
      rows = rows || [];
      if (fun) rows.sort(function (a, b) { return b.played - a.played || a.name.localeCompare(b.name); });
      var box = $('pl-board'), m = me();
      if (!rows.length) { box.innerHTML = '<p class="plnote">Nobody has played ' + (game === 'all' ? 'anything' : esc(gameName(game))) + ' with a profile yet.</p>'; return; }
      box.innerHTML = '<ol class="plboard">' + rows.map(function (r, i) {
        var line = fun ? num(r.played) + ' night' + (r.played === 1 ? '' : 's')
          : num(r.wins) + ' win' + (r.wins === 1 ? '' : 's') + ' · ' + num(r.played) + ' played · ' + (r.decided ? r.rate + '%' : '–') + (r.bot_played ? ' · ' + num(r.bot_wins) + ' vs bots' : '');
        return '<li' + (m && m.profile.id === r.id ? ' class="mine"' : '') + '><span class="plrank">' + (fun ? '' : (i + 1)) + '</span>' +
          '<button type="button" data-p="' + esc(r.id) + '">' + face(r) + '<span class="plwho"><b>' + esc(r.name) + '</b><span>' + line + '</span></span></button></li>';
      }).join('') + '</ol>' + (fun ? '<p class="plsmall">Nobody wins this one, so it’s sorted by nights played.</p>' : '<p class="plsmall">Wins first, then win rate. Wins against bots count, and are shown separately.</p>');
      wirePlayer();
    }, function (e) { $('pl-board').innerHTML = '<p class="plerr">' + esc(e.message) + '</p>'; });
  }

  /* ---- compare two players */

  function drawCompare(a, b) {
    loading();
    (people ? Promise.resolve(people) : loadPeople()).then(function (l) {
      if (view.tab !== 'compare') return;
      if (l.length < 2) return say('<p class="plnote">Comparing needs at least two profiles.</p>');
      var m = me();
      a = a || (m ? m.profile.id : l[0].id);
      b = b || (l.filter(function (p) { return p.id !== a; })[0] || {}).id;
      view.a = a; view.b = b;
      var opts = function (sel, not) { return l.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + (p.id === not ? ' disabled' : '') + '>' + esc(p.emoji + ' ' + p.name) + '</option>'; }).join(''); };
      say('<div class="plvs"><select id="pl-a" aria-label="First player">' + opts(a, b) + '</select><span>vs</span><select id="pl-b" aria-label="Second player">' + opts(b, a) + '</select></div><div id="pl-cmp"><p class="plwait">Loading…</p></div>');
      $('pl-a').onchange = function () { drawCompare(this.value, view.b === this.value ? null : view.b); };
      $('pl-b').onchange = function () { drawCompare(view.a, this.value); };
      rpc('gn_compare', { p_a: a, p_b: b }).then(function (d) {
        if (view.tab !== 'compare' || view.a !== a || view.b !== b) return;
        $('pl-cmp').innerHTML = compareHtml(d);
      }, function (e) { $('pl-cmp').innerHTML = '<p class="plerr">' + esc(e.message) + '</p>'; });
    }, function (e) { oops(e, function () { drawCompare(a, b); }); });
  }
  function compareHtml(d) {
    var A = d.a || {}, B = d.b || {}, ag = d.a_games || {}, bg = d.b_games || {}, tog = d.together || {};
    var ta = totals(ag), tb = totals(bg);
    var cell = function (x, y, better) { return '<td class="' + (better > 0 ? 'lead' : '') + '">' + x + '</td><td class="' + (better < 0 ? 'lead' : '') + '">' + y + '</td>'; };
    var cmpN = function (x, y) { return (x || 0) > (y || 0) ? 1 : (x || 0) < (y || 0) ? -1 : 0; };
    var h2h = Object.keys(tog);
    var hw = { a: 0, b: 0, n: 0 };
    h2h.forEach(function (id) { if (FUN[id]) return; hw.a += tog[id].a_won; hw.b += tog[id].b_won; hw.n += tog[id].played; });
    var out = '<table class="plcmp"><thead><tr><th></th><th>' + face(A) + '<span>' + esc(A.name) + '</span></th><th>' + face(B) + '<span>' + esc(B.name) + '</span></th></tr></thead><tbody>' +
      '<tr class="sec"><th colspan="3">Every game</th></tr>' +
      '<tr><th>Games played</th>' + cell(num(ta.played), num(tb.played), 0) + '</tr>' +
      '<tr><th>Wins</th>' + cell(num(ta.wins), num(tb.wins), cmpN(ta.wins, tb.wins)) + '</tr>' +
      '<tr><th>Win rate</th>' + cell(pct(ta.wins, ta.decided), pct(tb.wins, tb.decided), cmpN(ta.decided && ta.wins / ta.decided, tb.decided && tb.wins / tb.decided)) + '</tr>' +
      (hw.n ? '<tr><th>Head to head</th>' + cell(num(hw.a) + ' won', num(hw.b) + ' won', cmpN(hw.a, hw.b)) + '</tr>' : '');
    var ids = Object.keys(ag).concat(Object.keys(bg)).filter(function (x, i, arr) { return arr.indexOf(x) === i; })
      .sort(function (x, y) { return gameName(x).localeCompare(gameName(y)); });
    ids.forEach(function (id) {
      var sa = ag[id] || { played: 0, wins: 0, decided: 0, nums: {} }, sb = bg[id] || { played: 0, wins: 0, decided: 0, nums: {} }, fun = FUN[id], t = tog[id];
      out += '<tr class="sec"><th colspan="3">' + esc(gameName(id)) + (fun ? ' <em>just for fun</em>' : '') + '</th></tr>';
      out += '<tr><th>Played</th>' + cell(num(sa.played), num(sb.played), 0) + '</tr>';
      if (!fun) {
        out += '<tr><th>Wins</th>' + cell(num(sa.wins) + ' <span class="plsub">' + pct(sa.wins, sa.decided) + '</span>', num(sb.wins) + ' <span class="plsub">' + pct(sb.wins, sb.decided) + '</span>', cmpN(sa.wins, sb.wins)) + '</tr>';
        out += '<tr><th>Best streak</th>' + cell(num(sa.best_streak), num(sb.best_streak), cmpN(sa.best_streak, sb.best_streak)) + '</tr>';
      }
      (STATS[id] || []).forEach(function (s) {
        var na = sa.nums && sa.nums[s.k], nb = sb.nums && sb.nums[s.k];
        if (!na && !nb) return;
        var pick = function (n) { return n ? (s.agg === 'best' ? (s.lower ? n.low : n.best) : n.total) : null; };
        var va = pick(na), vb = pick(nb), better = va == null ? -1 : vb == null ? 1 : cmpN(va, vb) * (s.lower ? -1 : 1);
        if (fun) better = 0;
        out += '<tr><th>' + esc(s.label) + '</th>' + cell(fmt(va, s.fmt), fmt(vb, s.fmt), better) + '</tr>';
      });
      if (t) out += '<tr class="tog"><th>Together</th><td colspan="2">' + num(t.played) + ' game' + (t.played === 1 ? '' : 's') +
        (fun ? '' : ': ' + esc(A.name) + ' won ' + num(t.a_won) + ', ' + esc(B.name) + ' won ' + num(t.b_won) + (t.both_won ? ', both won ' + num(t.both_won) : '')) + '</td></tr>';
    });
    out += '</tbody></table>';
    if (!ids.length) out += '<p class="plnote">Neither of them has played a game with a profile yet.</p>';
    return out;
  }

  /* ---------------------------------------------------------------- wiring */

  tabs.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]'); if (!b) return;
    show(b.getAttribute('data-tab'));
  });
  var openBtn = $('players-open');
  if (openBtn) openBtn.addEventListener('click', function () { show('me'); });
  dlg.addEventListener('close', function () {
    if (/^#(players|profile|leaders|compare)/.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* */ }
  });

  // Coming back from an email link or Google: #access_token=...&...
  function fromAuth() {
    var h = location.hash || '';
    if (!/(^#|&)(access_token|error_description)=/.test(h)) return false;
    var q = new URLSearchParams(h.slice(1));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* */ }
    try { back = back || sessionStorage.getItem('gn-back'); } catch (e) { /* */ }
    if (back && !gameAt(back)) back = null;
    var linking = /(^\?|&)gnlink=1/.test(location.search);
    try { linking = linking || sessionStorage.getItem('gn-link') === '1'; sessionStorage.removeItem('gn-link'); } catch (e) { /* */ }
    if (location.search) try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }
    if (q.get('error_description')) { show('me'); oops(new Error(q.get('error_description').replace(/\+/g, ' '))); return true; }
    var jwt = q.get('access_token'), m = me();
    show('me'); loading('Signing you in…');
    if (linking && m) {
      rpc('gn_link_auth', { p_token: m.token }, jwt).then(function (r) { setMe({ token: m.token, profile: r.profile }); done = CONNECTED; draw(); }, function (e) { oops(e); });
      return true;
    }
    if (linking) { pendingAuth = { jwt: jwt, link: true }; draw(); return true; }
    rpc('gn_auth_session', {}, jwt).then(function (r) {
      if (r.needs) { pendingAuth = { jwt: jwt, needs: true }; return draw(); }
      setMe({ token: r.token, profile: r.profile }); draw();
    }, function (e) { oops(e); });
    return true;
  }

  // #players, #leaders, #compare, #player-<id>, and #profile=<game page> (from a game's "Track your stats" link).
  function fromHash() {
    var h = location.hash || '';
    var m = /^#profile=(.+)$/.exec(h);
    if (m) {
      var u = decodeURIComponent(m[1]);
      back = gameAt(u) ? u : null;
      try { if (back) sessionStorage.setItem('gn-back', back); } catch (e) { /* */ }
      return show('me');
    }
    if (/^#(players|profiles?)$/i.test(h)) return show('me');
    if (/^#leaders$/i.test(h)) return show('leaders');
    if (/^#compare$/i.test(h)) return show('compare');
    var p = /^#player-([0-9a-f-]{36})$/i.exec(h);
    if (p) return show('player', { id: p[1] });
  }

  badge();
  if (ON) {
    if (!fromAuth()) fromHash();
    window.addEventListener('hashchange', fromHash);
    // Check the saved sign-in still works (signed out elsewhere, or the profile was deleted).
    var mm = me();
    if (mm) rpc('gn_me', { p_token: mm.token }).then(function (r) { setMe({ token: mm.token, profile: r.profile }); }, function (e) { if (/signed out/.test(e.message)) setMe(null); });
  }
})();
