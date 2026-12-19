/* Game Night: the hub.
   Puts the boxes on the shelf (from games.js), opens a box when it is tapped, and wakes the
   game's server before sending anyone to it.

   Why the waking: each game runs on Render's free plan, which puts a server to sleep after
   15 minutes with no visitors and takes about a minute to start it again. So when a box is
   opened, this page quietly asks that one game for a tiny picture it always has (/qr.svg).
   A picture coming back means the game is up. Only the opened game is woken, never all of
   them: the free plan's monthly hours are shared between every game. */

(function () {
  'use strict';

  var VERSION = '1.30.0';
  var GAMES = window.GAMES || [];

  var TRY_MS = 25000;        // how long one knock on the door may take before knocking again
  var RETRY_MS = 2500;       // pause after a knock that got the wrong answer
  var SLOW_MS = 1500;        // no answer by now: say "waking it up" instead of "checking"
  var STUCK_MS = 150000;     // no answer by now: stop and say so
  var EXPECT_MS = 60000;     // what the progress bar counts toward
  var ANYWAY_MS = 12000;     // when "Open it anyway" appears on the waiting screen
  var FRESH_MS = 10 * 60000; // a game seen awake this recently is not checked again

  var $ = function (id) { return document.getElementById(id); };
  var rack = $('rack'), dlg = $('box');
  var seenAwake = {};        // game id -> when it last answered
  var open = null;           // { game, state, since, stop, target, tick }

  var isPhone = (function () {
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    return !!coarse && Math.min(window.innerWidth, screen.width || 9999) < 820;
  })();

  /* ---------------------------------------------------------------- shelf */

  function paint(el, look) {
    look = look || {};
    el.style.setProperty('--lid', look.lid || '#3a2a1e');
    el.style.setProperty('--ink2', look.ink || '#ffffff');
    el.style.setProperty('--trim', look.trim || look.ink || '#ffffff');
    if (look.font) el.style.setProperty('--face', "'" + look.font + "'"); else el.style.removeProperty('--face');
  }

  function make(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  GAMES.forEach(function (g) {
    var li = make('li'), b = make('button', 'box');
    b.type = 'button';
    b.setAttribute('aria-haspopup', 'dialog');
    paint(b, g.look);
    var art = make('span', 'art');
    if (g.look && g.look.art) {
      var img = make('img'); img.src = g.look.art; img.alt = ''; img.width = 64; img.height = 64;
      art.appendChild(img);
    } else {
      art.appendChild(make('span', 'letter', (g.box || g.name || '?').charAt(0)));
    }
    var label = make('span');
    label.appendChild(make('span', 'name', g.box || g.name));
    label.appendChild(make('span', 'who', g.players || ''));
    b.appendChild(art); b.appendChild(label);
    b.addEventListener('click', function () { openBox(g); });
    li.appendChild(b); rack.appendChild(li);
  });

  $('ver').textContent = VERSION;

  // Lettering differs a lot in width from font to font. Shrink any name whose longest word
  // doesn't fit its box, rather than letting it break in the middle of a word.
  function fitNames() {
    Array.prototype.forEach.call(rack.querySelectorAll('.name'), function (n) {
      var fit = 1;
      n.style.setProperty('--fit', fit);
      while (n.scrollWidth > n.clientWidth + 1 && fit > 0.55) { fit -= 0.04; n.style.setProperty('--fit', fit.toFixed(2)); }
    });
  }
  fitNames();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);
  var refit; window.addEventListener('resize', function () { clearTimeout(refit); refit = setTimeout(fitNames, 120); });

  /* --------------------------------------------------------------- waking */

  // Knocks on one game's door until it answers. Calls back with 'checking', 'waking', 'ready' or 'stuck'.
  function knock(game, say) {
    var over = false, timers = [], img = null;
    function later(fn, ms) { var t = setTimeout(fn, ms); timers.push(t); return t; }
    function stop() {
      over = true; timers.forEach(clearTimeout);
      if (img) { img.onload = img.onerror = null; img = null; }
    }
    function attempt() {
      if (over) return;
      var mine = img = new Image(), settled = false;
      var guard = later(function () { if (!settled) { settled = true; mine.onload = mine.onerror = null; attempt(); } }, TRY_MS);
      mine.onload = function () {
        if (settled || over) return; settled = true; clearTimeout(guard);
        seenAwake[game.id] = Date.now(); stop(); say('ready');
      };
      mine.onerror = function () {
        if (settled || over) return; settled = true; clearTimeout(guard);
        later(attempt, RETRY_MS);
      };
      mine.src = game.url + '/qr.svg?u=hub&t=' + Date.now();
    }
    if (seenAwake[game.id] && Date.now() - seenAwake[game.id] < FRESH_MS) { say('ready'); return function () {}; }
    say('checking');
    later(function () { if (!over) say('waking'); }, SLOW_MS);
    later(function () { if (!over) { stop(); say('stuck'); } }, STUCK_MS);
    attempt();
    return stop;
  }

  /* ----------------------------------------------------------- opened box */

  var STATUS = {
    checking: 'Checking if it is awake',
    waking: 'Waking it up. This takes up to a minute',
    ready: 'Awake and ready',
    stuck: 'No answer yet. Try again in a moment'
  };

  function openBox(g) {
    closeOut();
    paint(dlg, g.look);
    $('box-name').textContent = g.name;
    var art = $('box-art'), letter = $('box-letter');
    if (g.look && g.look.art) { art.src = g.look.art; art.hidden = false; letter.hidden = true; }
    else { art.hidden = true; letter.hidden = false; letter.textContent = (g.name || '?').charAt(0); }
    $('box-pitch').textContent = g.pitch || '';
    $('f-players').textContent = g.players || '';
    $('f-screen').textContent = g.screen === 'optional' ? 'Optional. Phones alone work' : 'Needed. A TV or a computer everyone can see';
    $('f-host').textContent = g.host || '';

    var tv = g.url + (g.tv || '/tv'), phone = g.url + (g.phone || '/');
    var main = $('act-main'), other = $('act-other'), hint = $('act-hint');
    if (isPhone) {
      main.textContent = g.screen === 'optional' ? 'Play on this phone' : 'Join on this phone';
      other.textContent = 'Open the big-screen page here';
      main.onclick = function () { choose(phone); };
      other.onclick = function () { choose(tv); };
      hint.textContent = g.screen === 'optional'
        ? 'No TV needed. Start a room here and share the code.'
        : 'Someone opens the game on the TV first. That is where the room code comes from.';
    } else {
      main.textContent = 'Put it on this screen';
      other.textContent = 'Join as a player on this device';
      main.onclick = function () { choose(tv); };
      other.onclick = function () { choose(phone); };
      hint.textContent = g.screen === 'optional'
        ? 'A TV is optional for this one. Any phone can start a room on its own.'
        : 'For the computer plugged into the TV. Players join by scanning the code it shows.';
    }

    open = { game: g, state: 'checking', since: Date.now(), target: null, tick: null, stop: null };
    show('info');
    open.stop = knock(g, onState);
    if (!dlg.open) dlg.showModal();
    try { history.replaceState(null, '', '#' + g.id); } catch (e) {}
  }

  function onState(state) {
    if (!open) return;
    open.state = state;
    var s = $('status');
    s.dataset.state = state;
    $('status-text').textContent = STATUS[state];
    if (state === 'ready' && open.target) return go(open.target);
    if (open.target) drawWait();
  }

  function show(view) {
    $('view-info').hidden = view !== 'info';
    $('view-wait').hidden = view !== 'wait';
  }

  // A button was pressed: go now if the game is up, otherwise wait on the waiting screen.
  function choose(url) {
    if (!open) return;
    if (open.state === 'ready') return go(url);
    open.target = url;
    if (open.state === 'stuck') { open.since = Date.now(); open.stop = knock(open.game, onState); }
    show('wait');
    drawWait();
    clearInterval(open.tick);
    open.tick = setInterval(drawWait, 500);
    $('wait-cancel').focus();
  }

  function drawWait() {
    if (!open || !open.target) return;
    var g = open.game, waited = Date.now() - open.since, stuck = open.state === 'stuck';
    $('wait-head').textContent = stuck ? (g.box || g.name) + ' is taking longer than usual' : 'Setting up ' + (g.box || g.name);
    $('wait-note').textContent = stuck
      ? 'Open it anyway and give the page a moment, or cancel and try again.'
      : 'It was asleep. It opens by itself as soon as it is up, usually in under a minute.';
    $('wait-bar').style.width = (stuck ? 96 : Math.min(94, 4 + 90 * waited / EXPECT_MS)) + '%';
    var anyway = $('wait-anyway');
    anyway.href = withProfile(open.target);
    anyway.hidden = !(stuck || waited > ANYWAY_MS);
  }

  // A signed-in profile rides along to the game in the address (#gnp=...), see profiles.js.
  function withProfile(url) { return window.GNPHub ? window.GNPHub.link(url) : url; }
  function go(url) {
    $('wait-bar').style.width = '100%';
    window.location.assign(withProfile(url));
  }

  $('wait-cancel').addEventListener('click', function () {
    if (!open) return;
    open.target = null; clearInterval(open.tick);
    show('info');
    $('act-main').focus();
  });

  function closeOut() {
    if (!open) return;
    if (open.stop) open.stop();
    clearInterval(open.tick);
    open = null;
  }

  dlg.addEventListener('close', function () {
    closeOut();
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });   // tap outside the box

  // Coming back with the Back button: the box you left is still open. Start it fresh, so there
  // is no stale "Setting up…" screen and the game is checked again.
  window.addEventListener('pageshow', function (e) { if (e.persisted && open) openBox(open.game); });

  // …/#clue opens that box straight away.
  function fromHash() {
    var id = (location.hash || '').slice(1).toLowerCase();
    var g = id && GAMES.filter(function (x) { return x.id === id; })[0];
    if (g && !(open && open.game === g)) openBox(g);
  }
  // (Waits for the page to finish loading first: a knock started earlier would keep the browser's
  // loading spinner going for as long as the game takes to wake.)
  window.addEventListener('hashchange', fromHash);
  if (document.readyState === 'complete') fromHash(); else window.addEventListener('load', fromHash);

  /* ---------------------------------------------------------- join a game */

  // For friends who weren't there when the game was started. Every game's room codes begin with
  // that game's own code (code in games.js), so a typed code says which game to wake: only that
  // one is woken. Once it is up, the game is asked which rooms it has open (/rooms), so a wrong
  // code is caught here rather than in the game. Without a code, picking a game lists its open
  // rooms. The hidden game is never in this list and never asked.
  var joinDlg = $('join');
  if (joinDlg) {
    var jv = null;               // { game, code, stop, tick, since, state, done }
    var LIST_MS = 10000;         // how long the room list may take once the game is awake
    // A game's code is one letter (the first 25 games) or, once the alphabet ran out, two letters
    // starting with A (AD, AC, ...). A on its own is never a game, so the two schemes can't clash.
    var byLetter = {};
    GAMES.forEach(function (g) { if (g.code) byLetter[g.code.toUpperCase()] = g; });
    var gameForCode = function (code) { return byLetter[code.slice(0, 2)] || byLetter[code.charAt(0)]; };
    var gameName = function (g) { return g.box || g.name; };
    var phonePage = function (g) { return g.url + (g.phone || '/'); };
    var roomPage = function (g, code) { return phonePage(g) + '?code=' + encodeURIComponent(code); };
    var joinErr = function (t) { $('join-err').textContent = t || ''; };

    var list = $('join-games');
    GAMES.forEach(function (g) {
      var b = make('button', 'joingame'); b.type = 'button';
      paint(b, g.look);
      if (g.look && g.look.art) { var im = make('img'); im.src = g.look.art; im.alt = ''; im.width = 30; im.height = 30; b.appendChild(im); }
      b.appendChild(make('span', null, gameName(g)));
      b.addEventListener('click', function () { lookUp(g, null); });
      list.appendChild(b);
    });

    var joinView = function (v) { $('join-start').hidden = v !== 'start'; $('join-wait').hidden = v !== 'wait'; };
    var joinStop = function () {
      if (!jv) return;
      jv.done = true;
      if (jv.stop) jv.stop();
      clearInterval(jv.tick);
      jv = null;
    };
    var joinReset = function () {
      joinStop(); joinErr(''); joinView('start');
      $('join-rooms').innerHTML = '';
    };
    var openJoin = function (code) {
      if (dlg.open) dlg.close();
      joinReset();
      $('join-code').value = code || '';
      if (!joinDlg.open) joinDlg.showModal();
      if (code) tryCode(); else $('join-code').focus();
    };

    var joinSay = function (head, note, bar, anyway) {
      $('join-head').textContent = head;
      $('join-note').textContent = note || '';
      $('join-barbox').hidden = bar == null;
      if (bar != null) $('join-bar').style.width = bar + '%';
      var a = $('join-anyway');
      a.hidden = !anyway;
      if (anyway) { a.href = withProfile(anyway.url); a.textContent = anyway.label; }
    };

    var drawJoinWait = function () {
      if (!jv || jv.done || jv.state === 'ready') return;
      var g = jv.game, waited = Date.now() - jv.since, stuck = jv.state === 'stuck';
      var head = jv.code ? 'Finding room ' + jv.code : 'Looking for ' + gameName(g) + ' games';
      if (stuck) return joinSay(gameName(g) + ' is taking longer than usual', 'Open it anyway and give the page a moment, or go back and try again.', 96,
        { url: jv.code ? roomPage(g, jv.code) : phonePage(g), label: 'Open ' + gameName(g) + ' anyway' });
      joinSay(head, jv.state === 'waking' ? gameName(g) + ' was asleep. Waking it up, usually in under a minute.' : 'Checking ' + gameName(g) + '.',
        Math.min(94, 4 + 90 * waited / EXPECT_MS),
        waited > ANYWAY_MS ? { url: jv.code ? roomPage(g, jv.code) : phonePage(g), label: 'Open it anyway' } : null);
    };

    // Ask the awake game which rooms it has. Calls back with the list, or null if it couldn't say.
    var askRooms = function (g, cb) {
      var settled = false, finish = function (v) { if (!settled) { settled = true; cb(v); } };
      setTimeout(function () { finish(null); }, LIST_MS);
      fetch(g.url + '/rooms', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { finish(d && Array.isArray(d.rooms) ? d.rooms : null); })
        .catch(function () { finish(null); });
    };

    var roomLine = function (r) {
      var who = r.players === 1 ? '1 player' : r.players + ' players';
      return who + (r.started ? ' · playing' : ' · in the lobby');
    };

    var answered = function (rooms) {
      if (!jv || jv.done) return;
      var g = jv.game, code = jv.code, box = $('join-rooms');
      box.innerHTML = '';
      // The game is an older build that can't list its rooms: let the game itself take it from here.
      if (!rooms) return go(code ? roomPage(g, code) : phonePage(g));
      if (code) {
        if (rooms.some(function (r) { return r.code === code; })) return go(roomPage(g, code));
        return joinSay('No room ' + code + ' in ' + gameName(g),
          'Check the code with whoever started it. It is the four letters on their screen.', null,
          { url: phonePage(g), label: 'Open ' + gameName(g) + ' anyway' });
      }
      if (rooms.length === 1) return go(roomPage(g, rooms[0].code));
      if (!rooms.length) return joinSay('Nobody is playing ' + gameName(g) + ' yet',
        'Once your host starts it, try again, or open it and start a room yourself.', null,
        { url: phonePage(g), label: 'Open ' + gameName(g) });
      joinSay(gameName(g) + ': pick your room', 'Your host’s screen shows the code.', null, null);
      rooms.forEach(function (r) {
        var b = make('button', 'joinroom'); b.type = 'button';
        paint(b, g.look);
        b.appendChild(make('b', null, r.code));
        b.appendChild(make('span', null, roomLine(r)));
        b.addEventListener('click', function () { go(roomPage(g, r.code)); });
        box.appendChild(b);
      });
    };

    var lookUp = function (g, code) {
      joinStop(); joinErr('');
      $('join-rooms').innerHTML = '';
      jv = { game: g, code: code, since: Date.now(), state: 'checking', done: false, stop: null, tick: null };
      var mine = jv;
      joinView('wait');
      drawJoinWait();
      mine.tick = setInterval(drawJoinWait, 500);
      mine.stop = knock(g, function (state) {
        if (mine.done) return;
        mine.state = state;
        if (state === 'ready') {
          clearInterval(mine.tick);
          joinSay(code ? 'Finding room ' + code : 'Looking for ' + gameName(g) + ' games', '', 97, null);
          askRooms(g, answered);
        } else drawJoinWait();
      });
      $('join-back').focus();
    };

    var tryCode = function () {
      var code = ($('join-code').value || '').toUpperCase().replace(/[^A-Z]/g, '');
      $('join-code').value = code;
      if (code.length !== 4) return joinErr(code ? 'Room codes are four letters.' : 'Type the four-letter code first.');
      var g = gameForCode(code);
      if (!g) return joinErr('That code doesn’t match any game. Check it with whoever started it.');
      lookUp(g, code);
    };

    $('join-form').addEventListener('submit', function (e) { e.preventDefault(); tryCode(); });
    $('join-code').addEventListener('input', function () {
      var el = $('join-code'), v = el.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (v !== el.value) el.value = v;
      joinErr('');
    });
    $('join-back').addEventListener('click', function () { joinReset(); $('join-code').focus(); });
    $('join-open').addEventListener('click', function () { openJoin(''); });
    joinDlg.addEventListener('close', function () {
      joinStop();
      if (/^#join/i.test(location.hash)) try { history.replaceState(null, '', location.pathname); } catch (e) {}
    });
    joinDlg.addEventListener('click', function (e) { if (e.target === joinDlg) joinDlg.close(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted && joinDlg.open) joinReset(); });

    // …/#join opens this straight away, and …/#join-ABCD (or …/?code=ABCD) goes looking for that room.
    var joinFromLink = function () {
      var m = /^#join(?:[-\/=]?([a-z]{4}))?$/i.exec(location.hash || '');
      var q = (new URLSearchParams(location.search).get('code') || '').replace(/[^a-z]/gi, '');
      if (m) openJoin(m[1] ? m[1].toUpperCase() : '');
      else if (q.length === 4 && !joinDlg.open) openJoin(q.toUpperCase());
    };
    window.addEventListener('hashchange', joinFromLink);
    if (document.readyState === 'complete') joinFromLink(); else window.addEventListener('load', joinFromLink);
  }

  /* ------------------------------------------------- the app, and sharing it */

  // Game Night installs like an app: on a phone it can go on the home screen and then opens full
  // screen with its own icon (manifest.webmanifest, plus sw.js, which keeps a copy of the hub's own
  // files so it opens fast on bad Wi-Fi). Nothing comes from an app store, so it spreads phone to
  // phone: the Share box shows a QR code a friend scans, and a Share button for AirDrop or a text.
  var HOME = 'https://friendgamenight.onrender.com/';
  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js?v=' + VERSION).catch(function () {}); });
  }

  var shareDlg = $('share');
  if (shareDlg) {
    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var onPhone = isPhone || isIOS || isAndroid;
    var installed = function () {
      return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    };
    var askInstall = null;    // Android/Chrome's own "install this app" prompt, kept for the Install button

    var STEPS = {
      ios: ['Tap the <strong>Share</strong> button (the square with an arrow). On newer iPhones it is in the <strong>•••</strong> menu by the address bar.',
            'Scroll down and tap <strong>Add to Home Screen</strong>.',
            'Tap <strong>Add</strong>. If you see <strong>Open as Web App</strong>, leave it on.'],
      android: ['Tap the browser menu: the <strong>⋮</strong> at the top right.',
                'Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.',
                'Tap <strong>Install</strong>.']
    };

    var drawShare = function () {
      var home = installed(), btn = $('share-open');
      btn.textContent = home ? 'Share with a friend' : onPhone ? 'Get the app' : 'Get it on your phone';
      $('share-h').textContent = home ? 'Share Game Night' : onPhone ? 'Get the app' : 'Get it on your phone';
      $('share-lede').textContent = home
        ? 'Friends point their phone camera at this code, or you send them the link. Then they add it to their home screen too.'
        : onPhone ? 'Add Game Night to your home screen and it opens like any other app. To pass it on, a friend just scans this code.'
        : 'Point a phone camera at this code to open Game Night there, then add it to the home screen.';
      $('install-now').hidden = home || !askInstall;
      var steps = home || !onPhone || askInstall ? null : isIOS ? STEPS.ios : STEPS.android;
      $('install-steps').hidden = !steps;
      $('install-list').innerHTML = steps ? steps.map(function (t) { return '<li><span>' + t + '</span></li>'; }).join('') : '';
    };

    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); askInstall = e; drawShare(); });
    window.addEventListener('appinstalled', function () { askInstall = null; drawShare(); });
    $('install-now').addEventListener('click', function () {
      if (!askInstall) return;
      var ask = askInstall; askInstall = null;
      ask.prompt();
      (ask.userChoice || Promise.resolve({})).then(function (c) {
        if (c && c.outcome === 'accepted') $('share-said').textContent = 'Installed. Look for Game Night on your home screen.';
        drawShare();
      });
    });

    var said = function (t) { $('share-said').textContent = t; };
    $('share-send').addEventListener('click', function () {
      said('');
      var data = { title: 'Game Night', text: 'Game Night: party games we play from our phones. Open it, then add it to your home screen.', url: HOME };
      var copy = function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(HOME).then(function () { said('Link copied. Paste it in a text to a friend.'); },
            function () { said('Send your friends this address: ' + HOME); });
        } else said('Send your friends this address: ' + HOME);
      };
      if (navigator.share) navigator.share(data).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); });
      else copy();
    });

    var openShare = function () {
      if (dlg.open) dlg.close();
      if (joinDlg && joinDlg.open) joinDlg.close();
      said(''); drawShare();
      if (!shareDlg.open) shareDlg.showModal();
      $('share-send').focus();
    };
    $('share-open').addEventListener('click', openShare);
    shareDlg.addEventListener('close', function () {
      if (/^#share$/i.test(location.hash)) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    });
    shareDlg.addEventListener('click', function (e) { if (e.target === shareDlg) shareDlg.close(); });
    var shareFromLink = function () { if (/^#share$/i.test(location.hash)) openShare(); };
    window.addEventListener('hashchange', shareFromLink);
    if (document.readyState === 'complete') shareFromLink(); else window.addEventListener('load', shareFromLink);
    if (window.matchMedia) { var mq = matchMedia('(display-mode: standalone)'); if (mq.addEventListener) mq.addEventListener('change', drawShare); }
    drawShare();
  }

  /* ---------------------------------------------------- the hidden game */

  // The lock in the footer. The PIN is checked by the hidden game's own server, which answers
  // with a two-minute ticket; the ticket is what lets the visitor in. Nothing secret is on this page.
  var SECRET = window.SECRET, pinDlg = $('pin');
  if (SECRET && pinDlg) {
    var pin = '', pinState = 'checking', pinWaiting = false, pinStop = null, pinBusy = false;
    var pinPad = $('pin-pad'), pinDots = $('pin-dots');
    pinPad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-n="' + n + '">' + n + '</button>'; }).join('') +
      '<button type="button" class="k" data-k="del" aria-label="Delete">DEL</button><button type="button" data-n="0">0</button><button type="button" class="k" data-k="go">ENTER</button>';
    var drawPin = function () { var h = ''; for (var i = 0; i < Math.max(4, pin.length); i++) h += '<i class="' + (i < pin.length ? 'on' : '') + '"></i>'; pinDots.innerHTML = h; };
    var pinNote = function (t) { $('pin-note').textContent = t; };
    var pinErr = function (t) { $('pin-err').textContent = t || ''; };
    var sendPin = function () {
      if (pinBusy || !pin) return;
      if (pinState !== 'ready') { pinWaiting = true; pinNote('Waking it up. This takes up to a minute.'); return; }
      pinBusy = true; pinErr('');
      fetch(SECRET.url + '/unlock', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ pin: pin }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          pinBusy = false;
          if (d.ok && d.ticket) return letIn(d.ticket);
          pin = ''; drawPin();
          pinDots.classList.remove('shake'); void pinDots.offsetWidth; pinDots.classList.add('shake');
          pinErr(d.why === 'wait' ? 'Too many tries. Wait ten minutes.' : d.why === 'unset' ? 'Not set up yet.' : 'That’s not it.');
        })
        .catch(function () { pinBusy = false; pinErr('Couldn’t reach it. Try again.'); });
    };
    var letIn = function (ticket) {
      var t = '?ticket=' + encodeURIComponent(ticket);
      var tv = SECRET.url + SECRET.tv + t, phone = SECRET.url + SECRET.phone + t;
      pinPad.hidden = true; pinDots.innerHTML = ''; pinErr('');
      $('pin-h').textContent = 'Come in';
      pinNote('Spicy Bingo. For adults who are here by choice.');
      $('pin-main').textContent = isPhone ? 'Play on this phone' : 'Put it on this screen';
      $('pin-other').textContent = isPhone ? 'Open the big-screen page here' : 'Join as a player on this device';
      $('pin-main').onclick = function () { window.location.assign(isPhone ? phone : tv); };
      $('pin-other').onclick = function () { window.location.assign(isPhone ? tv : phone); };
      $('pin-go').hidden = false;
      $('pin-main').focus();
    };
    var pinKey = function (k) {
      if (pinBusy || !pinPad.offsetParent) return;
      if (k === 'del') pin = pin.slice(0, -1);
      else if (k === 'go') return sendPin();
      else if (pin.length < 8) pin += k;
      pinErr(''); drawPin();
    };
    pinPad.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pinKey(b.getAttribute('data-n') || b.getAttribute('data-k')); });
    pinDlg.addEventListener('keydown', function (e) {
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pinKey(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); pinKey('del'); }
      else if (e.key === 'Enter' && $('pin-go').hidden) { e.preventDefault(); pinKey('go'); }
    });
    $('keyhole').addEventListener('click', function () {
      pin = ''; pinBusy = false; pinWaiting = false; drawPin(); pinErr('');
      pinPad.hidden = false; $('pin-go').hidden = true;
      $('pin-h').textContent = 'Members only'; pinNote('Enter the PIN.');
      // Wake the hidden game while the PIN is typed, so it is usually up by the time it is checked.
      pinStop = knock(SECRET, function (state) {
        pinState = state;
        if (state === 'stuck') { pinWaiting = false; pinNote('It isn’t answering. Try again in a moment.'); }
        if (state === 'ready' && pinWaiting) { pinWaiting = false; pinNote('Enter the PIN.'); sendPin(); }
      });
      pinDlg.showModal();
    });
    pinDlg.addEventListener('close', function () { if (pinStop) pinStop(); pinStop = null; pin = ''; });
    pinDlg.addEventListener('click', function (e) { if (e.target === pinDlg) pinDlg.close(); });
  }
})();
