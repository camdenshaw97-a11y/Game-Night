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

  // A game on "Show it on a TV" runs inside this page (see "a phone as the TV" below). When it goes
  // back to Game Night, that would open the hub inside the hub: open it properly instead.
  if (window.self !== window.top) {
    try { if (window.top.document.getElementById('cast')) { window.top.location.replace('./'); return; } } catch (e) { /* framed by someone else */ }
  }

  var VERSION = '1.37.0';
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

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var installed = function () {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  };
  // How to put Game Night on the home screen, by phone.
  var STEPS = {
    ios: ['Tap the <strong>Share</strong> button (the square with an arrow). On newer iPhones it is in the <strong>•••</strong> menu by the address bar.',
          'Scroll down and tap <strong>Add to Home Screen</strong>.',
          'Tap <strong>Add</strong>. If you see <strong>Open as Web App</strong>, leave it on.'],
    android: ['Tap the browser menu: the <strong>⋮</strong> at the top right.',
              'Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.',
              'Tap <strong>Install</strong>.']
  };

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
      other.textContent = 'Show it on a TV';
      main.onclick = function () { choose(phone); };
      other.onclick = function () { tvStep('which'); };
      hint.textContent = g.screen === 'optional'
        ? 'No TV needed. Start a room here and share the code.'
        : 'The TV comes first: tap Show it on a TV. That is where the room code comes from.';
    } else {
      main.textContent = 'Put it on this screen';
      other.textContent = 'Join as a player on this device';
      main.onclick = function () { if (walk() === 'off') choose(tvPage(g)); else tvStep('computer'); };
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

  /* --------------------------------------------- getting it onto the TV */

  // The part people get stuck on without someone there to help: which device shows the game, and how
  // its picture gets onto the TV. A computer asks one question before it opens the game. A phone asks
  // what will show the game, and can be the TV screen itself. Once the game is open, its own
  // walkthrough (guide.js in every game) takes over: who scans first, who hosts, when to start.
  // "Walk me through setup every time" is remembered, and goes along to the game as ?guide=.
  var walk = function () { try { return localStorage.getItem('gn-walk'); } catch (e) { return null; } };   // 'on', 'off', or null (never touched, so on)
  var setWalk = function (v) { try { localStorage.setItem('gn-walk', v); } catch (e) { /* private mode */ } };
  function tvPage(g) {
    var w = walk();
    return g.url + (g.tv || '/tv') + (w ? '?guide=' + (w === 'off' ? 0 : 1) : '');
  }

  var isMac = /Macintosh/.test(ua) && !isIOS, isWin = /Windows/.test(ua);
  var MIRROR = {
    ios: ['Put this phone on the <strong>same Wi-Fi</strong> as the TV.',
          'Swipe down from the <strong>top right corner</strong> of the screen.',
          'Tap <strong>Screen Mirroring</strong> (two overlapping rectangles) and pick your TV. If the TV shows a code, type it in here.',
          'In that same menu, make sure <strong>rotation lock</strong> (a lock with an arrow around it) is off.',
          'Come back to this page.'],
    android: ['Put this phone on the <strong>same Wi-Fi</strong> as the TV.',
              'Swipe down from the top of the screen <strong>twice</strong>.',
              'Tap <strong>Cast</strong> or <strong>Screen Cast</strong> (on a Samsung it is <strong>Smart View</strong>) and pick your TV.',
              'If it asks what to share, pick the <strong>whole screen</strong>. Then come back to this page.']
  };
  var CABLE = '<strong>With a cable (the surest way):</strong> plug an HDMI cable into the computer and the TV. Then press <strong>Input</strong> or <strong>Source</strong> on the TV remote until you see this computer.';
  var AIR = {
    mac: '<strong>Without a cable:</strong> click <strong>Control Center</strong> (two switches, top right of the screen), then <strong>Screen Mirroring</strong>, then your TV. Both need the same Wi-Fi.',
    win: '<strong>Without a cable:</strong> hold the <strong>Windows key</strong> and press <strong>K</strong>, then pick your TV.',
    chrome: '<strong>Without a cable:</strong> look for <strong>Cast</strong> in the computer’s quick settings or the browser’s <strong>⋮</strong> menu, and pick your TV.'
  };

  function tvStep(name) {
    if (!open) return;
    var g = open.game, title = esc(g.box || g.name);
    var V = {
      // on a phone
      which: { head: 'What will show the game on the TV?', acts: [
        ['A laptop or computer', 'main', function () { tvStep('laptop'); }],
        ['This phone', '', function () { tvStep(isIOS && !installed() ? 'app' : 'mirror'); }],
        ['Back', 'quiet', function () { show('info'); }]],
        note: 'A computer is the easiest. A phone works too, but the phone on the TV <strong>can’t also play or host</strong>, so use a spare one.' },
      laptop: { head: 'On the computer', steps: [
        'Open <strong>friendgamenight.onrender.com</strong> there.',
        'Click <strong>' + title + '</strong>, then <strong>Put it on this screen</strong>. It helps you get the picture onto the TV.',
        'When the TV shows a square code, point <strong>this phone’s camera</strong> at it. Now you’re in.'],
        acts: [['Back', '', function () { tvStep('which'); }]] },
      app: { head: 'First, lose the Safari bar', note: 'Safari never hides its address bar. Game Night on your home screen doesn’t have one, so the game fills the whole TV. You only do this once.',
        steps: STEPS.ios.concat('Open <strong>Game Night</strong> from your home screen, pick <strong>' + title + '</strong>, and tap <strong>Show it on a TV</strong> again.'),
        acts: [['Carry on with the bar showing', '', function () { tvStep('mirror'); }], ['Back', 'quiet', function () { tvStep('which'); }]] },
      mirror: { head: 'Put this phone on the TV', steps: isIOS ? MIRROR.ios : MIRROR.android,
        after: '<strong>TV not in the list?</strong> It may not do this without a cable. Use a computer with an HDMI cable, or an HDMI adapter for this phone.',
        acts: [['The TV shows this phone', 'main', function () { cast(g); }], ['Back', 'quiet', function () { tvStep('which'); }]] },
      // on a computer
      computer: { head: 'Is this computer on the TV?', note: 'You should be able to see this page on the TV right now.', acts: [
        ['Yes, it’s on the TV', 'main', function () { choose(tvPage(g)); }],
        ['Not yet, show me how', '', function () { tvStep('plug'); }],
        ['Back', 'quiet', function () { show('info'); }]] },
      plug: { head: 'Put this computer on the TV', bullets: true, steps: [CABLE, isMac ? AIR.mac : isWin ? AIR.win : AIR.chrome],
        acts: [['It’s on the TV now', 'main', function () { choose(tvPage(g)); }], ['Back', 'quiet', function () { tvStep('computer'); }]] }
    }[name];
    $('tv-head').textContent = V.head;
    $('tv-note').innerHTML = V.note || ''; $('tv-note').hidden = !V.note;
    var list = V.bullets ? 'ul' : 'ol';
    $('tv-steps').hidden = !V.steps;
    $('tv-steps').innerHTML = V.steps ? '<' + list + '>' + V.steps.map(function (t) { return '<li><span>' + t + '</span></li>'; }).join('') + '</' + list + '>' + (V.after ? '<p class="hint">' + V.after + '</p>' : '') : '';
    var acts = $('tv-acts'); acts.innerHTML = '';
    V.acts.forEach(function (a) {
      var b = make('button', 'btn ' + a[1], a[0]); b.type = 'button';
      b.addEventListener('click', a[2]); acts.appendChild(b);
    });
    $('tv-walk').hidden = isPhone;
    $('tv-walk-on').checked = walk() !== 'off';
    show('tv');
    dlg.scrollTop = 0;
    $('tv-head').focus({ preventScroll: true });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  $('tv-walk-on').addEventListener('change', function () { setWalk(this.checked ? 'on' : 'off'); });

  /* ------------------------------------------------- a phone as the TV */

  // The game's TV page, filling this phone. It runs inside this page rather than being opened, because
  // on an iPhone only the home-screen app has no address bar, and leaving the app's own address brings
  // the bar back. The page is laid out at a TV's size and shrunk to fit, so it looks like it does on a TV.
  var showing = null;          // { game, since, stop, tick }
  var castBox = $('cast'), frame = $('cast-frame'), wake = null;
  function fitCast() {
    if (!showing) return;
    var cs = getComputedStyle(castBox), w = castBox.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = castBox.clientHeight;
    var upright = h > w, k = h / 720;
    frame.style.width = Math.round(w / k) + 'px'; frame.style.height = '720px';
    frame.style.transform = 'scale(' + k + ')';
    $('cast-turn').hidden = !upright;
    frame.style.visibility = upright ? 'hidden' : '';
  }
  function stayAwake() {
    if (!showing || document.hidden || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then(function (l) { if (showing) wake = l; else l.release(); }).catch(function () { /* low battery */ });
  }
  function drawCast() {
    if (!showing) return;
    var g = showing.game, waited = Date.now() - showing.since;
    $('cast-head').textContent = showing.stuck ? (g.box || g.name) + ' isn’t answering. Turn the phone upright to stop, then try again.' : 'Setting up ' + (g.box || g.name);
    $('cast-bar').style.width = Math.min(94, 4 + 90 * waited / EXPECT_MS) + '%';
  }
  function cast(g) {
    dlg.close();
    showing = { game: g, since: Date.now(), stop: null, tick: setInterval(drawCast, 500), stuck: false };
    var mine = showing;
    castBox.hidden = false; $('cast-wait').hidden = false;
    document.documentElement.classList.add('casting');
    // Android can fill the screen and turn itself sideways. An iPhone can't, and doesn't need to in the app.
    if (!isIOS && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(function () { return screen.orientation.lock('landscape'); }).catch(function () { /* turn it by hand */ });
    }
    try { history.replaceState(null, '', '#tv-' + g.id); } catch (e) {}
    fitCast(); drawCast(); stayAwake();
    mine.stop = knock(g, function (state) {
      if (showing !== mine) return;
      if (state === 'stuck') { mine.stuck = true; drawCast(); }
      if (state !== 'ready') return;
      clearInterval(mine.tick);
      frame.onload = function () { $('cast-wait').hidden = true; };
      frame.src = withProfile(g.url + (g.tv || '/tv') + '?guide=1');
    });
  }
  function stopCast() {
    if (!showing) return;
    if (showing.stop) showing.stop();
    clearInterval(showing.tick);
    showing = null;
    frame.onload = null; frame.removeAttribute('src');
    if (wake) { wake.release().catch(function () {}); wake = null; }
    castBox.hidden = true;
    document.documentElement.classList.remove('casting');
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  $('cast-stop').addEventListener('click', stopCast);
  window.addEventListener('resize', fitCast);
  document.addEventListener('visibilitychange', stayAwake);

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
    $('view-tv').hidden = view !== 'tv';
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
    if (showing) return;      // closed to show the game on the TV: the address stays …/#tv-clue
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });   // tap outside the box

  // Coming back with the Back button: the box you left is still open. Start it fresh, so there
  // is no stale "Setting up…" screen and the game is checked again.
  window.addEventListener('pageshow', function (e) { if (e.persisted && open) openBox(open.game); });

  // …/#clue opens that box straight away, and …/#tv-clue goes on to getting it onto the TV.
  function fromHash() {
    var id = (location.hash || '').slice(1).toLowerCase(), toTv = id.indexOf('tv-') === 0;
    if (toTv) id = id.slice(3);
    var g = id && GAMES.filter(function (x) { return x.id === id; })[0];
    if (g && showing) stopCast();
    if (g && !(open && open.game === g)) openBox(g);
    if (g && toTv) tvStep(!isPhone ? 'computer' : isIOS && !installed() ? 'app' : 'mirror');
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
    var onPhone = isPhone || isIOS || isAndroid;
    var askInstall = null;    // Android/Chrome's own "install this app" prompt, kept for the Install button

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

  /* ------------------------------------------------- manage running games */

  // For the host: see which rooms are open in the games, and end old ones that got left running.
  // Each game's own server checks the admin PIN (the same one its admin panel uses) and ends the
  // room; the PIN is kept only while this box is open and never saved. The hidden game isn't here.
  //
  // A game that is asleep has no rooms, since they live in its memory. So nothing here waits for a
  // game to wake up: one that doesn't answer within a few seconds was asleep, and has nothing running.
  var manDlg = $('manage');
  if (manDlg) {
    var AWAKE_MS = 8000;         // no answer by now: it was asleep
    var ANSWER_MS = 15000;       // how long an awake game may take to list or end its rooms
    var WRONG_MAX = 3;           // games that must refuse a PIN before it is called wrong
    var SURE_MS = 6000;          // how long "tap again to end" stays up
    var LIVE_MS = 10000;         // live view: how often a game with open rooms is asked again
    var REST_MS = 60000;         // and one with nothing open, to catch a game that has just started
    var WATCH_MS = 10 * 60000;   // then it stops by itself: watching keeps free servers awake
    var mv = null;               // this look: { pin, run, found: game id -> { game, state, rooms, note } }
    var manSay = function (t) { if ($('man-status').textContent !== (t || '')) $('man-status').textContent = t || ''; };
    var manErr = function (t) { $('man-err').textContent = t || ''; };
    var manName = function (g) { return g.box || g.name; };
    var plural = function (n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); };

    var manAsk = function (g, what, body) {
      var ctl = window.AbortController ? new AbortController() : null;
      var guard = setTimeout(function () { if (ctl) ctl.abort(); }, ANSWER_MS);
      return fetch(g.url + '/admin/' + what, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
        .then(function (r) { return r.json(); })
        .then(function (d) { clearTimeout(guard); return d && typeof d === 'object' ? d : { ok: false, why: 'lost' }; },
              function () { clearTimeout(guard); return { ok: false, why: 'lost' }; });
    };
    // One knock, no second try: is this game up right now?
    var isAwake = function (g) {
      return new Promise(function (done) {
        var img = new Image(), t = setTimeout(function () { done(false); }, AWAKE_MS);
        img.onload = function () { clearTimeout(t); seenAwake[g.id] = Date.now(); done(true); };
        img.onerror = function () { clearTimeout(t); done(false); };
        img.src = g.url + '/qr.svg?u=hub&t=' + Date.now();
      });
    };

    var manReset = function (err) {
      if (mv) { mv.run = null; clearInterval(mv.timer); }
      mv = null; $('man-live').hidden = true;
      $('man-pin').value = ''; manErr(err); manSay('');
      $('man-found').innerHTML = ''; $('man-rest').innerHTML = '';
      $('man-start').hidden = false; $('man-look').hidden = true;
    };

    // Looks at these games. Until one game takes the PIN they are asked one at a time, and three refusals in a
    // row mean it is wrong, so a typo isn't counted against all of them. Once any game has taken it, the PIN is
    // right, and a game that refuses simply has a different one on Render: it is named, and the rest carry on.
    var manLook = function (games) {
      var run = {}, mine = mv, sure = false, no = 0, line = Promise.resolve(), left = games.length;
      mine.run = run; mine.found = {}; mine.size = games.length;
      clearInterval(mine.timer); mine.until = Date.now() + WATCH_MS; mine.last = 0;
      mine.timer = setInterval(manTick, 1000);
      games.forEach(function (g) { mine.found[g.id] = { game: g, state: 'asking', rooms: [] }; });
      drawMan();
      var still = function () { return mv === mine && mine.run === run; };
      var put = function (g, d) {
        if (!still()) return;
        var f = mine.found[g.id];
        if (d.ok) { f.state = 'ok'; f.rooms = d.rooms || []; f.watch = !!d.watch; mine.last = Date.now(); }
        else f.state = d.why;
        f.at = Date.now(); left--;
        if (d.why === 'pin') no++;
        if (!sure && no && (no >= WRONG_MAX || !left)) {
          manReset(games.length === 1 ? 'That’s not the PIN for ' + manName(g) + '.' : 'That’s not the PIN.');
          $('man-pin').focus(); return;
        }
        drawMan();
      };
      var ask = function (g) {
        return manAsk(g, 'rooms', { pin: mine.pin }).then(function (d) {
          if (!still()) return;
          if (d.ok) sure = true;
          put(g, d);
        });
      };
      games.forEach(function (g) {
        isAwake(g).then(function (up) {
          if (!still()) return;
          if (!up) return put(g, { ok: false, why: 'asleep' });
          if (sure) return ask(g);
          line = line.then(function () {
            if (!still()) return;
            var a = ask(g);
            return sure ? null : a;
          });
        });
      });
    };

    // The live view. Once a second: ask again whoever is due, and say how fresh the list is.
    // Nothing is asked while this page is out of sight, or once the watch is over.
    var manTick = function () {
      var mine = mv;
      if (!mine || !mine.found) return;
      var all = Object.keys(mine.found).map(function (id) { return mine.found[id]; });
      if (all.some(function (f) { return f.state === 'asking'; })) return;
      var now = Date.now(), over = now > mine.until;
      if (!over && !document.hidden) all.forEach(function (f) {
        if (f.busy || f.state === 'unset' || f.state === 'wait' || f.state === 'pin' || now - f.at < (f.rooms.length ? LIVE_MS : REST_MS)) return;
        f.busy = true;
        manAsk(f.game, 'rooms', { pin: mine.pin }).then(function (d) {
          f.busy = false; f.at = Date.now();
          if (mv !== mine || mine.found[f.game.id] !== f) return;
          if (f.ending) return;                              // that answer will be the newer one
          if (d.ok) { f.state = 'ok'; f.rooms = d.rooms || []; f.watch = !!d.watch; f.note = ''; mine.last = f.at; }
          else if (d.why === 'pin') { f.state = 'pin'; f.rooms = []; }
          else if (f.rooms.length) f.note = 'Couldn’t reach it just now, so this may be out of date.';
          drawLive();
        });
      });
      var ago = Math.round((now - mine.last) / 1000), live = $('man-live');
      live.hidden = !mine.last; live.classList.toggle('off', over);
      $('man-fresh').textContent = over ? 'Paused. This list is from ' + plural(Math.max(1, Math.round(ago / 60)), 'minute') + ' ago.'
        : 'Live, updated ' + (ago < 3 ? 'just now' : ago + ' seconds ago');
      $('man-more').hidden = !over;
    };
    // Redraws without pulling a button out from under a finger.
    var drawLive = function () {
      var found = $('man-found'), on = document.activeElement;
      if (found.querySelector('.sure')) return;
      var label = found.contains(on) ? on.getAttribute('aria-label') || on.textContent : '';
      drawMan();
      if (label) [].some.call(found.querySelectorAll('button'), function (b) {
        if ((b.getAttribute('aria-label') || b.textContent) !== label) return false;
        b.focus({ preventScroll: true }); return true;
      });
    };
    $('man-more').addEventListener('click', function () { if (mv) { mv.until = Date.now() + WATCH_MS; manTick(); } });

    // "Tap again" before anything is ended: there is no undo.
    var twice = function (b, sureText, run) {
      var plain = b.textContent, t = null;
      b.addEventListener('click', function () {
        if (b.disabled) return;
        if (!t) {
          b.textContent = sureText; b.classList.add('sure');
          t = setTimeout(function () { t = null; b.textContent = plain; b.classList.remove('sure'); }, SURE_MS);
          return;
        }
        clearTimeout(t); t = null;
        b.disabled = true; b.textContent = 'Ending'; run();
      });
    };
    var manEnd = function (g, codes) {
      var mine = mv, f = mine.found[g.id];
      f.ending = (f.ending || 0) + 1;
      return manAsk(g, 'end', { pin: mine.pin, codes: codes }).then(function (d) {
        f.ending--; f.at = Date.now();
        if (mv !== mine || mine.found[g.id] !== f) return 0;
        if (!d.ok) { f.note = d.why === 'wait' ? 'Too many wrong PINs. Wait ten minutes.' : 'Couldn’t reach it. Try again.'; return 0; }
        f.note = ''; f.rooms = d.rooms || [];
        return (d.ended || []).length;
      });
    };
    var ended = function (n) { manSay(n ? 'Ended ' + plural(n, 'game') + '.' : 'Nothing was ended.'); };

    // Watching a room: the game's own TV page in a frame, told by ?watch= to only look (ended.js in every game).
    // It is laid out at a TV's size and shrunk to fit. frame=view is what keeps the setup guide away.
    // The frame can't be touched, and isn't allowed to play sound.
    var watchDlg = $('watch'), seen = $('watch-frame'), eye = null, slow = null;
    var fitWatch = function () {
      var box = $('watch-pic'), k = Math.min(box.clientWidth / 1280, box.clientHeight / 720);
      if (!eye || !k) return;
      seen.style.transform = 'translate(' + (box.clientWidth - 1280 * k) / 2 + 'px,' + (box.clientHeight - 720 * k) / 2 + 'px) scale(' + k + ')';
    };
    var watchSay = function (t) { $('watch-msg').textContent = t; $('watch-wait').hidden = !t; };
    var watchRoom = function (g, code) {
      eye = { game: g, code: code };
      $('watch-h').textContent = manName(g) + ' · ' + code;
      watchSay('Opening the game');
      clearTimeout(slow); slow = setTimeout(function () { watchSay('Couldn’t open it. Stop watching, then try again.'); }, 20000);
      seen.src = g.url + (g.tv || '/tv') + '?watch=' + code + '&code=' + code + '&frame=view';
      watchDlg.showModal(); fitWatch();
    };
    window.addEventListener('message', function (e) {
      if (!eye || e.source !== seen.contentWindow || !e.data || e.data.code !== eye.code) return;
      if (e.data.gnWatch === 'on') { clearTimeout(slow); watchSay(''); }
      if (e.data.gnWatch === 'gone') { clearTimeout(slow); watchSay('This game isn’t running any more.'); }
    });
    window.addEventListener('resize', fitWatch);
    $('watch-stop').addEventListener('click', function () { watchDlg.close(); });
    watchDlg.addEventListener('close', function () { eye = null; clearTimeout(slow); seen.src = 'about:blank'; });

    var quiet = function (min) { return min < 1 ? 'active now' : min < 60 ? 'quiet for ' + min + ' min' : 'quiet for ' + plural(Math.round(min / 60), 'hour'); };
    // Everyone in the room, each marked connected or gone. A game on an older build only says how many are connected.
    var roomWho = function (r) {
      var line = make('span', 'manwho'), names = r.names || [];
      var who = r.who || names.map(function (n) { return { n: n, on: r.here >= r.players ? true : r.here ? null : false }; });
      who.slice(0, 12).forEach(function (w) {
        var one = make('span', 'manone' + (w.on ? ' on' : w.on === false ? ' gone' : ''), w.n);
        if (w.on !== null) one.appendChild(make('i', 'sr', w.on ? ' (connected)' : ' (gone)'));
        line.appendChild(one); line.appendChild(document.createTextNode(' '));
      });
      if (r.players > Math.min(12, who.length)) line.appendChild(make('span', 'manone', '+ ' + (r.players - Math.min(12, who.length)) + ' more'));
      if (!r.players) line.appendChild(make('span', 'manone', 'No players'));
      if (r.bots) line.appendChild(make('span', 'manone', '+ ' + plural(r.bots, 'bot')));
      return line;
    };
    var roomNow = function (r) {
      var on = r.here + r.screens;
      return (!on ? 'Left open' : r.started ? 'Playing' : 'In the lobby') + ' · ' + quiet(r.idle) + ' · ' +
        (on ? (r.players ? r.here + ' of ' + r.players + ' connected' : 'nobody has joined') + (r.screens ? ', ' + plural(r.screens, 'screen') : '') : 'nobody connected');
    };
    var namesOf = function (list) { return list.map(function (f) { return manName(f.game); }).join(', '); };

    var drawMan = function () {
      if (!mv || !mv.found) return;
      var all = Object.keys(mv.found).map(function (id) { return mv.found[id]; });
      var by = function (state) { return all.filter(function (f) { return f.state === state; }); };
      var busy = by('asking').length, on = by('ok').filter(function (f) { return f.rooms.length; });
      var count = on.reduce(function (n, f) { return n + f.rooms.length; }, 0);
      var found = $('man-found'), rest = $('man-rest'), one = all.length === 1 ? all[0] : null;
      var people = on.reduce(function (n, f) { return n + f.rooms.reduce(function (m, r) { return m + r.here; }, 0); }, 0);
      var heads = function (f) { return f.rooms.reduce(function (m, r) { return m + r.here; }, 0); };
      on.sort(function (a, b) { return heads(b) - heads(a); });     // where the people are comes first
      found.innerHTML = ''; rest.innerHTML = '';

      on.forEach(function (f) {
        var card = make('section', 'mangame'); paint(card, f.game.look);
        card.appendChild(make('h3', null, manName(f.game)));
        f.rooms.forEach(function (r) {
          var row = make('div', 'manroom'), words = make('div');
          row.appendChild(make('b', null, r.code));
          words.appendChild(roomWho(r));
          words.appendChild(make('span', 'mannow', roomNow(r)));
          row.appendChild(words);
          var b = make('button', 'btn danger', 'End'); b.type = 'button';
          b.setAttribute('aria-label', 'End ' + manName(f.game) + ' room ' + r.code);
          twice(b, 'Sure?', function () { manEnd(f.game, [r.code]).then(function (n) { if (mv) { drawMan(); ended(n); } }); });
          var acts = make('p', 'manacts');
          if (f.watch) {
            var see = make('button', 'btn', 'Watch'); see.type = 'button';
            see.setAttribute('aria-label', 'Watch ' + manName(f.game) + ' room ' + r.code);
            see.addEventListener('click', function () { watchRoom(f.game, r.code); });
            acts.appendChild(see);
          }
          acts.appendChild(b); row.appendChild(acts); card.appendChild(row);
        });
        if (f.note) card.appendChild(make('p', 'mannote', f.note));
        found.appendChild(card);
      });
      if (count > 1 && !busy) {
        var every = make('button', 'btn danger', 'End all ' + count + ' games'); every.type = 'button';
        twice(every, 'Tap again to end all ' + count, function () {
          Promise.all(on.map(function (f) { return manEnd(f.game, f.rooms.map(function (r) { return r.code; })); }))
            .then(function (n) { if (mv) { drawMan(); ended(n.reduce(function (a, b) { return a + b; }, 0)); } });
        });
        found.appendChild(every);
      }

      if (busy) manSay(one ? 'Checking ' + manName(one.game) + '.' : 'Checking. ' + busy + ' of ' + all.length + ' still to answer.');
      else if (count) manSay((people ? plural(people, 'person').replace('persons', 'people') : 'Nobody') + ' playing right now, ' + plural(count, 'game') + ' open.');
      else if (one && one.state === 'asleep') manSay(manName(one.game) + ' is asleep, so nothing is running in it.');
      else if (one && one.state === 'ok') manSay('Nothing is running in ' + manName(one.game) + '.');
      else manSay(one || by('unset').length + by('pin').length + by('wait').length + by('lost').length ? '' : 'Nothing is running.');

      var say = function (list, text) { if (list.length) rest.appendChild(make('p', 'mannote', text)); };
      if (!busy) {
        say(by('unset'), 'No admin PIN is set on Render for ' + namesOf(by('unset')) + ', so ' + (by('unset').length === 1 ? 'it' : 'they') + ' can’t be checked or ended from here.');
        say(by('pin'), namesOf(by('pin')) + (by('pin').length === 1 ? ' has' : ' have') + ' a different admin PIN on Render, so ' + (by('pin').length === 1 ? 'it' : 'they') + ' can’t be checked with this one.');
        say(by('wait'), 'Too many wrong PINs on ' + namesOf(by('wait')) + '. Wait ten minutes.');
        say(by('lost'), 'Couldn’t check ' + namesOf(by('lost')) + '. Try again in a minute.');
        var none = all.length - on.length - by('unset').length - by('pin').length - by('wait').length - by('lost').length;
        if (!one && none && all.length !== none) say([1], 'Nothing is running in the other ' + plural(none, 'game') + '.');
      }
    };

    var manList = $('man-games');
    GAMES.forEach(function (g) {
      var b = make('button', 'joingame'); b.type = 'button';
      paint(b, g.look);
      if (g.look && g.look.art) { var im = make('img'); im.src = g.look.art; im.alt = ''; im.width = 30; im.height = 30; b.appendChild(im); }
      b.appendChild(make('span', null, manName(g)));
      b.addEventListener('click', function () { manLook([g]); manDlg.scrollTop = 0; });
      manList.appendChild(b);
    });
    $('man-all').addEventListener('click', function () { manLook(GAMES); });
    $('man-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = $('man-pin').value.trim();
      if (!pin) return manErr('Type the admin PIN first.');
      manErr(''); mv = { pin: pin, run: null, found: null };
      $('man-pin').value = '';
      $('man-start').hidden = true; $('man-look').hidden = false;
      $('man-all').focus({ preventScroll: true }); manDlg.scrollTop = 0;
    });
    var openMan = function () { manReset(''); if (!manDlg.open) manDlg.showModal(); $('man-pin').focus(); };
    $('manage-open').addEventListener('click', openMan);
    manDlg.addEventListener('close', function () { manReset(''); });
    manDlg.addEventListener('click', function (e) { if (e.target === manDlg) manDlg.close(); });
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
