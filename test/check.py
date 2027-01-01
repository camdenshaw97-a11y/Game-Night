"""Opens the hub in a real browser and checks that it works.

    python3 test/check.py            (from the repo folder; needs Python's playwright and Chrome)

The live games can't be reached from a test, so each game's address is answered here by a stand-in
that behaves like Render does: awake (answers at once), asleep-then-up (a "starting…" web page for
a few seconds, then the real thing), held (holds the request open, then answers) or dead (never right).
Screenshots land in test/shots/."""

import json, functools, http.server, os, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / 'public'
SHOTS = ROOT / 'test' / 'shots'
SHOTS.mkdir(exist_ok=True)
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>'

results = []
def check(name, ok, extra=''):
    results.append(ok)
    print(('  ok   ' if ok else '  FAIL ') + name + (('  [' + str(extra) + ']') if extra and not ok else ''))

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=str(PUB))
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, 'http://127.0.0.1:%d/' % s.server_address[1]

class Games:
    """Stand-ins for the game servers."""
    def __init__(self):
        self.mode = {}        # host -> 'awake' | 'dead' | 'held' | ('asleep', seconds)
        self.first = {}       # host -> time of first knock
        self.knocks = {}      # host -> count
        self.held = []        # requests being held open
        self.rooms = {}       # host -> list of open rooms for /rooms, or None for a game too old to answer
        self.running = {}     # host -> rooms for the admin panel, 'unset' for no PIN, or None for an older build
        self.asked = {}       # host -> how many times /rooms was asked
    def release(self):
        for r in self.held: r.fulfill(status=200, content_type='image/svg+xml', body=SVG)
        self.held = []
    def release_bad(self):
        for r in self.held: r.fulfill(status=502, content_type='text/html', body='<h1>Bad gateway</h1>')
        self.held = []
    def handle(self, route):
        req = route.request
        host = req.url.split('/')[2]
        path = '/' + req.url.split('/', 3)[3] if req.url.count('/') > 2 else '/'
        mode = self.mode.get(host, 'awake')
        if path.startswith('/unlock'):
            cors = {'access-control-allow-origin': '*'}
            if req.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
            self.unlocks = getattr(self, 'unlocks', 0) + 1
            body = req.post_data or ''
            if '"pin":"1357"' in body.replace(' ', ''):
                return route.fulfill(status=200, headers=cors, content_type='application/json', body='{"ok":true,"ticket":"T1"}')
            return route.fulfill(status=403, headers=cors, content_type='application/json', body='{"ok":false,"why":"wrong"}')
        if path.startswith('/admin/'):
            body = json.loads(req.post_data or '{}')
            self.admin = getattr(self, 'admin', []) + [(host, path, body)]
            rooms = self.running.get(host, [])
            if rooms is None: return route.fulfill(status=404, content_type='text/plain', body='Not found')   # an older build
            if rooms == 'unset': d = {'ok': False, 'why': 'unset'}
            elif body.get('pin') != getattr(self, 'pins', {}).get(host, '2468'): d = {'ok': False, 'why': 'pin'}
            else:
                gone = [r['code'] for r in rooms if path == '/admin/end' and r['code'] in body['codes']]
                rooms = self.running[host] = [r for r in rooms if r['code'] not in gone]
                d = {'ok': True, 'ended': gone, 'rooms': rooms, 'watch': host.startswith('clue')}
            return route.fulfill(status=200, headers={'access-control-allow-origin': '*'}, content_type='application/json', body=json.dumps(d))
        if path.startswith('/rooms'):
            self.asked[host] = self.asked.get(host, 0) + 1
            rooms = self.rooms.get(host, [])
            if rooms is None: return route.fulfill(status=404, content_type='text/plain', body='Not found')
            return route.fulfill(status=200, headers={'access-control-allow-origin': '*'}, content_type='application/json',
                                 body=__import__('json').dumps({'rooms': rooms}))
        if path.startswith('/qr.svg'):
            self.knocks[host] = self.knocks.get(host, 0) + 1
            self.first.setdefault(host, time.time())
            since = time.time() - self.first[host]
            if mode == 'dead':
                return route.fulfill(status=502, content_type='text/html', body='<h1>Bad gateway</h1>')
            if isinstance(mode, tuple) and mode[0] == 'asleep' and since < mode[1]:
                return route.fulfill(status=200, content_type='text/html', body='<h1>Your service is starting…</h1>')
            if mode == 'held':           # Render holding the request while the server starts
                self.held.append(route); return
            return route.fulfill(status=200, content_type='image/svg+xml', body=SVG)
        return route.fulfill(status=200, content_type='text/html', body='<title>game</title><h1 id="landed">' + host + path + '</h1>')

def new_page(browser, games, phone=False, errors=None, block_sw=True):
    kw = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True) if phone \
        else dict(viewport={'width': 1440, 'height': 900})
    ctx = browser.new_context(service_workers='block' if block_sw else 'allow', **kw)
    ctx.route('**://*.onrender.com/**', games.handle)
    # Profiles off unless a check switches them on (never touch the real database from tests).
    ctx.route('**/profiles-config.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body='window.GN_PROFILES = {};'))
    page = ctx.new_page()
    if errors is not None:
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
    return page

def back(page):
    """Back from a game: the shelf returns with the box you left still open. Close it."""
    page.go_back(); page.wait_for_selector('.box')
    page.wait_for_selector('#box[open]', timeout=3000)
    page.keyboard.press('Escape')
    page.wait_for_selector('#box:not([open])', state='attached')

def main():
    srv, base = serve()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])

        # ---- the shelf, on a computer
        games, errors = Games(), []
        page = new_page(browser, games, errors=errors)
        page.goto(base); page.wait_for_load_state('networkidle')
        page.evaluate('document.fonts.ready')
        n = page.locator('.box').count()
        listed = page.evaluate('GAMES.length')
        check('every game in games.js has a box (%d)' % listed, n == listed and n >= 11, n)
        html = (PUB / 'index.html').read_text()
        missing = [g for g in page.evaluate('GAMES.map(g => g.url)') if g not in html]
        check('every game is also in the no-JavaScript list', missing == [], missing)
        check('version matches in hub.js, package.json and index.html', page.inner_text('#ver') == __import__('json').loads((ROOT / 'package.json').read_text())['version'] and html.count('?v=' + page.inner_text('#ver')) == 5)
        check('every box picture loaded', page.evaluate("[...document.querySelectorAll('.box img')].every(i => i.complete && i.naturalWidth > 0)"))
        check('fonts loaded', page.evaluate("['800 20px Bricolage','20px Anton','800 20px Cinzel','20px \"Lilita One\"','20px \"Germania One\"','800 20px Fraunces','20px Righteous','20px Shrikhand','20px \"Bagel Fat One\"','20px Bungee','20px \"DM Serif Display\"','20px \"Abril Fatface\"','20px \"Bowlby One\"','20px Fredoka'].every(f => document.fonts.check(f))"))
        check('no box name is clipped', page.evaluate("[...document.querySelectorAll('.box')].every(b => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1) && [...document.querySelectorAll('.box .name')].every(n => n.scrollWidth <= n.clientWidth + 1)"))
        check('nothing woken just by visiting', sum(games.knocks.values()) == 0, games.knocks)
        check('profiles off: no Player profiles button', page.is_hidden('#players-open'))
        check('page does not scroll sideways', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        page.screenshot(path=str(SHOTS / 'desktop.png'), full_page=True)

        # ---- an awake game opens straight away, on the TV page
        page.locator('.box', has_text='Friend Feud').click()
        page.wait_for_selector('#status[data-state="ready"]', timeout=3000)
        check('awake game says ready', page.inner_text('#status-text') == 'Awake and ready')
        check('address ends in #feud', page.url.endswith('#feud'))
        check('computer: main button is the big screen', page.text_content('#act-main') == 'Put it on this screen')
        page.wait_for_timeout(350); page.screenshot(path=str(SHOTS / 'desktop-box.png'))
        page.click('#act-main'); page.wait_for_selector('#view-tv:not([hidden])')
        check('computer: asks if it is on the TV before opening the game', page.text_content('#tv-head') == 'Is this computer on the TV?', page.text_content('#tv-head'))
        page.screenshot(path=str(SHOTS / 'desktop-tv.png'))
        page.locator('#tv-acts .btn', has_text='show me how').click()
        check('…and shows how: a cable, or without one', 'HDMI' in page.inner_text('#tv-steps') and 'Without a cable' in page.inner_text('#tv-steps'), page.inner_text('#tv-steps'))
        page.screenshot(path=str(SHOTS / 'desktop-tv-how.png'))
        page.click('#tv-acts .main'); page.wait_for_selector('#landed')
        check('lands on the game\'s TV page', page.inner_text('#landed') == 'feudnight.onrender.com/tv', page.inner_text('#landed'))
        page.go_back(); page.wait_for_selector('#box[open]')
        check('back button returns to the shelf with that box open', page.locator('.box').count() == n and page.inner_text('#box-name') == 'Friend Feud')
        check('…and it is on the box, not a stale waiting screen', page.is_visible('#view-info'))
        page.keyboard.press('Escape')

        # ---- only the opened game is woken
        check('only Feud was knocked on', set(games.knocks) == {'feudnight.onrender.com'}, games.knocks)

        # ---- an asleep game: waiting screen, then it opens by itself
        games.mode['clue-4fcu.onrender.com'] = ('asleep', 6)
        page.locator('.box', has_text='Friend Clue').click()
        page.wait_for_selector('#status[data-state="waking"]', timeout=4000)
        check('asleep game says waking', 'Waking it up' in page.inner_text('#status-text'))
        page.click('#act-other')
        page.wait_for_selector('#view-wait:not([hidden])')
        check('waiting screen names the game', page.text_content('#wait-head') == 'Setting up Friend Clue', page.text_content('#wait-head'))
        page.screenshot(path=str(SHOTS / 'desktop-waiting.png'))
        page.wait_for_selector('#landed', timeout=15000)
        check('opens by itself once up, on the player page', page.inner_text('#landed') == 'clue-4fcu.onrender.com/', page.inner_text('#landed'))
        check('kept knocking while it was asleep', games.knocks['clue-4fcu.onrender.com'] >= 3, games.knocks)
        back(page)

        # ---- a game that holds the request while it starts
        games.mode['bingo-9asx.onrender.com'] = 'held'
        page.locator('.box', has_text='Friend Bingo').click()
        page.click('#act-main'); page.click('#tv-acts .main')
        page.wait_for_selector('#view-wait:not([hidden])')
        page.wait_for_timeout(3000)
        check('still waiting while the request is held', page.is_visible('#view-wait') and page.locator('#landed').count() == 0)
        games.release()
        page.wait_for_selector('#landed', timeout=5000)
        check('slow-to-answer game opens when it answers', page.inner_text('#landed') == 'bingo-9asx.onrender.com/tv')
        check('one knock was enough', games.knocks['bingo-9asx.onrender.com'] == 1, games.knocks)
        games.mode['bingo-9asx.onrender.com'] = 'awake'
        back(page)

        # ---- cancel, and closing the box stops the knocking
        games.mode['friend-monopoly.onrender.com'] = 'dead'
        page.locator('.box', has_text='Friend Monopoly').click()
        page.click('#act-main'); page.click('#tv-acts .main'); page.wait_for_selector('#view-wait:not([hidden])')
        page.click('#wait-cancel')
        check('cancel goes back to the box', page.is_visible('#view-info') and not page.is_visible('#view-wait'))
        page.keyboard.press('Escape')
        check('Escape closes the box', not page.evaluate("document.getElementById('box').open"))
        page.wait_for_timeout(100); href = page.evaluate('location.href'); check('address has no # after closing', '#' not in href, href)
        before = games.knocks.get('friend-monopoly.onrender.com', 0); time.sleep(3.5)
        check('closing the box stops the knocking', games.knocks.get('friend-monopoly.onrender.com', 0) == before)
        check('no errors on the page', [e for e in errors if 'onrender.com' not in e and '502' not in e] == [], errors)
        page.context.close()

        # ---- the walkthrough can be switched off, and that goes along to the game
        page = new_page(browser, Games())
        page.goto(base + '#tv-feud'); page.wait_for_selector('#view-tv:not([hidden])')
        check('computer: …/#tv-feud goes straight to getting it on the TV', page.text_content('#tv-head') == 'Is this computer on the TV?')
        page.uncheck('#tv-walk-on'); page.click('#tv-acts .main'); page.wait_for_selector('#landed')
        check('walkthrough off: the game is told', page.inner_text('#landed') == 'feudnight.onrender.com/tv?guide=0', page.inner_text('#landed'))
        page.goto(base); page.locator('.box', has_text='Friend Feud').click(); page.click('#act-main'); page.wait_for_selector('#landed')
        check('walkthrough off: no question next time', page.inner_text('#landed') == 'feudnight.onrender.com/tv?guide=0', page.inner_text('#landed'))
        page.context.close()

        # ---- a dead game: says so, offers a way through (clock run fast)
        games = Games(); games.mode['friend-jeopardy.onrender.com'] = 'dead'
        page = new_page(browser, games)
        page.clock.install()
        games.mode['friend-jeopardy.onrender.com'] = 'held'
        t0 = time.time(); page.goto(base + '#jeopardy'); took = time.time() - t0
        page.wait_for_selector('#box[open]')
        check('a sleeping game does not hold up the page loading', took < 5, took)
        games.mode['friend-jeopardy.onrender.com'] = 'dead'; games.release_bad()
        check('…/#jeopardy opens that box', page.inner_text('#box-name') == 'Friend Jeopardy')
        check('the box header is one tidy row', page.evaluate("(() => { const a = document.getElementById('box-art').getBoundingClientRect(), s = document.querySelector('.shut').getBoundingClientRect(), h = document.getElementById('box-name').getBoundingClientRect(); return s.left > h.left && h.left > a.left && s.top < a.bottom; })()"))
        page.click('#act-main'); page.click('#tv-acts .main')
        page.clock.run_for(13000)
        check('"Open it anyway" appears after a while', page.is_visible('#wait-anyway'))
        check('…and points at the TV page', page.get_attribute('#wait-anyway', 'href') == 'https://friend-jeopardy.onrender.com/tv')
        page.clock.run_for(140000)
        check('gives up after 2½ minutes and says so', 'taking longer than usual' in page.text_content('#wait-head'), page.text_content('#wait-head'))
        page.screenshot(path=str(SHOTS / 'desktop-stuck.png'))
        page.context.close()

        # ---- join a game: by code, by picking, wrong codes, and only one game woken
        games, errors = Games(), []
        page = new_page(browser, games, errors=errors)
        page.goto(base); page.wait_for_load_state('networkidle')
        check('Join a game button is at the top', page.is_visible('#join-open') and page.text_content('#join-open') == 'Join a game')
        letters = page.evaluate('GAMES.map(g => g.code)')
        check('every game has its own code letter', all(letters) and len(set(letters)) == len(letters), letters)
        check('codes are one letter, or two letters starting with A (never A alone, never AQ)',
              all((len(c) == 1 and c != 'A') or (len(c) == 2 and c[0] == 'A' and c != 'AQ') for c in letters), letters)
        page.click('#join-open'); page.wait_for_selector('#join[open]')
        check('the code box has the focus', page.evaluate("document.activeElement.id") == 'join-code')
        check('the pick list holds every game on the shelf', page.locator('#join-games .joingame').count() == n)
        check('the hidden game is not in the pick list', 'Spicy' not in page.inner_text('#join'))
        check('opening it wakes nothing', sum(games.knocks.values()) == 0, games.knocks)
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'desktop-join.png'))
        page.fill('#join-code', 'ab'); page.keyboard.press('Enter')
        check('a short code says so', page.inner_text('#join-err') == 'Room codes are four letters.', page.inner_text('#join-err'))
        page.fill('#join-code', 'aqqq'); page.keyboard.press('Enter')   # no game's codes start with a vowel
        check('a code no game makes says so, and wakes nothing', 'doesn’t match any game' in page.inner_text('#join-err') and sum(games.knocks.values()) == 0, page.inner_text('#join-err'))
        games.rooms['clue-4fcu.onrender.com'] = [{'code': 'CKLM', 'players': 3, 'started': False, 'idle': 0}]
        page.fill('#join-code', 'cqqq'); page.keyboard.press('Enter')
        page.wait_for_function("document.getElementById('join-head').textContent.startsWith('No room')")
        check('a code that isn\'t open in that game says so', page.text_content('#join-head') == 'No room CQQQ in Friend Clue', page.text_content('#join-head'))
        check('…and only Clue was woken', set(games.knocks) == {'clue-4fcu.onrender.com'}, games.knocks)
        page.screenshot(path=str(SHOTS / 'desktop-join-wrong.png'))
        page.click('#join-back')
        games.mode['settlers-of-friends.onrender.com'] = ('asleep', 4)
        games.rooms['settlers-of-friends.onrender.com'] = [{'code': 'SKLM', 'players': 3, 'started': False, 'idle': 0}]
        page.evaluate('location.hash = "#join"')
        page.fill('#join-code', 's k l m'); page.keyboard.press('Enter')
        page.wait_for_selector('#join-wait:not([hidden])')
        check('waits for the game to wake', page.text_content('#join-head') == 'Finding room SKLM', page.text_content('#join-head'))
        page.wait_for_selector('#landed', timeout=15000)
        check('a right code lands in that room on the player page', page.inner_text('#landed') == 'settlers-of-friends.onrender.com/?code=SKLM', page.inner_text('#landed'))
        page.go_back(); page.wait_for_selector('.box')
        page.keyboard.press('Escape')

        # picking a game: one room goes straight in, several are listed, none says so
        games.rooms['bingo-9asx.onrender.com'] = [{'code': 'BXYZ', 'players': 4, 'started': True, 'idle': 1}]
        page.evaluate('location.hash = "#join"'); page.wait_for_selector('#join[open]')
        page.locator('#join-games .joingame', has_text='Friend Bingo').click()
        page.wait_for_selector('#landed', timeout=8000)
        check('picking a game with one room goes straight in', page.inner_text('#landed') == 'bingo-9asx.onrender.com/?code=BXYZ', page.inner_text('#landed'))
        page.go_back(); page.wait_for_selector('.box')
        if page.evaluate("document.getElementById('join').open"): page.keyboard.press('Escape')
        games.rooms['friend-jeopardy.onrender.com'] = [{'code': 'JBCD', 'players': 2, 'started': False, 'idle': 0}, {'code': 'JFGH', 'players': 5, 'started': True, 'idle': 3}]
        page.click('#join-open')
        page.locator('#join-games .joingame', has_text='Friend Jeopardy').click()
        page.wait_for_selector('#join-rooms .joinroom')
        check('several rooms are listed to pick from', page.locator('#join-rooms .joinroom').count() == 2)
        check('…each with its code and who is in', 'JFGH' in page.inner_text('#join-rooms') and '5 players · playing' in page.inner_text('#join-rooms'), page.inner_text('#join-rooms'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'desktop-join-pick.png'))
        page.locator('#join-rooms .joinroom', has_text='JFGH').click(); page.wait_for_selector('#landed')
        check('picking a room lands in it', page.inner_text('#landed') == 'friend-jeopardy.onrender.com/?code=JFGH', page.inner_text('#landed'))
        page.go_back(); page.wait_for_selector('.box')
        if page.evaluate("document.getElementById('join').open"): page.keyboard.press('Escape')
        page.click('#join-open')
        page.locator('#join-games .joingame', has_text='Friend Wheel').click()
        page.wait_for_function("document.getElementById('join-head').textContent.startsWith('Nobody')")
        check('a game nobody has started says so', page.text_content('#join-head') == 'Nobody is playing Friend Wheel yet', page.text_content('#join-head'))
        check('…and offers to open it', page.get_attribute('#join-anyway', 'href') == 'https://wheel-of-fortune-ov4a.onrender.com/')
        page.click('#join-back')
        # a game too old to list its rooms: hand the code to the game itself
        games.rooms['friend-monopoly.onrender.com'] = None
        page.fill('#join-code', 'MABC'); page.keyboard.press('Enter'); page.wait_for_selector('#landed')
        check('a game that can\'t list rooms still gets the code', page.inner_text('#landed') == 'friend-monopoly.onrender.com/?code=MABC', page.inner_text('#landed'))
        page.goto(base + '?code=fqrs'); page.wait_for_selector('#join[open]')
        page.wait_for_function("document.getElementById('join-head').textContent.startsWith('No room')")
        check('a link with ?code= looks for that room', page.text_content('#join-head') == 'No room FQRS in Friend Feud', page.text_content('#join-head'))
        check('the hidden game was never asked', 'spicy-bingo.onrender.com' not in games.knocks and 'spicy-bingo.onrender.com' not in games.asked)
        check('no errors around joining', [e for e in errors if '404' not in e] == [], errors)
        page.context.close()

        # ---- ending games that were left running
        games, errors = Games(), []
        page = new_page(browser, games, errors=errors)
        page.goto(base); page.wait_for_load_state('networkidle')
        page.click('#manage-open'); page.wait_for_selector('#manage[open]')
        check('manage: asks for the PIN and wakes nothing', page.is_visible('#man-pin') and page.is_hidden('#man-look') and sum(games.knocks.values()) == 0)
        room = lambda code, **kw: dict({'code': code, 'names': ['Ann', 'Ben'], 'players': 2, 'here': 0, 'bots': 0, 'screens': 1, 'started': True, 'idle': 130}, **kw)
        games.running = {'clue-4fcu.onrender.com': [room('CKLM'), room('CXYZ', here=2, screens=1, bots=1, idle=0, started=False)],
                         'bingo-9asx.onrender.com': [room('BXYZ', names=[], players=0, screens=0, idle=40)],
                         'feudnight.onrender.com': 'unset', 'friend-monopoly.onrender.com': None}
        for host in ('friends-wild.onrender.com', 'friend-code.onrender.com'): games.mode[host] = 'dead'
        page.fill('#man-pin', '1111'); page.keyboard.press('Enter')
        page.click('#man-all'); page.wait_for_function("document.getElementById('man-err').textContent")
        check('manage: a wrong PIN goes back to the PIN, and was tried on three games, not all', page.inner_text('#man-err') == 'That’s not the PIN.' and page.is_visible('#man-pin') and len([a for a in games.admin if a[0] not in ('feudnight.onrender.com', 'friend-monopoly.onrender.com')]) == 3, games.admin)
        games.pins = {'household-names.onrender.com': '9753', 'friend-jeopardy.onrender.com': '9753'}   # two games with a PIN of their own; one is asked early on
        page.fill('#man-pin', '2468'); page.keyboard.press('Enter')
        page.locator('#man-games .joingame', has_text='Household Names').click(); page.wait_for_function("document.getElementById('man-err').textContent")
        check('manage: one game on its own says whose PIN it isn\'t', page.inner_text('#man-err') == 'That’s not the PIN for Household Names.')
        page.fill('#man-pin', '2468'); page.keyboard.press('Enter')
        page.locator('#man-games .joingame', has_text='Friends Wild').click()
        page.wait_for_function("/asleep/.test(document.getElementById('man-status').textContent)")
        check('manage: a sleeping game has nothing running', page.inner_text('#man-status') == 'Friends Wild is asleep, so nothing is running in it.')
        page.click('#man-all'); page.wait_for_function("/playing right now/.test(document.getElementById('man-status').textContent)")
        check('manage: every open room is listed', page.inner_text('#man-status') == '2 people playing right now, 3 games open.' and page.locator('.manroom').count() == 3, page.inner_text('#man-status'))
        words = page.inner_text('#man-found')
        check('manage: says who is in and how long it has been quiet', '+ 1 bot' in words and 'Playing · quiet for 2 hours · 0 of 2 connected, 1 screen' in words and 'In the lobby · active now · 2 of 2 connected, 1 screen' in words and 'Left open' in words and 'nobody connected' in words, words)
        names = lambda code, kind: [t.split(' (')[0] for t in page.locator('.manroom', has_text=code).locator('.manone.' + kind).all_text_contents()]
        check('manage: marks who is connected and who has gone', names('CXYZ', 'on') == ['Ann', 'Ben'] and names('CKLM', 'gone') == ['Ann', 'Ben'])
        check('manage: the game with people in it comes first', 'CXYZ' in page.locator('.mangame').first.inner_text())
        asked = lambda host: len([a for a in games.admin if a[0].startswith(host)])
        was, quiet_was = asked('clue'), asked('friendship')
        games.running['clue-4fcu.onrender.com'][1] = room('CXYZ', names=['Ann', 'Ben', 'Cy'], who=[{'n': 'Ann', 'on': True}, {'n': 'Cy', 'on': True}, {'n': 'Ben', 'on': False}], players=3, here=2, idle=0)
        page.wait_for_function("/Cy/.test(document.getElementById('man-found').textContent)", timeout=15000)
        check('manage: the list follows along by itself', names('CXYZ', 'on') == ['Ann', 'Cy'] and names('CXYZ', 'gone') == ['Ben'] and asked('clue') > was and page.inner_text('#man-fresh').startswith('Live'))
        check('manage: games with nothing open are left alone for longer', asked('friendship') == quiet_was)
        rest = page.inner_text('#man-rest')
        check('manage: a game with another PIN is named, and doesn\'t send you back', 'Household Names' in rest and 'have a different admin PIN' in rest and page.is_hidden('#man-pin'), rest)
        check('manage: and isn\'t asked again and again', len([a for a in games.admin if a[0].startswith('household') and a[2]['pin'] == '2468']) == 2)
        check('manage: names the games it can\'t manage', 'No admin PIN is set on Render for Friend Feud' in rest and 'Couldn’t check Friend Monopoly' in rest and 'Nothing is running in the other' in rest, rest)
        page.evaluate("document.getElementById('manage').scrollTop = 0"); page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'desktop-manage.png'))
        check('manage: only games that can be watched say so', page.locator('.manroom', has_text='Watch').count() == 2 and page.locator('.manroom').count() == 3)
        page.locator('.manroom', has_text='CXYZ').locator('button', has_text='Watch').click(); page.wait_for_selector('#watch[open]')
        src = page.get_attribute('#watch-frame', 'src')
        check('watch: opens the TV page, only to look', src == 'https://clue-4fcu.onrender.com/tv?watch=CXYZ&code=CXYZ&frame=view' and page.inner_text('#watch-h') == 'Friend Clue · CXYZ', src)
        page.evaluate("window.postMessage({ gnWatch: 'on', code: 'CXYZ' }, '*')"); page.wait_for_timeout(100)
        check('watch: only listens to the game itself', page.inner_text('#watch-msg').lower() == 'opening the game')
        said = lambda what: page.frame(url='**/tv?watch=*').evaluate("parent.postMessage({ gnWatch: '%s', code: 'CXYZ' }, '*')" % what)
        said('on'); page.wait_for_selector('#watch-wait', state='hidden')
        said('gone'); page.wait_for_selector('#watch-wait', state='visible')
        check('watch: says when the game is over', 'isn’t running any more' in page.inner_text('#watch-msg').lower())
        page.click('#watch-stop'); page.wait_for_selector('#watch', state='hidden')
        check('watch: stopping goes back to the list', page.is_visible('#man-found') and page.get_attribute('#watch-frame', 'src') == 'about:blank')
        end = page.locator('.manroom', has_text='CKLM').locator('.danger')
        end.click(); page.wait_for_timeout(100)
        check('manage: the first tap only asks', end.inner_text() == 'Sure?' and len(games.running['clue-4fcu.onrender.com']) == 2)
        end.click(); page.wait_for_function("document.getElementById('man-status').textContent === 'Ended 1 game.'")
        check('manage: the second tap ends that room only', [r['code'] for r in games.running['clue-4fcu.onrender.com']] == ['CXYZ'] and 'CKLM' not in page.inner_text('#man-found') and page.locator('.manroom').count() == 2)
        every = page.locator('#man-found > .btn'); every.click(); every.click()
        page.wait_for_function("document.getElementById('man-status').textContent === 'Ended 2 games.'")
        check('manage: all of them at once', games.running['clue-4fcu.onrender.com'] == [] and games.running['bingo-9asx.onrender.com'] == [] and page.locator('.manroom').count() == 0)
        check('manage: the PIN is not kept', page.evaluate("!JSON.stringify(Object.assign({}, localStorage, sessionStorage)).includes('2468') && !location.href.includes('2468') && !document.getElementById('man-pin').value"))
        page.keyboard.press('Escape'); page.click('#manage-open')
        check('manage: closing it asks for the PIN again', page.is_visible('#man-pin') and page.is_hidden('#man-look'))
        check('manage: the hidden game was never asked', not [a for a in games.admin if 'spicy' in a[0]] and 'spicy-bingo.onrender.com' not in games.knocks)
        check('manage: no errors', [e for e in errors if '404' not in e and '502' not in e and 'CORS' not in e and 'ERR_FAILED' not in e] == [], errors)
        page.context.close()

        # ---- the hidden game behind the lock
        games, errors = Games(), []
        page = new_page(browser, games, errors=errors)
        page.goto(base); page.wait_for_load_state('networkidle')
        body = page.inner_text('body')
        check('the hidden game is not named anywhere on the page', 'Spicy' not in body and 'spicy' not in page.inner_text('.rack'))
        check('the lock is in the footer', page.is_visible('#keyhole'))
        page.click('#keyhole'); page.wait_for_selector('#pin[open]')
        page.wait_for_function("document.getElementById('pin-note').textContent === 'Enter the PIN.'")
        for k in '9999': page.keyboard.press(k)
        page.keyboard.press('Enter')
        page.wait_for_function("document.getElementById('pin-err').textContent.length > 0")
        check('a wrong PIN says so', page.inner_text('#pin-err') == 'That’s not it.', page.inner_text('#pin-err'))
        check('…and nothing opens', page.is_hidden('#pin-go'))
        for k in '1357': page.click('#pin-pad button[data-n="%s"]' % k)
        page.click('#pin-pad button[data-k="go"]')
        page.wait_for_selector('#pin-go:not([hidden])')
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'desktop-pin.png'))
        check('the right PIN offers the way in', page.text_content('#pin-main') == 'Put it on this screen')
        check('the PIN was checked by the game, twice in all', getattr(games, 'unlocks', 0) == 2, getattr(games, 'unlocks', 0))
        page.click('#pin-main'); page.wait_for_selector('#landed')
        check('lands on the hidden game\'s big screen with the ticket', page.inner_text('#landed') == 'spicy-bingo.onrender.com/tv?ticket=T1', page.inner_text('#landed'))
        check('no errors around the PIN pad', [e for e in errors if '403' not in e] == [], errors)
        page.context.close()

        # ---- on a phone
        games = Games()
        page = new_page(browser, games, phone=True)
        page.goto(base); page.wait_for_load_state('networkidle'); page.evaluate('document.fonts.ready')
        check('phone: page does not scroll sideways', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        check('phone: no box name is clipped', page.evaluate("[...document.querySelectorAll('.box')].every(b => b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1) && [...document.querySelectorAll('.box .name')].every(n => n.scrollWidth <= n.clientWidth + 1)"))
        page.screenshot(path=str(SHOTS / 'phone.png'), full_page=True)
        page.locator('.box', has_text='Settlers of Friends').tap()
        page.wait_for_selector('#status[data-state="ready"]')
        check('phone: main button plays on the phone', page.text_content('#act-main') == 'Play on this phone', page.text_content('#act-main'))
        check('phone: the box fits the screen', page.evaluate("(() => { const r = document.getElementById('box').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })()"))
        page.wait_for_timeout(350); page.screenshot(path=str(SHOTS / 'phone-box.png'))
        page.tap('#act-main'); page.wait_for_selector('#landed')
        check('phone: lands on the player page', page.inner_text('#landed') == 'settlers-of-friends.onrender.com/', page.inner_text('#landed'))
        back(page)
        page.locator('.box', has_text='Friend Wheel').tap()
        check('phone: a TV game says "Join on this phone"', page.text_content('#act-main') == 'Join on this phone')
        page.keyboard.press('Escape')
        page.tap('#join-open'); page.wait_for_selector('#join[open]')
        check('phone: the join box fits the screen', page.evaluate("(() => { const r = document.getElementById('join').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"))
        check('phone: the code box and Join button sit side by side', page.evaluate("(() => { const i = document.getElementById('join-code').getBoundingClientRect(), b = document.querySelector('.joinfield .btn').getBoundingClientRect(); return b.left > i.right && Math.abs(b.top - i.top) < 4 && i.width > 120; })()"))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-join.png'), full_page=True)
        page.context.close()

        # ---- the app: installable, works offline, and easy to pass on
        games, errors = Games(), []
        page = new_page(browser, games, errors=errors, block_sw=False)
        page.goto(base); page.wait_for_load_state('networkidle')
        man = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
        check('app manifest: standalone, starts on the hub, named Game Night', man.get('display') == 'standalone' and man.get('start_url') == './' and man.get('name') == 'Game Night', man)
        sizes = {(i['sizes'], i.get('purpose', 'any')) for i in man['icons']}
        check('app manifest: 192 and 512 icons plus a maskable one', ('192x192', 'any') in sizes and ('512x512', 'any') in sizes and ('512x512', 'maskable') in sizes, sizes)
        check('every app icon loads', page.evaluate("Promise.all(%s.map(s => fetch(s).then(r => r.ok))).then(a => a.every(Boolean))" % __import__('json').dumps([i['src'] for i in man['icons']] + ['icon-180.png', 'share-qr.svg'])))
        check('app manifest: Join and Share shortcuts', [x['url'] for x in man.get('shortcuts', [])] == ['./#join', './#share'], man.get('shortcuts'))
        check('iPhone home-screen tags are in the page', all(t in html for t in ['apple-mobile-web-app-capable', 'apple-mobile-web-app-title', 'apple-touch-icon', 'apple-mobile-web-app-status-bar-style']))
        page.wait_for_function('navigator.serviceWorker && navigator.serviceWorker.controller', timeout=10000)
        check('the app helper (service worker) is running', page.evaluate("navigator.serviceWorker.controller.scriptURL").endswith('sw.js?v=' + page.inner_text('#ver')))
        page.locator('.box', has_text='Friend Feud').click()
        page.wait_for_selector('#status[data-state="ready"]', timeout=3000)
        check('with the helper running, waking a game still reaches the game', games.knocks.get('feudnight.onrender.com', 0) >= 1, games.knocks)
        page.keyboard.press('Escape')
        page.wait_for_selector('#box:not([open])', state='attached')
        page.context.set_offline(True)
        page.goto(base); page.wait_for_selector('.box')
        check('offline: the app still opens with every box', page.locator('.box').count() == n)
        check('offline: lettering and pictures come from the copy', page.evaluate("[...document.querySelectorAll('.box img')].every(i => i.complete && i.naturalWidth > 0)"))
        page.context.set_offline(False)
        check('computer: the button offers it for your phone', page.text_content('#share-open') == 'Get it on your phone', page.text_content('#share-open'))
        page.click('#share-open'); page.wait_for_selector('#share[open]')
        check('the share box shows the QR code', page.evaluate("(() => { const i = document.querySelector('#share .qr img'); return i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 150; })()"))
        check('computer: no phone steps', page.is_hidden('#install-steps'))
        check('the hidden game is not in the share box', 'Spicy' not in page.inner_text('#share'))
        page.context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base.rstrip('/'))
        page.evaluate('delete Navigator.prototype.share')
        page.click('#share-send'); page.wait_for_function("document.getElementById('share-said').textContent.length > 0")
        check('no share sheet: the link is copied instead', page.text_content('#share-said').startswith('Link copied') and page.evaluate('navigator.clipboard.readText()') == 'https://friendgamenight.onrender.com/', page.text_content('#share-said'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'desktop-share.png'))
        page.keyboard.press('Escape')
        page.goto(base + '#share'); page.wait_for_selector('#share[open]')
        check('…/#share opens the share box (the app shortcut)', True)
        check('no errors around the app and sharing', [e for e in errors if 'onrender.com' not in e and 'ERR_INTERNET_DISCONNECTED' not in e] == [], errors)
        page.context.close()

        IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
        ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
        def phone_as(ua, standalone=False):
            ctx = browser.new_context(service_workers='block', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=ua)
            ctx.route('**://*.onrender.com/**', Games().handle)
            ctx.route('**/profiles-config.js*', lambda r: r.fulfill(status=200, content_type='text/javascript', body='window.GN_PROFILES = {};'))
            if standalone: ctx.add_init_script("Object.defineProperty(navigator, 'standalone', { get: () => true })")
            pg = ctx.new_page(); pg.goto(base); pg.wait_for_load_state('networkidle')
            return pg

        page = phone_as(IPHONE)
        check('iPhone: the button says Get the app', page.text_content('#share-open') == 'Get the app', page.text_content('#share-open'))
        page.tap('#share-open'); page.wait_for_selector('#share[open]')
        steps = page.inner_text('#install-list')
        check('iPhone: Add to Home Screen steps', page.is_visible('#install-steps') and 'Add to Home Screen' in steps and 'Share' in steps, steps)
        check('iPhone: the share box fits the screen', page.evaluate("(() => { const r = document.getElementById('share').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-share-iphone.png'), full_page=True)
        page.context.close()

        page = phone_as(IPHONE, standalone=True)
        check('installed: the button says Share with a friend', page.text_content('#share-open') == 'Share with a friend', page.text_content('#share-open'))
        page.tap('#share-open'); page.wait_for_selector('#share[open]')
        check('installed: no install steps, just the code and the link', page.is_hidden('#install-steps') and page.is_visible('#share-send'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-share-installed.png'), full_page=True)
        page.context.close()

        # ---- a phone as the TV
        fits = "(() => { const r = document.getElementById('box').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1; })()"
        page = phone_as(IPHONE)
        page.locator('.box', has_text='Friend Feud').tap(); page.tap('#act-other')
        check('phone: asks what will show the game', page.text_content('#tv-head') == 'What will show the game on the TV?' and page.is_hidden('#tv-walk'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-tv-which.png'))
        page.locator('#tv-acts .btn', has_text='A laptop').tap()
        check('phone: laptop steps name the address and the game', 'friendgamenight.onrender.com' in page.inner_text('#tv-steps') and 'Friend Feud' in page.inner_text('#tv-steps'))
        page.screenshot(path=str(SHOTS / 'phone-tv-laptop.png'))
        page.locator('#tv-acts .btn', has_text='Back').tap(); page.locator('#tv-acts .btn', has_text='This phone').tap()
        check('iPhone in Safari: home screen first, to lose the address bar', 'Safari bar' in page.text_content('#tv-head') and 'Add to Home Screen' in page.inner_text('#tv-steps'))
        page.wait_for_timeout(100); page.screenshot(path=str(SHOTS / 'phone-tv-app.png'))
        page.locator('#tv-acts .btn', has_text='Carry on').tap()
        check('…but it can carry on in Safari', 'Screen Mirroring' in page.inner_text('#tv-steps'))
        page.context.close()

        page = phone_as(IPHONE, standalone=True)
        page.goto(base + '?again#tv-feud'); page.wait_for_selector('#view-tv:not([hidden])')
        check('iPhone app: straight to mirroring', page.text_content('#tv-head') == 'Put this phone on the TV', page.text_content('#tv-head'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-tv-mirror.png'))
        page.locator('#tv-acts .main').tap(); page.wait_for_selector('#cast:not([hidden])')
        check('upright: asks to turn the phone sideways', page.is_visible('#cast-turn'))
        page.screenshot(path=str(SHOTS / 'phone-tv-turn.png'))
        page.set_viewport_size({'width': 844, 'height': 390})
        game = page.frame_locator('#cast-frame'); game.locator('#landed').wait_for(timeout=5000)
        check('sideways: the game\'s TV page is up, with its walkthrough on', game.locator('#landed').inner_text() == 'feudnight.onrender.com/tv?guide=1' and page.is_hidden('#cast-turn') and page.is_hidden('#cast-wait'), game.locator('#landed').inner_text())
        r = page.evaluate("(() => { const f = document.getElementById('cast-frame'), r = f.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, f.clientHeight, document.documentElement.scrollHeight]; })()")
        check('…it fills the phone, laid out at a TV\'s size', abs(r[0]) < 2 and abs(r[1]) < 2 and abs(r[2] - 844) < 2 and abs(r[3] - 390) < 2 and r[4] == 720, r)
        page.set_viewport_size({'width': 390, 'height': 844}); page.wait_for_selector('#cast-turn:not([hidden])')
        page.tap('#cast-stop')
        check('it can be stopped, back to the shelf', page.is_hidden('#cast') and '#' not in page.url and page.is_visible('.box >> nth=0'), page.url)
        page.goto(base + '?more#tv-feud'); page.locator('#tv-acts .main').tap(); page.wait_for_selector('#cast:not([hidden])')
        page.wait_for_function("document.getElementById('cast-frame').src.includes('feudnight')")
        page.wait_for_selector('#cast-wait', state='hidden')
        page.evaluate("document.getElementById('cast-frame').src = './'")      # what "Back to Game Night" inside the game does
        page.wait_for_url(base); page.wait_for_selector('.box')
        check('Back to Game Night from inside the game opens the hub properly, not inside itself', page.is_hidden('#cast') and page.locator('.box').count() == n)
        page.context.close()

        page = phone_as(ANDROID)
        page.goto(base + '?again#tv-clue'); page.wait_for_selector('#view-tv:not([hidden])')
        check('Android: cast steps, no app needed first', 'Smart View' in page.inner_text('#tv-steps') and 'Clue' in page.inner_text('#box-name'))
        check('Android: the steps fit the phone', page.evaluate(fits))
        page.context.close()

        page = phone_as(ANDROID)
        page.tap('#share-open'); page.wait_for_selector('#share[open]')
        check('Android: menu steps when the browser has no install prompt', 'Install app' in page.inner_text('#install-list') and page.is_hidden('#install-now'))
        page.evaluate("(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); })()")
        check('Android: with the install prompt, one Install button instead', page.is_visible('#install-now') and page.is_hidden('#install-steps'))
        page.tap('#install-now'); page.wait_for_function('window.prompted === true')
        page.wait_for_function("document.getElementById('share-said').textContent.startsWith('Installed')")
        check('Android: Install asks the browser, then says where it went', page.is_hidden('#install-now'))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-share-android.png'), full_page=True)
        page.context.close()

        # ---- player profiles, with a stand-in for the database
        J = __import__('json')
        PROFILE = {'id': '11111111-2222-3333-4444-555555555555', 'name': 'Cam', 'emoji': '🦊', 'since': '2026-12-01T00:00:00Z', 'has_pin': True, 'has_login': False,
                   'photo': 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg=='}
        GAMESTATS = {'jeopardy': {'kind': 'versus', 'played': 3, 'wins': 2, 'decided': 3, 'bot_played': 0, 'bot_wins': 0, 'best_streak': 2, 'streak': 1,
                                  'last': '2026-12-17T00:00:00Z', 'nums': {'money': {'total': 20000, 'best': 12400, 'low': 400}, 'fastest': {'total': 1, 'best': 0.6, 'low': 0.31}}},
                     'spill': {'kind': 'fun', 'played': 1, 'wins': 0, 'decided': 0, 'bot_played': 0, 'bot_wins': 0, 'best_streak': 0, 'streak': 0, 'last': '2026-12-17T00:00:00Z', 'nums': {'sips': {'total': 4, 'best': 4, 'low': 4}}}}
        calls = []; sent = []; phone_on = [False]; reset = []
        def db(route):
            req = route.request; fn = req.url.rsplit('/', 1)[1]; body = J.loads(req.post_data or '{}')
            cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
            if req.method == 'OPTIONS': return route.fulfill(status=204, headers=cors)
            if '/auth/v1/' in req.url:   # Supabase's own sign-in: sends codes and checks them (the right one is 123456)
                st, out = 200, {}
                if fn == 'settings': out = {'external': {'email': True, 'phone': phone_on[0]}}
                if fn == 'otp':
                    sent.append(body)
                    if body.get('email') == 'nobody@example.com' and not body.get('create_user'): st, out = 422, {'error_code': 'otp_disabled', 'msg': 'Signups not allowed for otp'}
                if fn == 'verify':
                    sent.append(body)
                    if body.get('token') == '123456': out = {'access_token': 'x.y.z'}
                    else: st, out = 403, {'error_code': 'otp_expired', 'msg': 'Token has expired or is invalid'}
                return route.fulfill(status=st, headers=cors, content_type='application/json', body=J.dumps(out))
            calls.append(fn)
            out = {'error': 'nope'}
            if fn == 'gn_login': out = {'token': 'ab' * 24, 'profile': PROFILE} if body.get('p_pin') == '1234' else {'error': 'Wrong PIN.'}
            if fn == 'gn_me': out = {'profile': PROFILE}
            if fn == 'gn_profile': out = {'profile': PROFILE, 'games': GAMESTATS, 'recent': []}
            if fn == 'gn_list': out = [dict(PROFILE, played=4, wins=2, last=None)]
            if fn == 'gn_reset_pin':
                reset.append((body.get('p_pin'), req.headers.get('authorization')))
                out = {'token': 'cd' * 24, 'profile': dict(PROFILE, has_login=True)}
            if fn == 'gn_link_auth': out = {'profile': dict(PROFILE, has_login=True)}
            return route.fulfill(status=200, headers=cors, content_type='application/json', body=J.dumps(out))
        errors = []
        games = Games()
        page = new_page(browser, games, phone=True, errors=errors)
        page.context.route('**/profiles-config.js*', lambda r: r.fulfill(status=200, content_type='text/javascript',
            body="window.GN_PROFILES = { url: 'https://gn-test.supabase.co', key: 'pk_test', google: false };"))
        page.context.route('https://gn-test.supabase.co/**', db)
        page.goto(base); page.wait_for_load_state('networkidle')
        check('profiles on: the Player profiles button shows', page.is_visible('#players-open'))
        page.tap('#players-open'); page.wait_for_selector('#players[open] .plseg')
        page.tap('.plseg [data-m="pin"]'); page.fill('#pl-name', 'Cam'); page.fill('#pl-pin', '9999'); page.tap('#pl-form button[type=submit]')
        page.wait_for_function("document.getElementById('pl-err').textContent.length > 0")
        check('profiles: a wrong PIN says so', page.text_content('#pl-err') == 'Wrong PIN.', page.text_content('#pl-err'))
        page.fill('#pl-pin', '1234'); page.tap('#pl-form button[type=submit]'); page.wait_for_selector('.plgames')
        txt = page.inner_text('#pl-body')
        check('profiles: signed in, the button shows the profile', 'Cam' in page.text_content('#players-open'))
        check('profiles: a profile photo shows on the button and the page', page.locator('#players-open img').count() == 1 and page.locator('.plhead img').count() == 1)
        page.tap('[data-do="edit"]'); page.wait_for_selector('#pl-anyemoji')
        page.fill('#pl-anyemoji', 'hi')
        check('profiles: the any-emoji box turns away letters', 'emoji' in page.text_content('#pl-err'))
        page.tap('#pl-cancel'); page.wait_for_selector('.plgames')
        check('profiles: stats show per game (best, total, fastest, just for fun)', '$12,400' in txt and '$20,000' in txt and '0.31 s' in txt and 'JUST FOR FUN' in txt.upper(), txt[:300])
        check('profiles: the dialog fits the phone', page.evaluate("(() => { const r = document.getElementById('players').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()"))
        page.wait_for_timeout(250); page.screenshot(path=str(SHOTS / 'phone-profile.png'))
        page.tap('#pl-tabs [data-tab="everyone"]'); page.wait_for_selector('.plpeople')
        check('profiles: Everyone lists players', 'Cam' in page.inner_text('.plpeople'))
        page.keyboard.press('Escape')
        page.tap('.box >> nth=1'); page.wait_for_selector('#box[open]'); page.wait_for_selector('#status[data-state="ready"]')
        page.tap('#act-main'); page.wait_for_selector('#landed')
        check('profiles: opening a game hands it the profile (#gnp=)', '#gnp=' in page.url, page.url)
        # back from an email link to connect it, in a browser where nobody is signed in (Safari vs the home-screen app)
        page.goto(base); page.evaluate("localStorage.removeItem('gn-me')")
        page.goto(base + '?gnlink=1#access_token=x.y.z&token_type=bearer'); page.wait_for_selector('#players[open] #pl-form')
        check('profiles: an email link to connect asks for the PIN, and cleans the address', 'connect it' in page.inner_text('#pl-form').lower() and '?' not in page.url and '#' not in page.url, page.url)
        # a forgotten PIN: a code to the email on the profile, then a new PIN
        err = lambda: page.wait_for_function("document.getElementById('pl-err').textContent.length > 0") and page.text_content('#pl-err')
        page.goto(base); page.tap('#players-open'); page.wait_for_selector('#players[open] .plseg')
        page.tap('.plseg [data-m="pin"]'); page.tap('#pl-forgot'); page.wait_for_selector('#pl-to')
        page.wait_for_timeout(200); page.screenshot(path=str(SHOTS / 'phone-forgot.png'))
        check('forgot PIN: with no text service, it only offers email', 'phone' not in page.inner_text('#pl-form label').lower() and page.is_hidden('#pl-rates'))
        page.fill('#pl-to', '555 123 4567'); page.tap('#pl-form button[type=submit]')
        check('forgot PIN: a phone number is turned away without a text service', err() == 'Type your email.' and sent == [], sent)
        page.fill('#pl-to', 'nobody@example.com'); page.tap('#pl-form button[type=submit]')
        page.wait_for_function("/No profile/.test(document.getElementById('pl-err').textContent)")
        check('forgot PIN: an unknown email says so, and never makes a login', sent[-1] == {'create_user': False, 'email': 'nobody@example.com'}, sent)
        page.fill('#pl-to', 'Cam@Example.com '); page.tap('#pl-form button[type=submit]'); page.wait_for_selector('#pl-code')
        page.wait_for_timeout(200); page.screenshot(path=str(SHOTS / 'phone-code.png'))
        page.reload(); page.tap('#players-open'); page.wait_for_selector('#pl-code')
        check('forgot PIN: the code step survives the app restarting', 'cam@example.com' in page.inner_text('#pl-form'))
        page.fill('#pl-code', '123456'); page.fill('#pl-pin', '12'); page.tap('#pl-form button[type=submit]')
        check('forgot PIN: a bad PIN is caught before the code is used up', err() == 'The PIN is 4 numbers.' and 'token' not in sent[-1], sent[-1])
        page.fill('#pl-code', '999999'); page.fill('#pl-pin', '4321'); page.tap('#pl-form button[type=submit]')
        page.wait_for_function("/isn’t right/.test(document.getElementById('pl-err').textContent)")
        check('forgot PIN: a wrong code changes nothing', reset == [])
        page.fill('#pl-code', '123456'); page.tap('#pl-form button[type=submit]'); page.wait_for_selector('.plok')
        check('forgot PIN: the right code saves the new PIN and signs in', reset == [('4321', 'Bearer x.y.z')] and 'new PIN is saved' in page.inner_text('.plok') and 'Cam' in page.text_content('#players-open'), reset)
        check('forgot PIN: the finished code step is forgotten', page.evaluate("localStorage.getItem('gn-code')") is None)
        # a profile with only a PIN is asked for a way back in; with a text service on, a phone number works
        phone_on[0] = True
        page.goto(base); page.evaluate("localStorage.setItem('gn-me', JSON.stringify({ token: 'ab'.repeat(24), profile: %s }))" % J.dumps(PROFILE)); page.reload()
        page.tap('#players-open'); page.wait_for_selector('#pl-nudge')
        page.wait_for_timeout(200); page.screenshot(path=str(SHOTS / 'phone-reset-nudge.png'))
        page.tap('#pl-nudge button'); page.wait_for_selector('#pl-rates:not([hidden])')
        page.fill('#pl-to', '(555) 123-4567'); page.tap('#pl-form button[type=submit]'); page.wait_for_selector('#pl-code')
        check('reset by text: a US number gets its code', sent[-1] == {'create_user': True, 'phone': '+15551234567'}, sent[-1])
        page.fill('#pl-code', '123456'); page.tap('#pl-form button[type=submit]'); page.wait_for_selector('.plok')
        check('reset by text: the phone is connected and the reminder goes away', sent[-1].get('type') == 'sms' and calls[-2:].count('gn_profile') == 1 and page.locator('#pl-nudge').count() == 0, (sent[-1], calls[-3:]))
        page.context.close()
        check('profiles: no errors', [e for e in errors if '422' not in e and '403' not in e] == [], errors)
        check('profiles: the PIN never went anywhere but the database', all(c.startswith('gn_') for c in calls), calls)
        browser.close()
    srv.shutdown()
    bad = results.count(False)
    print('\n%d checks, %d failed' % (len(results), bad))
    sys.exit(1 if bad else 0)

if __name__ == '__main__':
    main()
