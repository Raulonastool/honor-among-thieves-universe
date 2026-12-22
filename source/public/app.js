/* Honor Among Thieves — client: screens, session, transport, reveal theatre. */
(function () {
  'use strict';
  var E = window.HATEngine, S = window.HATStory, A = window.HATArt, Snd = window.HATSound, Paper = window.HATPaper;
  var app = document.getElementById('app');
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  A.installDefs();

  /* ---------------- utilities ---------------- */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hex(bytes) { return Array.prototype.map.call(bytes, function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  var ERRORS = {
    no_such_room: "That party doesn't exist. Check the code?", already_started: 'That party is already splitting the loot.', room_full: 'That table is full.',
    slow_down: 'Easy there. One thing at a time.', no_offer: 'That offer is gone.', already_pact: 'You already have a pact.', already_offered: 'Offer already sent.', pacts_closed: 'Too late for pacts.', pick_someone: 'Pick someone first.', host_only: 'Only the host can do that.', seats_not_full: 'Fill all four seats first.',
    already_committed: 'Your envelope is already sealed.', wrong_phase: 'Too late for that.', practice_room: "That's a practice table."
  };
  function charOf(id) { return S.CHAR_BY_ID[id] || S.CHARACTERS[0]; }
  function mini(id, expr) { return '<span class="mini">' + A.portrait(id, expr || 'neutral') + '</span>'; }

  /* ---------------- state ---------------- */
  var st = {
    screen: null,
    identity: LS.get('hat:id', { name: '', character: 'finch' }),
    session: LS.get('hat:session', null),
    view: null, version: 0, offset: 0, polling: false,
    flow: null, joinCode: null, taken: [],
    local: { action: null, target: null, talkTo: -1, talkOpen: false, ready: false },
    roundKey: '', panelKey: '', seatCache: [],
    seenReact: {}, msgSeen: 0, introShown: {}, revealPlayed: {}, revealSent: {}, revealing: false, revealToken: null,
    exprs: ['neutral', 'neutral', 'neutral', 'neutral'], tempExpr: [null, null, null, null],
    t0: performance.now(), firstSent: false, paper: null, feedbackDone: {}
  };

  var bashUserName = null;
  if (window.bash && window.bash.ready) {
    window.bash.ready.then(function () {
      var u = window.bash.user;
      if (u && u.username) { bashUserName = u.username; if (!st.identity.name) { st.identity.name = u.username.slice(0, 16); if (st.screen === 'pick') { var i = document.getElementById('nm'); if (i && !i.value) i.value = st.identity.name; } } }
    }).catch(function () {});
  }
  async function bashToken() {
    try {
      if (!window.bash || !window.bash.getUser) return null;
      var u = await Promise.race([window.bash.getUser(), sleep(2500).then(function () { return null; })]);
      return u && u.token ? u.token : null;
    } catch (e) { return null; }
  }
  function telemetry(kind, extra) {
    try { fetch(API + '/api/telemetry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ kind: kind }, extra || {})) }); } catch (e) {}
  }
  function firstAction() {
    if (st.firstSent) return; st.firstSent = true;
    telemetry('first_action', { ms: performance.now() - st.t0 });
  }
  telemetry('visit');

  /* ---------------- network ---------------- */
  /* Same-origin on Bash; the itch.io build sets window.HAT_API to this space's server. */
  var API = (window.HAT_API || '').replace(/\/$/, '');
  /* Without a Bash sign-in (e.g. on itch.io), a secret per-device key keeps your record. */
  var ON_ITCH = !!window.HAT_API;
  function guestKey() {
    var k = LS.get('hat:guest', null);
    if (!k || !/^[0-9a-f]{32}$/.test(k)) {
      var b = new Uint8Array(16); crypto.getRandomValues(b);
      k = Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      LS.set('hat:guest', k);
    }
    return k;
  }
  async function api(method, path, body) {
    if (body && 'bashToken' in body && !body.bashToken) body.guestKey = guestKey();
    var r = await fetch(API + path, { method: method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    var j = {};
    try { j = await r.json(); } catch (e) {}
    if (!r.ok) { var e2 = new Error(j.error || 'error'); e2.code = j.error; e2.status = r.status; throw e2; }
    return j;
  }
  async function act(type, extra) {
    if (!st.session) return false;
    try {
      await api('POST', '/api/rooms/' + st.session.code + '/act', Object.assign({ token: st.session.token, type: type }, extra || {}));
      return true;
    } catch (e) {
      if (e.code !== 'slow_down' || type === 'say') toast(ERRORS[e.code] || 'Something went sideways. Try again.');
      return false;
    }
  }
  function setSession(s) {
    st.session = s;
    if (s) LS.set('hat:session', s); else LS.del('hat:session');
    try {
      var u = new URL(location.href);
      if (s && !s.practice) u.searchParams.set('room', s.code); else u.searchParams.delete('room');
      history.replaceState(null, '', u.pathname + u.search);
    } catch (e) {}
  }
  async function poll() {
    if (st.polling) return;
    st.polling = true;
    var fails = 0;
    while (st.session) {
      var sess = st.session;
      try {
        var r = await fetch(API + '/api/rooms/' + sess.code + '/state?token=' + encodeURIComponent(sess.token) + '&since=' + st.version, { cache: 'no-store' });
        if (sess !== st.session) continue;
        if (r.status === 403 || r.status === 404) {
          setSession(null); st.view = null; st.version = 0;
          toast(r.status === 404 ? 'That party has disbanded.' : 'You are no longer at that table.');
          showLanding();
          break;
        }
        var v = await r.json();
        fails = 0;
        onView(v);
      } catch (e) {
        fails++;
        await sleep(Math.min(5000, 800 * fails));
      }
    }
    st.polling = false;
  }

  var watcherId = LS.get('hat:w', null) || hex(crypto.getRandomValues(new Uint8Array(8)));
  LS.set('hat:w', watcherId);
  async function watchPoll() {
    if (st.watchPolling) return;
    st.watchPolling = true;
    var fails = 0;
    while (st.watch && !st.session) {
      var code = st.watch;
      try {
        var r = await fetch(API + '/api/rooms/' + code + '/watch?w=' + watcherId + '&since=' + st.version, { cache: 'no-store' });
        if (code !== st.watch) continue;
        if (r.status === 403 || r.status === 404) { st.watch = null; st.view = null; st.version = 0; toast('That table has closed.'); showLanding(); break; }
        var v = await r.json();
        fails = 0;
        onView(v);
      } catch (e) { fails++; await sleep(Math.min(5000, 800 * fails)); }
    }
    st.watchPolling = false;
  }
  function startWatch(code) {
    st.watch = code; st.view = null; st.version = 0; st.screen = null;
    st.revealPlayed = {}; st.introShown = {};
    watchPoll();
  }
  function stopWatch() { st.watch = null; st.view = null; st.version = 0; }

  /* ---------------- view dispatch ---------------- */
  function onView(v) {
    st.offset = v.serverNow - Date.now();
    st.version = v.version;
    var prev = st.view;
    st.view = v;
    if (v.phase === 'LOBBY') { if (st.screen !== 'lobby') showLobby(); else updateLobby(); return; }
    if (v.phase === 'COMPLETE') {
      var lastKey = v.gameId + ':' + v.history.length;
      if (st.screen === 'game' && (st.revealing || !st.revealPlayed[lastKey])) {
        // Let the final reveal finish first.
        if (!st.revealing && v.history.length) playRevealIfNeeded(v);
        return;
      }
      if (st.screen !== 'final') showFinal(); else updateFinal();
      return;
    }
    if (st.screen !== 'game') showGame();
    updateGame(prev);
  }
  function now() { return Date.now() + st.offset; }

  /* ---------------- shell helpers ---------------- */
  function soundOff() { var v = Snd.getVolume(); return Snd.isMuted() || (v.music === 0 && v.sfx === 0); }
  function soundBtn() {
    return '<button class="iconbtn sndbtn" data-a="mute" aria-label="Sound settings" aria-haspopup="dialog">' + A.iconSVG(soundOff() ? 'SOUND_OFF' : 'SOUND_ON') + '</button>';
  }
  function refreshSoundBtns() {
    Array.prototype.forEach.call(document.querySelectorAll('.sndbtn'), function (b) { b.innerHTML = A.iconSVG(soundOff() ? 'SOUND_OFF' : 'SOUND_ON'); });
  }
  Snd.onChange(refreshSoundBtns);
  function closeSound() { var d = document.getElementById('sndpop'); if (d) d.remove(); document.removeEventListener('pointerdown', outsideSound, true); }
  function outsideSound(e) { var d = document.getElementById('sndpop'); if (d && !d.contains(e.target) && !e.target.closest('.sndbtn')) closeSound(); }
  function openSound(btn) {
    if (document.getElementById('sndpop')) { closeSound(); return; }
    var v = Snd.getVolume(), m = Snd.isMuted();
    var d = document.createElement('div');
    d.id = 'sndpop'; d.className = 'sndpop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Sound');
    var row = function (k, label, val) {
      return '<label class="vrow"><span class="vl">' + label + '</span><input type="range" min="0" max="100" step="5" value="' + Math.round(val * 100) + '" data-k="' + k + '" aria-label="' + label + ' volume"><span class="vv" id="vv-' + k + '">' + Math.round(val * 100) + '</span></label>';
    };
    d.innerHTML = '<div class="sndhead"><b>Sound</b><button class="x" aria-label="Close">&times;</button></div>' +
      row('music', 'Music', m ? 0 : v.music) + row('sfx', 'Effects', m ? 0 : v.sfx) +
      '<div class="track"><span class="note">&#9835;</span> Now playing: <i>The Rogue\'s Waltz</i></div>' +
      '<button class="btn paper small" id="muteall">' + (m ? 'Turn sound on' : 'Mute everything') + '</button>';
    document.body.appendChild(d);
    var r = btn.getBoundingClientRect();
    d.style.top = Math.min(window.innerHeight - d.offsetHeight - 8, r.bottom + 8) + 'px';
    d.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    d.querySelector('.x').onclick = closeSound;
    Array.prototype.forEach.call(d.querySelectorAll('input[type=range]'), function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.getAttribute('data-k'), val = Number(inp.value) / 100;
        Snd.setVolume(k, val);
        document.getElementById('vv-' + k).textContent = inp.value;
        document.getElementById('muteall').textContent = 'Mute everything';
      });
      inp.addEventListener('change', function () { if (inp.getAttribute('data-k') === 'sfx') Snd.play('coin'); });
    });
    d.querySelector('#muteall').onclick = function () {
      var nm = !Snd.isMuted();
      Snd.setMuted(nm);
      if (!nm) { var vv = Snd.getVolume(); if (!vv.music && !vv.sfx) { Snd.setVolume('music', 0.6); Snd.setVolume('sfx', 0.8); } Snd.play('coin'); }
      closeSound(); openSound(btn);
    };
    setTimeout(function () { document.addEventListener('pointerdown', outsideSound, true); }, 0);
  }
  function setScreen(name, html) {
    closeSound();
    if (name !== 'landing' && name !== 'lobby') Snd.ambience(false);
    document.body.setAttribute('data-screen', name);
    st.screen = name;
    app.innerHTML = html;
    app.scrollTop = 0;
  }
  app.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-a]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a');
    if (handlers[a]) { Snd.play('click'); handlers[a](b, ev); }
  });

  /* ---------------- landing ---------------- */
  function showLanding() {
    st.flow = null;
    var spots = [['finch', 13, 27, 21, 52], ['brick', 37, 22, 17, 40], ['mags', 60, 22, 19, 46], ['pip', 83, 41, 14, 42]];
    var scene = spots.map(function (c) {
      return '<button class="hs" data-a="poke" data-c="' + c[0] + '" style="left:' + c[1] + '%;top:' + c[2] + '%;width:' + c[3] + '%;height:' + c[4] + '%" aria-label="' + charOf(c[0]).name + '"></button>';
    }).join('');
    var party = S.CHARACTERS.map(function (c) {
      return '<button class="pcard" data-a="meet" data-c="' + c.id + '"><span class="pp">' + A.portrait(c.id, 'neutral') + '</span><b>' + esc(c.name) + '</b><i>' + esc(c.role) + '</i></button>';
    }).join('');
    st.party = party;
    setScreen('landing',
      '<div class="screen landing menu">' +
      '<div class="menubg" aria-hidden="true"></div>' +
      '<div class="hero" id="crewscene">' +
        '<div class="heroart">' +
          '<img class="heroimg" src="art/title.webp" alt="The party around a tavern table, dividing a pile of treasure" draggable="false">' +
          scene +
          '<button class="hs lootspot" data-a="lootpoke" style="left:36%;top:53%;width:20%;height:22%" aria-label="The treasure"></button>' +
          '<button class="rosefr" data-a="rose" aria-label="A little thank-you"><img src="blitmap/rose-1.svg" alt="Rose, Blitmap number one" width="32" height="32"><span class="rosetip">A little thank-you.</span></button>' +
        '</div>' +
        '<div class="herofade"></div>' +
      '</div>' +
      '<div class="topline"><div class="logo" aria-label="Honor Among Thieves">Honor <span>among</span> Thieves</div>' + soundBtn() + '</div>' +
      '<div class="mpanel">' +
        '<div class="pitch"><h2>The dungeon was the easy part.</h2>' +
          '<p>You\'ve slain the monsters, survived the traps&hellip; Now comes the dangerous part.</p>' +
          '<p class="hand big">Splitting it with your friends.</p></div>' +
        '<div class="mbtns">' +
          '<button class="btn big" data-a="host">Create a Game</button><button class="btn green big" data-a="join">Join a Game</button>' +
          '<button class="btn paper small" data-a="quick">Play with strangers</button><button class="btn paper small" data-a="practice">Practice vs bots</button>' +
        '</div>' +
        '<button class="livebar" id="livebar" data-a="msheet" data-k="tables">Counting the adventurers&hellip;</button>' +
        '<nav class="mtabs" aria-label="More">' +
          '<button data-a="msheet" data-k="how">' + A.iconSVG('HELP') + '<span>How to play</span></button>' +
          '<button data-a="msheet" data-k="party">' + mini('finch', 'smug') + '<span>The party</span></button>' +
          '<button data-a="msheet" data-k="paper">' + PAPER_ICON + '<span>The paper</span></button>' +
          '<button data-a="dossier">' + SCROLL_ICON + '<span>My record</span></button>' +
        '</nav>' +
        '<button class="linkbtn credits" data-a="credits">Credits</button>' +
      '</div>' +
      '</div>');
    Snd.ambience(true);
    refreshLive();
  }
  var PAPER_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 5h13v14H6a2 2 0 0 1-2-2Z" fill="#f3e7cc" stroke="#2b2420" stroke-width="1.8" stroke-linejoin="round"/><path d="M17 8h3v9a2 2 0 0 1-2 2h-1" fill="#e3d5b2" stroke="#2b2420" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 8h7M7 11h7M7 14h4" stroke="#2b2420" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var SCROLL_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7" fill="#f3e7cc" stroke="#2b2420" stroke-width="1.8"/><rect x="4" y="3" width="4" height="18" rx="2" fill="#c9a24a" stroke="#2b2420" stroke-width="1.8"/><path d="M11 9h5M11 12h5M11 15h3" stroke="#7d2a2e" stroke-width="1.6" stroke-linecap="round"/></svg>';
  function openSheet(k) {
    closeSheet();
    var title = { how: 'How the split works', party: 'Meet the party', paper: 'The Daily Vine', tables: 'Live tables' }[k];
    var body = '';
    if (k === 'how') body =
      '<div class="how">' +
        '<div><span class="hn">1</span><b>Scheme.</b> Each round, one treasure goes up for grabs. Make promises. Shake on pacts. Mean none of it.</div>' +
        '<div><span class="hn">2</span><b>Choose in secret.</b> ' + A.iconSVG('HELP') + 'Help a friend, ' + A.iconSVG('STEAL') + 'steal their share, or ' + A.iconSVG('GUARD') + 'guard your own.</div>' +
        '<div><span class="hn">3</span><b>Reveal together.</b> Everyone flips at once. Thieves get caught, friends get robbed, pacts get broken.</div>' +
        '<div><span class="hn">4</span><b>Three treasures,</b> each worth more than the last: 100, 200, then 300 gold. Most gold wins. Friendships may not survive.</div>' +
      '</div><button class="btn gold" data-a="practice">Try a practice game</button>';
    if (k === 'party') body = '<div class="party" id="party">' + st.party + '</div><div class="sheet feature meetcard" id="meetcard"></div>';
    if (k === 'paper' || k === 'tables') body = '<div id="livetables"><div class="muted center">Checking the tables&hellip;</div></div><div id="frontpage"></div>';
    var d = document.createElement('div');
    d.className = 'msheet'; d.id = 'msheet';
    d.innerHTML = '<div class="msback" data-a="closesheet"></div><div class="mscard" role="dialog" aria-label="' + title + '"><div class="mshead"><h2>' + title + '</h2><button class="iconbtn" data-a="closesheet" aria-label="Close">&times;</button></div><div class="msbody">' + body + '</div></div>';
    (app.querySelector('.screen') || app).appendChild(d);
    if (k === 'party') { var first = d.querySelector('.pcard'); if (first) handlers.meet(first); }
    if (k === 'paper' || k === 'tables') refreshLive();
    Snd.play('paper');
  }
  function closeSheet() { var d = document.getElementById('msheet'); if (d) d.remove(); }
  var POKES = {
    finch: ['I drew the map, so technically it is all mine.', 'I have prepared a short speech about my share.'],
    mags: ['La la la, nobody look in my pockets.', 'Verse three is about me finding all of this.'],
    brick: ['I carried everyone out. Twice.', 'Someone is counting the coins wrong. Again.'],
    pip: ['I can explain the rock. I cannot explain the rock.', 'Technically that was a spell. A small one.', 'Forty-seven spells. Two worked. Both on purpose.'],
    velvet: ['Darling, I would never.', 'Trust me. Everyone else does. Briefly.']
  };
  var LOOTPOKES = ['The crown is still not qualified.', 'The very small sword is very sharp. Ow.', 'Do not drink from the goblet. Pip did. Pip is fine. Mostly.', 'Someone has already pocketed a coin. Nobody saw who.', 'The pile looks smaller than a minute ago.'];
  function sayOnScene(btn, text, who, expr) {
    var sc = document.getElementById('crewscene'); if (!sc) return;
    var old = sc.querySelector('.sbub'); if (old) old.remove();
    var b = document.createElement('div'); b.className = 'sbub' + (who ? ' withface' : '');
    b.innerHTML = (who ? A.portrait(who, expr) : '') + '<span>' + esc(text) + '</span>';
    var r = btn.getBoundingClientRect(), a = sc.getBoundingClientRect();
    b.style.left = Math.max(110, Math.min(a.width - 110, r.left - a.left + r.width / 2)) + 'px';
    b.style.top = Math.max(76, Math.min(a.height - 10, r.top - a.top + r.height * 0.3)) + 'px';
    sc.appendChild(b);
    setTimeout(function () { b.remove(); }, 2600);
  }
  function openLetter() {
    if (document.getElementById('letter')) return;
    Snd.play('chime');
    var d = document.createElement('div');
    d.className = 'overlay letterov'; d.id = 'letter';
    d.innerHTML = '<div class="letter" role="dialog" aria-label="A letter">' +
      '<div class="lfold"></div>' +
      '<div class="lbody">' +
        '<p>Dom,</p>' +
        '<p>From Vine to Blitmap to Loot, and all your wonderful little experiments in between, your work has brought me so much joy and inspired me to create.</p>' +
        '<p>Here\'s a little something for you to enjoy with friends and family.</p>' +
        '<p>A thank-you in the form of a game.</p>' +
        '<p class="sign">Merry Christmas,<br>Raul</p>' +
        '<img class="lrose" src="blitmap/rose-1.svg" alt="" width="40" height="40">' +
      '</div>' +
      '<button class="btn paper small" data-a="closeletter">Fold it back up</button></div>';
    (app.querySelector('.screen') || app).appendChild(d);
    d.addEventListener('click', function (e) { if (e.target === d) d.remove(); });
  }
  function showCredits() {
    var d = document.createElement('div');
    d.className = 'overlay'; d.id = 'credits';
    d.innerHTML = '<div class="sheet intro rules"><h2>Credits</h2>' +
      '<p><b>The rose</b> is <i>Blitmap #1, "Rose"</i> by dom, one of the original Blitmap artworks, released to the public domain under CC0. It is read directly from the Blitmap contract on Ethereum (0x8d04&hellip;Ff63, token 1) and shown unaltered.</p>' +
      '<p><b>Music:</b> <i>The Rogue\'s Waltz</i>, made by raulonastool with Suno.</p>' +
      '<p><b>Everything else</b>, from the party to the loot to the lies, was made for this game.</p>' +
      (window.HAT_PUBLIC ? '<p><a href="' + esc(window.HAT_PUBLIC) + '" target="_blank" rel="noopener">Made on Bash</a>, where you can also play it with friends.</p>' : '') +
      '<button class="btn gold" data-a="closecredits">Back to the tavern</button></div>';
    (app.querySelector('.screen') || app).appendChild(d);
  }
  function ago(t) {
    var m = Math.max(0, Math.round((now() - t) / 60000));
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago';
  }
  async function refreshLive() {
    clearTimeout(st.liveTimer);
    if (st.screen !== 'landing') return;
    try {
      var L = await api('GET', '/api/live');
      if (st.screen !== 'landing') return;
      var bar = document.getElementById('livebar');
      var playing = L.tables.filter(function (t) { return t.phase !== 'LOBBY'; }).length;
      var open = L.tables.filter(function (t) { return t.phase === 'LOBBY' && t.free; })[0];
      if (bar) bar.innerHTML = '<span class="dot' + (L.online ? '' : ' off') + '"></span>' + (L.online ? L.online + (L.online === 1 ? ' adventurer' : ' adventurers') + ' in the tavern' : 'The tavern is quiet. Bring friends.') +
        (playing ? ' &middot; ' + playing + (playing === 1 ? ' split' : ' splits') + ' underway' : '') +
        (open ? ' &middot; <b>a table is filling up</b>' : '');
      var lt = document.getElementById('livetables');
      if (lt) lt.innerHTML = L.tables.length ? '<div class="sechead">Live tables</div>' + L.tables.map(function (t) {
        var faces = t.seats.map(function (p) { return p ? mini(p.character, 'neutral') : '<span class="mini emptyface">?</span>'; }).join('');
        var humans = t.seats.filter(function (p) { return p && !p.isBot; }).map(function (p) { return p.name; });
        var status = t.phase === 'LOBBY' ? t.free + (t.free === 1 ? ' seat' : ' seats') + ' open &middot; starts in ' + Math.ceil(t.startsIn / 1000) + 's'
          : t.phase === 'COMPLETE' ? 'Reading the paper' : 'Treasure ' + t.round + ' of ' + t.rounds;
        var btn = t.phase === 'LOBBY' && t.free ? '<button class="btn green small" data-a="sitdown" data-c="' + t.code + '">Sit down</button>'
          : '<button class="btn paper small" data-a="watch" data-c="' + t.code + '">Watch</button>';
        return '<div class="livecard"><div class="faces">' + faces + '</div><div class="lc"><b>' + status + '</b><span>' + esc(S.listNames(humans)) + (t.watching ? ' &middot; ' + t.watching + ' watching' : '') + '</span></div>' + btn + '</div>';
      }).join('') : '<div class="empty">No tables right now. <button class="linkbtn" data-a="quick">Start one</button> and strangers can join you.</div>';
      var fp = document.getElementById('frontpage');
      if (fp) fp.innerHTML = L.headlines.length ? '<div class="sechead">The Daily Vine &middot; latest editions</div><div class="sheet fpage">' + L.headlines.map(function (h) {
        return '<div class="fpitem"><div class="faces">' + (h.chars || []).slice(0, 2).map(function (c) { return mini(c, 'smug'); }).join('') + '</div><div><div class="hl">' + esc(h.headline) + '</div><div class="muted">' + esc(h.winner) + ' won &middot; ' + ago(h.at) + '</div></div></div>';
      }).join('') + '</div>' : '<div class="empty">No news yet. Somebody has to betray somebody first.</div>';
    } catch (e) {}
    st.liveTimer = setTimeout(refreshLive, 5000);
  }

  /* ---------------- flow helpers ---------------- */
  var FLOWS = { host: ['Adventurer', 'Party', 'Loot'], practice: ['Adventurer', 'Loot'], quick: ['Adventurer', 'Table', 'Loot'], join: ['Code', 'Adventurer', 'Party', 'Loot'] };
  function flowBar(step) {
    var f = FLOWS[st.flow] || FLOWS.host, i = f.indexOf(step);
    if (i < 0) return '';
    return '<ol class="flow" aria-label="Step ' + (i + 1) + ' of ' + f.length + '">' + f.map(function (n, k) {
      return '<li class="' + (k < i ? 'done' : k === i ? 'on' : '') + '"' + (k === i ? ' aria-current="step"' : '') + '><span class="fd">' + (k < i ? CHECK : k + 1) + '</span><span class="fl">' + n + '</span></li>';
    }).join('') + '</ol>';
  }
  function pageHead(title, back, label) {
    return '<div class="pagehead"><button class="back" data-a="' + back + '" aria-label="' + (label || 'Back') + '">&larr;</button><h2>' + title + '</h2>' + soundBtn() + '</div>';
  }
  function busy(b, label) {
    if (!b) return function () {};
    var old = b.innerHTML; b.disabled = true; b.classList.add('busy'); b.innerHTML = '<span class="spin"></span>' + label;
    return function () { b.disabled = false; b.classList.remove('busy'); b.innerHTML = old; };
  }
  function tableFaces(p) {
    return '<div class="tfaces">' + p.seats.map(function (x) { return x ? mini(x.character, 'smug') : '<span class="mini emptyface">+</span>'; }).join('') + '</div>';
  }
  function joinSummary(p) {
    return '<div class="jsum">' + tableFaces(p) + '<div><b>' + esc(p.host || 'A party') + '&rsquo;s table</b><div class="sub">' + p.free + (p.free === 1 ? ' seat' : ' seats') + ' open &middot; code ' + esc(p.code) + '</div></div></div>';
  }

  /* ---------------- identity pick ---------------- */
  var CTX = {
    host: 'You&rsquo;ll get a code to share. Up to three friends join from their own phones.',
    quick: 'You&rsquo;ll sit with whoever is in the tavern. Bots fill any empty seats.',
    practice: 'Three bots, no real friendships at risk. A good way to learn.'
  };
  function showPick(flow) {
    st.flow = flow;
    var taken = flow === 'join' ? (st.taken || []) : [];
    var cur = st.identity.character;
    if (taken.indexOf(cur) >= 0) cur = S.CHARACTERS.filter(function (c) { return taken.indexOf(c.id) < 0; })[0].id;
    st.identity.character = cur;
    var go = { host: 'Create the table', join: 'Take a seat', quick: 'Find me a table', practice: 'Start practice' }[flow];
    var ctx = flow === 'join' && st.peek ? joinSummary(st.peek) : '<div class="ctxline">' + CTX[flow] + '</div>';
    setScreen('pick',
      '<div class="screen page pickpage">' +
      pageHead('Choose your adventurer', flow === 'join' && !st.viaLink ? 'join' : 'home') + flowBar('Adventurer') +
      '<div class="charpick scroll">' + ctx +
      '<div class="sheet feature" id="feat" aria-live="polite"></div>' +
      '<div class="chargrid" role="radiogroup" aria-label="Characters">' + S.CHARACTERS.map(function (c) {
        var tk = taken.indexOf(c.id) >= 0;
        return '<button class="charbtn' + (tk ? ' taken' : '') + '" role="radio" data-a="pickchar" data-c="' + c.id + '" aria-checked="' + (c.id === cur) + '" aria-pressed="' + (c.id === cur) + '"' + (tk ? ' disabled' : '') + ' aria-label="' + c.name + ' the ' + c.species + (tk ? ', taken' : '') + '">' +
          A.portrait(c.id, 'neutral') + '<span class="nm">' + c.name + '</span>' + (tk ? '<span class="tk">Taken</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="namefield"><label for="nm">Your name at the table</label><div class="nmrow"><input id="nm" maxlength="16" autocomplete="nickname" enterkeyhint="go" value="' + esc(st.identity.name || bashUserName || randomAlias()) + '" placeholder="e.g. Two-Purse Tess"><button class="iconbtn dice" data-a="reroll" aria-label="Random name">' + DICE + '</button></div><div class="fielderr" id="nmerr" aria-live="assertive"></div></div>' +
      '</div>' +
      '<div class="ctabar"><div class="ctasum" id="ctasum"></div><button class="btn" data-a="go" id="gobtn">' + go + '</button></div>' +
      '</div>');
    var nm = document.getElementById('nm');
    nm.addEventListener('input', function () { document.getElementById('nmerr').textContent = ''; nm.parentNode.classList.remove('bad'); renderSum(); });
    nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') { nm.blur(); handlers.go(document.getElementById('gobtn')); } });
    renderFeature();
  }
  var DICE = '<svg viewBox="0 0 24 24" width="24" height="24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#fbf3df" stroke="#2b2420" stroke-width="2"/><circle cx="8" cy="8" r="1.7" fill="#2b2420"/><circle cx="16" cy="16" r="1.7" fill="#2b2420"/><circle cx="12" cy="12" r="1.7" fill="#2b2420"/><circle cx="16" cy="8" r="1.7" fill="#2b2420"/><circle cx="8" cy="16" r="1.7" fill="#2b2420"/></svg>';
  var ALIASES = ['Two-Purse Tess', 'Lightfinger Lou', 'Sir Loots-a-Lot', 'Dungeon Dave', 'Mossy Meg', 'Coinflip Cora', 'Grabwick', 'Ser Pockets', 'Bramble Bo', 'Sticky Steve', 'Lady Loophole', 'Fennick Fibs', 'Quiet Quinn', 'Butterknife Bo', 'Owes-You Olga'];
  function randomAlias(not) { var a; do { a = ALIASES[Math.floor(Math.random() * ALIASES.length)]; } while (a === not); return a; }
  function renderSum() {
    var el = document.getElementById('ctasum'), nm = document.getElementById('nm');
    if (!el || !nm) return;
    var c = charOf(st.identity.character), n = nm.value.trim();
    el.innerHTML = mini(c.id, 'smug') + '<span>' + (n ? '<b>' + esc(n) + '</b>' : '<i>No name yet</i>') + ' as ' + esc(c.name) + ' the ' + esc(c.species) + '</span>';
  }
  function renderFeature() {
    var c = charOf(st.identity.character);
    var el = document.getElementById('feat');
    if (!el) return;
    el.innerHTML = '<div class="big">' + A.portrait(c.id, 'smug') + '</div><div><h3>' + c.name + ' the ' + c.species + '</h3><div class="role">' + c.role + '</div>' +
      '<div class="quote">&ldquo;' + esc(c.quote) + '&rdquo;</div><div class="blurb">' + esc(c.blurb) + '</div></div>';
    renderSum();
  }

  /* ---------------- join code ---------------- */
  function showJoinCode() {
    st.flow = 'join'; st.viaLink = false;
    setScreen('joincode',
      '<div class="screen page joinpage">' +
      pageHead('Join a Game', 'home') + flowBar('Code') +
      '<div class="sheet joincard"><h3>Enter the party code</h3>' +
      '<div class="sub">Ask whoever made the table for their four-letter code. Got an invite link instead? Just open it.</div>' +
      '<label class="otp" id="otp"><input id="code" maxlength="40" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" enterkeyhint="go" aria-label="Party code, four letters"><span></span><span></span><span></span><span></span></label>' +
      '<div class="joinmsg" id="joinmsg" aria-live="polite"></div>' +
      '<div id="joinfound"></div></div>' +
      '<div class="spacer"></div>' +
      '<div class="ctabar"><button class="btn green" data-a="joincode" id="joinbtn" disabled>Find the table</button></div>' +
      '</div>');
    var i = document.getElementById('code');
    var cells = document.querySelectorAll('#otp span');
    function paint() {
      var raw = i.value.toUpperCase(), m = raw.match(/ROOM=([A-Z]{4})/);
      var v = (m ? m[1] : raw.replace(/[^A-Z]/g, '')).slice(0, 4);
      if (i.value !== v) i.value = v;
      for (var k = 0; k < 4; k++) { cells[k].textContent = v[k] || ''; cells[k].className = (k === v.length ? 'cur' : '') + (v[k] ? ' full' : ''); }
      document.getElementById('joinbtn').disabled = v.length !== 4;
      return v;
    }
    i.addEventListener('input', function () {
      var v = paint();
      document.getElementById('joinmsg').textContent = ''; document.getElementById('otp').classList.remove('bad');
      if (st.peek && st.peek.code !== v) { st.peek = null; document.getElementById('joinfound').innerHTML = ''; document.getElementById('joinbtn').textContent = 'Find the table'; }
      if (v.length === 4) handlers.joincode();
    });
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter') handlers.joincode(); });
    i.addEventListener('focus', function () { document.getElementById('otp').classList.add('focus'); });
    i.addEventListener('blur', function () { document.getElementById('otp').classList.remove('focus'); });
    if (st.peek) { i.value = st.peek.code; paint(); document.getElementById('joinfound').innerHTML = joinSummary(st.peek); document.getElementById('joinbtn').textContent = 'Choose your adventurer'; return; }
    paint();
    setTimeout(function () { i.focus(); }, 50);
  }
  async function lookupRoom(code) {
    try {
      var p = await api('GET', '/api/rooms/' + code + '/peek');
      if (p.practice) return { err: ERRORS.practice_room };
      if (p.phase !== 'LOBBY') return { err: ERRORS.already_started };
      if (p.free <= 0) return { err: ERRORS.room_full };
      p.code = code;
      return { p: p };
    } catch (e) { return { err: e.code === 'no_such_room' ? 'No table with that code. Check the letters?' : (ERRORS[e.code] || 'Could not reach the tavern. Try again.') }; }
  }
  async function peekRoom(code) {
    var r = await lookupRoom(code);
    if (r.err) { toast(r.err); return null; }
    st.peek = r.p;
    return r.p;
  }

  /* ---------------- table ---------------- */
  function relPos(seat) { var you = st.view ? Math.max(0, st.view.you) : 0; return (seat - you + 4) % 4; }
  function tableHTML(extraCenter) {
    var seats = '';
    for (var s = 0; s < 4; s++) seats += '<div class="seat pos' + relPos(s) + '" id="seat' + s + '" data-a="seat" data-s="' + s + '"></div>';
    return '<div class="table-wrap" id="tw"><div class="table-oval"></div><div class="table-center" id="tc">' + (extraCenter || '') + '</div><div class="pactlayer" id="pl"></div>' + seats + '<div class="fx" id="fx"></div></div>';
  }
  function seatExpr(s) {
    var t = st.tempExpr[s];
    if (t && t.until > Date.now()) return t.expr;
    return st.exprs[s];
  }
  var CROWN = '<svg viewBox="0 0 24 18" width="22" height="17"><path d="M2 16 L3 5 L8 10 L12 2 L16 10 L21 5 L22 16Z" fill="#e0b44a" stroke="#2b2420" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var HANDSHAKE = '<svg viewBox="0 0 24 16" width="22" height="15" style="vertical-align:-3px"><path d="M1 6 L6 2 L11 5 L13 4 L18 2 L23 6 L19 11 L15 14 L11 13 L6 11Z" fill="#e0b44a" stroke="#2b2420" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8 L12 10 M11 7 L14 9" stroke="#2b2420" stroke-width="1.3"/></svg>';
  var COIN = '<svg class="coin" viewBox="0 0 20 20" width="13" height="13"><circle cx="10" cy="10" r="8" fill="#e0b44a" stroke="#2b2420" stroke-width="2"/><circle cx="10" cy="10" r="4.2" fill="none" stroke="#a97a1f" stroke-width="1.6"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
  var CHECK = '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M4 10.5 L8.5 15 L16 5.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function seatHTML(v, s, mode) {
    var p = v.seats[s];
    if (!p) {
      var canInv = mode === 'lobby' && v.you >= 0 && !v.pub;
      var canSit = mode === 'lobby' && v.you < 0;
      return '<div class="portrait">' + PLUS + '<span>' + (canInv ? 'Invite' : canSit ? 'Sit here' : 'Waiting') + '</span></div><div class="plate"><span class="pn openseat">Open seat</span></div>';
    }
    var badge = '';
    if (mode === 'game') {
      if (v.phase === 'NEGOTIATION' && v.ready && v.ready[s] && !p.isBot) badge = '<span class="badge ok" title="Ready">' + CHECK + '</span>';
      if (v.phase === 'COMMIT') badge = v.committed[s] ? '<span class="badge" title="Sealed">' + A.iconSVG('SEAL') + '</span>' : '<span class="badge think" title="Deciding">&hellip;</span>';
      if (v.phase === 'REVEAL') badge = v.revealed && v.revealed[s] ? '<span class="badge ok">' + CHECK + '</span>' : '<span class="badge think">&hellip;</span>';
      if (v.phase === 'RESULTS' && v.next && v.next[s] && !p.isBot) badge = '<span class="badge ok" title="Ready">' + CHECK + '</span>';
    }
    var host = mode === 'lobby' && s === v.hostSeat ? '<span class="hostmark">host</span>' : '';
    var champ = (v.champions || []).indexOf(s) >= 0;
    if (mode === 'lobby' && champ) host += '<span class="champ" title="Won last night">' + CROWN + '</span>';
    if (mode === 'game' && v.round > 1 || mode === 'game' && v.phase === 'RESULTS' && !st.revealing) {
      var top = Math.max.apply(null, v.scores);
      if (top > 0 && v.scores[s] === top && !st.revealing) host += '<span class="champ" title="Leading">' + CROWN + '</span>';
    }
    if (mode === 'lobby' && v.isHost && p.isBot) host += '<button class="kick" data-a="kickbot" data-s="' + s + '" aria-label="Remove bot ' + esc(p.name) + '">&times;</button>';
    var wins = v.series && v.series[s] ? '<span class="botmark">' + v.series[s] + (v.series[s] === 1 ? ' night won' : ' nights won') + '</span>' : '';
    var sc = v.scores[s];
    if (st.revealing && v.history.length) sc = v.history.length > 1 ? v.history[v.history.length - 2].scoresAfter[s] : 0;
    var tag = s === v.you ? '<i class="ptype you">you</i>' : p.isBot ? '<i class="ptype">bot</i>' : (v.autopilot && v.autopilot[s]) ? '<i class="ptype">auto</i>' : '';
    var gold = mode === 'game' ? '<span class="gold">' + COIN + '<b>' + sc + '</b>' + tag + '</span>'
      : (wins || '<span class="botmark">' + (p.isBot ? 'bot' : esc(charOf(p.character).species)) + '</span>');
    var nl = p.name.length, nc = nl > 13 ? ' xs' : nl > 9 ? ' sm' : '';
    return host + badge + '<div class="portrait">' + A.portrait(p.character, seatExpr(s)) + '</div>' +
      '<div class="plate"><span class="pn' + nc + '">' + esc(p.name) + '</span>' + gold + '</div>';
  }
  function updateSeats(mode) {
    var v = st.view;
    for (var s = 0; s < 4; s++) {
      var el = document.getElementById('seat' + s);
      if (!el) continue;
      var p = v.seats[s];
      el.className = 'seat pos' + relPos(s) + (p ? '' : ' empty') + (s === v.you ? ' me' : '') + (p && !p.connected ? ' away' : '');
      var h = seatHTML(v, s, mode);
      if (st.seatCache[s] !== h) { el.innerHTML = h; st.seatCache[s] = h; }
    }
  }
  function seatPoint(s) {
    var tw = document.getElementById('tw'), el = document.getElementById('seat' + s);
    if (!tw || !el) return { x: 0, y: 0 };
    var a = tw.getBoundingClientRect(), p = (el.querySelector('.portrait') || el).getBoundingClientRect();
    return { x: p.left - a.left + p.width / 2, y: p.top - a.top + p.height / 2, r: p.width / 2 };
  }
  function centerPoint() {
    var tw = document.getElementById('tw');
    if (!tw) return { x: 0, y: 0 };
    return { x: tw.clientWidth / 2, y: tw.clientHeight / 2 };
  }
  function toward(p, q, t) { return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }; }
  function fx() { return document.getElementById('fx'); }
  function addFx(html, x, y, cls, ttl) {
    var f = fx(); if (!f) return null;
    var d = document.createElement('div');
    d.className = cls; d.style.left = x + 'px'; d.style.top = y + 'px'; d.innerHTML = html;
    f.appendChild(d);
    if (ttl) setTimeout(function () { d.remove(); }, ttl);
    return d;
  }
  function bubbleAt(s, html, cls, ttl) {
    var p = seatPoint(s), c = centerPoint();
    var rp = relPos(s);
    var q = rp === 0 ? { x: p.x, y: p.y - p.r - 26 } : rp === 2 ? { x: p.x, y: p.y + p.r + 34 } : toward(p, c, 0.62);
    var b = addFx(html, q.x, q.y, 'bubble ' + (cls || ''), ttl || 2800);
    if (b) { b.style.transform = 'translate(-50%,-50%)'; }
  }
  function setTempExpr(s, expr, ms) {
    st.tempExpr[s] = { expr: expr, until: Date.now() + ms };
    updateSeats(st.screen === 'lobby' ? 'lobby' : 'game');
    setTimeout(function () { if (st.view) updateSeats(st.screen === 'lobby' ? 'lobby' : 'game'); }, ms + 30);
  }

  function drawPacts(v) {
    var pl = document.getElementById('pl'), tw = document.getElementById('tw');
    if (!pl || !tw) return;
    var pacts = v.phase === 'LOBBY' || v.phase === 'COMPLETE' ? [] : S.pactsFromMessages(v.messages && v.messages.length ? v.messages : (v.phase === 'RESULTS' && v.history.length ? v.history[v.history.length - 1].messages : []));
    var key = pacts.map(function (p) { return p.a + '-' + p.b; }).join() + ':' + tw.clientWidth + 'x' + tw.clientHeight;
    if (pl.getAttribute('data-k') === key) return;
    pl.setAttribute('data-k', key);
    var h = '<svg viewBox="0 0 ' + tw.clientWidth + ' ' + tw.clientHeight + '">';
    var labels = '';
    pacts.forEach(function (p) {
      var a = seatPoint(p.a), b = seatPoint(p.b), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      h += '<path d="M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y + '" stroke="#2b2420" stroke-width="7" stroke-linecap="round" opacity=".6"/><path d="M' + a.x + ' ' + a.y + ' L' + b.x + ' ' + b.y + '" stroke="#e0b44a" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round"/>';
      labels += '<div class="pactlabel" style="left:' + mx + 'px;top:' + my + 'px">' + HANDSHAKE + 'pact</div>';
    });
    pl.innerHTML = h + '</svg>' + labels;
  }

  /* chat and reactions arriving from the server */
  function processSocial(v) {
    (v.reactions || []).forEach(function (r) {
      if (st.seenReact[r.id]) return;
      st.seenReact[r.id] = 1;
      if (now() - r.at > 6000) return;
      var R = S.REACTIONS.filter(function (x) { return x.id === r.kind; })[0];
      if (!R) return;
      if (r.seat < 0) {
        var c = centerPoint(), tw = document.getElementById('tw');
        var x = (tw ? tw.clientWidth : 300) * (0.2 + Math.random() * 0.6);
        var b = addFx(esc(R.word) + '<small>the crowd</small>', x, c.y * 1.75, 'bubble react crowd', 2200);
        if (b) b.style.transform = 'translate(-50%,-50%)';
        Snd.play('pop');
        return;
      }
      bubbleAt(r.seat, esc(R.word), 'react', 1800);
      setTempExpr(r.seat, R.expr, 2200);
      Snd.play('pop');
    });
    var msgs = v.messages || [];
    if (msgs.length < st.msgSeen) st.msgSeen = 0;
    for (var i = st.msgSeen; i < msgs.length; i++) {
      var m = msgs[i], M = S.MESSAGES[m.msg];
      if (!M || now() - m.at > 8000) continue;
      if (m.to === v.you && m.msg === S.PACT_OFFER) Snd.play('sting');
      var to = m.to >= 0 && v.seats[m.to] ? (m.to === v.you ? 'to you' : 'to ' + v.seats[m.to].name) : 'to everyone';
      bubbleAt(m.seat, esc(M.text) + '<small>' + esc(to) + '</small>', '', 3200);
      setTempExpr(m.seat, M.friendly ? 'happy' : M.threat ? 'angry' : M.ominous ? 'smug' : 'shocked', 2600);
      if (!(m.to === v.you && m.msg === S.PACT_OFFER)) Snd.play('pop');
    }
    st.msgSeen = msgs.length;
  }

  /* ---------------- lobby ---------------- */
  function inviteUrl() {
    var code = st.session.code;
    var pub = window.bash && window.bash.space && window.bash.space.publicUrl;
    if (pub) return pub + '/-/?room=' + code;
    if (window.HAT_PUBLIC) return window.HAT_PUBLIC.replace(/\/$/, '') + '/-/?room=' + code;
    return location.origin + location.pathname + '?room=' + code;
  }
  function showLobby() {
    st.seatCache = []; st.msgSeen = 0; st.lobbyNames = null;
    setTimeout(function () { Snd.ambience(true); }, 0);
    var v = st.view;
    if (v.pub && st.flow !== 'quick' && v.you >= 0) st.flow = 'quick';
    setScreen('lobby',
      '<div class="screen page lobbyscreen">' +
      pageHead(v.you < 0 ? 'Watching a table' : 'The Crooked Spoon', 'leave', 'Leave table') +
      (v.you < 0 ? '<div></div>' : flowBar(v.pub ? 'Table' : 'Party') || '<div></div>') +
      tableHTML('<div class="tblnote">' + (v.matchNo > 1 ? 'Revenge<br>is brewing' : 'Four seats.<br>No trust.') + '</div>') +
      '<div class="lobbyside"><div class="sheet lobbycard" id="lobbycard"></div>' +
      '<div class="lobbyact" id="lobbyact"></div></div>' +
      '</div>');
    updateLobby();
  }
  function pipsHTML(v) {
    return '<div class="pips" aria-label="' + v.seats.filter(Boolean).length + ' of 4 seated">' + v.seats.map(function (p) { return '<i class="' + (p ? 'on' : '') + '"></i>'; }).join('') + '</div>';
  }
  function updateLobby() {
    var v = st.view;
    var names = v.seats.map(function (p) { return p ? p.name : null; });
    if (st.lobbyNames) names.forEach(function (n, i) { if (n && st.lobbyNames[i] !== n && i !== v.you) { toast(n + ' sat down at the table.'); Snd.play('coin'); } });
    st.lobbyNames = names;
    updateSeats('lobby');
    processSocial(v);
    var filled = v.seats.filter(Boolean).length, full = filled === 4, empty = 4 - filled;
    var card = document.getElementById('lobbycard');
    var spect = v.you < 0;
    var share = '<div class="row"><button class="btn green small" data-a="copyinvite">' + SHARE + (v.pub ? 'Bring a friend' : 'Share invite') + '</button>' +
      (!ON_ITCH && window.bash && window.bash.share ? '<button class="btn paper small" data-a="chatinvite">Post in chat</button>' : '') + '</div>';
    var ch;
    if (v.pub) {
      ch = '<div class="lchead"><h3>' + (spect ? 'A public table' : 'Public table') + '</h3>' + pipsHTML(v) + '</div>' +
        '<div class="countdown">Starts in <b id="autostart">' + Math.max(0, Math.ceil((v.autoStartAt - now()) / 1000)) + '</b>s</div>' +
        '<div class="sub">Strangers can sit down. Bots take any empty seats.</div>' + (spect ? '' : share);
    } else {
      ch = '<div class="lchead"><h3>' + (spect ? 'Gathering a party' : full ? 'The party is here' : 'Gather your party') + '</h3>' + pipsHTML(v) + '</div>' +
        (spect ? '' : '<div class="sub">' + (full ? 'Everyone is seated. Nobody trusts anybody. Perfect.' : 'Friends join from their own phones with this code.') + '</div>' +
        '<button class="codebig copycode" data-a="copycode" aria-label="Party code ' + esc(v.code) + ', tap to copy">' + esc(v.code).split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '<small>Tap to copy</small></button>' + (full ? '' : share));
    }
    if (card.getAttribute('data-h') !== ch) { card.innerHTML = ch; card.setAttribute('data-h', ch); }
    var a = document.getElementById('lobbyact');
    var h, how = '<button class="linkbtn" data-a="rules">How to play</button>';
    var hostName = esc(v.seats[v.hostSeat] ? v.seats[v.hostSeat].name : 'the host');
    if (spect) {
      h = v.seats.some(function (p) { return !p; }) ? '<button class="btn green" data-a="sitdown" data-c="' + v.code + '">Take a seat</button>'
        : '<div class="lobby-status">The table is full. The split is about to start.</div>';
    } else if (v.pub) {
      h = '<div class="lobby-status">' + filled + ' of 4 seated<span class="dots"><i></i><i></i><i></i></span></div>' +
        (v.isHost ? '<button class="btn" data-a="start">Start now</button>' : '') + how;
    } else if (v.isHost) {
      h = (full ? '<button class="btn gold go" data-a="start">Start the split</button>'
        : '<button class="btn paper" data-a="bots">Fill ' + empty + (empty === 1 ? ' seat' : ' seats') + ' with bots</button>' +
          '<div class="lobby-status small">Waiting for ' + empty + ' more. Or let bots play the empty seats.</div>') + how;
    } else {
      h = '<div class="lobby-status">' + (full ? 'Waiting for ' + hostName + ' to start' : filled + ' of 4 seated. Waiting for more adventurers') + '<span class="dots"><i></i><i></i><i></i></span></div>' + how;
    }
    if (a.getAttribute('data-h') !== h) { a.innerHTML = h; a.setAttribute('data-h', h); }
  }
  var SHARE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" style="margin-right:6px"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------------- game ---------------- */
  function showGame() {
    st.seatCache = []; st.panelKey = ''; st.roundKey = '';
    setScreen('game',
      '<div class="screen gamescreen">' +
      '<div class="topbar"><button class="back" data-a="leave" aria-label="Leave match" style="width:32px">&larr;</button><div class="ttl"><div class="rnd" id="rnd"></div><div class="hname" id="hname"></div></div><div class="timer" id="timer" aria-label="Time left">&nbsp;</div><button class="iconbtn helpbtn" data-a="rules" aria-label="Rules">?</button>' + soundBtn() + '</div>' +
      '<div class="phasebar" id="phasebar"></div>' +
      tableHTML() +
      '<div class="sheet panel" id="panel"></div>' +
      '</div>');
  }

  function heistOf(v) { return S.HEIST_BY_ID[v.heistId] || S.HEISTS[0]; }
  /* gold amounts for the current treasure: each one is worth more than the last */
  function rcfg(v, round) { return E.roundConfig(E.normalizeConfig(v.config), round || v.round || 1); }
  function worthList(v) { var o = []; for (var r = 1; r <= v.config.rounds; r++) o.push(rcfg(v, r).treasureValue); return o; }
  function scaleWord(m) { return m === 2 ? 'doubled' : m === 3 ? 'tripled' : m > 3 ? 'x' + m : ''; }
  function priceTag(v, cls) { var c = rcfg(v); return '<span class="pricetag ' + (cls || '') + (v.round === v.config.rounds && v.config.rounds > 1 ? ' top' : '') + '"><b>' + c.treasureValue + '</b> gold</span>'; }

  function updateGame(prev) {
    var v = st.view;
    var rk = v.gameId + ':' + v.round;
    if (rk !== st.roundKey) {
      st.roundKey = rk;
      st.local = { action: null, target: null, talkTo: -1, talkOpen: false };
      st.exprs = ['neutral', 'neutral', 'neutral', 'neutral'];
      st.msgSeen = 0;
      var f = fx(); if (f) { f.innerHTML = ''; f.classList.remove('settled'); }
      document.getElementById('tc').innerHTML = A.treasureSVG(heistOf(v).id) + priceTag(v) + '<div class="stamp" id="stamp"></div>';
    }
    var h = heistOf(v);
    document.getElementById('rnd').textContent = (v.practice ? 'Practice · ' : '') + 'Treasure ' + v.round + ' of ' + v.config.rounds + ' · ' + rcfg(v).treasureValue + ' gold';
    var hn = document.getElementById('hname'); hn.textContent = h.title; hn.className = 'hname' + (h.title.length > 20 ? ' long' : '');
    renderSteps();
    updateSeats('game');
    processSocial(v);
    drawPacts(v);

    if (v.phase === 'NEGOTIATION' && !st.introShown[rk] && v.you >= 0) { st.introShown[rk] = 1; showIntro(v); }
    if (v.phase !== 'NEGOTIATION') closeIntro();
    if (v.phase === 'REVEAL') autoReveal(v);
    if (v.phase === 'RESULTS') playRevealIfNeeded(v);
    renderPanel();
    tickTimer();
  }

  function renderSteps() {
    var v = st.view, pbe = document.getElementById('phasebar');
    if (!v || !pbe) return;
    var steps = [['NEGOTIATION', 'Scheme'], ['COMMIT', 'Decide'], ['REVEAL', 'Reveal'], ['RESULTS', 'Results']];
    var pi = steps.findIndex(function (x) { return x[0] === v.phase; });
    if (v.phase === 'COMPLETE') pi = 3;
    if (st.revealing) pi = 2;
    var pb = '<div class="steps">' + steps.map(function (x, i) { return '<span class="step' + (i < pi ? ' done' : i === pi ? ' on' : '') + '">' + x[1] + '</span>'; }).join('<i></i>') + '</div>';
    if (v.you < 0) pb = '<span class="watchtag">Watching</span> ' + pb;
    if (v.watching) pb += '<span class="eyes">' + v.watching + ' watching</span>';
    if (pbe.innerHTML !== pb) pbe.innerHTML = pb;
  }
  function tickTimer() {
    if (st.screen === 'game') renderSteps();
    var as = document.getElementById('autostart');
    if (as && st.view) { var n = String(Math.max(0, Math.ceil((st.view.autoStartAt - now()) / 1000))); if (as.textContent !== n) as.textContent = n; }
    var v = st.view, el = document.getElementById('timer');
    if (!el || !v) return;
    if (!v.deadline || v.phase === 'LOBBY' || v.phase === 'COMPLETE' || st.revealing || v.phase === 'REVEAL') { if (el.className !== 'timer off') { el.innerHTML = '&nbsp;'; el.className = 'timer off'; } return; }
    var left = Math.max(0, Math.ceil((v.deadline - now()) / 1000));
    var t = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
    if (el.textContent !== t) el.textContent = t;
    var tot = { NEGOTIATION: v.config.negotiationSeconds, COMMIT: v.config.commitSeconds, REVEAL: v.config.revealSeconds, RESULTS: v.config.resultsSeconds }[v.phase] || 30;
    el.style.setProperty('--p', Math.max(0, Math.min(1, (v.deadline - now()) / 1000 / tot)).toFixed(3));
    el.className = 'timer' + (left <= 8 && v.phase !== 'RESULTS' ? ' low' : '');
    if (v.you >= 0 && v.phase === 'COMMIT' && !v.committed[v.you] && left === 10) {
      var wk = v.gameId + ':' + v.round;
      if (st.warned !== wk) { st.warned = wk; toast('10 seconds! Seal a card or lose your share.'); Snd.play('thunk'); }
    }
  }
  setInterval(tickTimer, 250);
  var rsz;
  window.addEventListener('resize', function () {
    clearTimeout(rsz);
    rsz = setTimeout(function () { if (st.view && st.screen === 'game') drawPacts(st.view); }, 120);
  });

  /* intro */
  function showIntro(v) {
    var h = heistOf(v);
    var old = document.getElementById('intro'); if (old) old.remove();
    var rules = v.round === 1 ? '<div class="rules-mini">' + ['HELP', 'STEAL', 'GUARD'].map(function (a) {
      return '<div><img class="remb" src="emblems/' + a.toLowerCase() + '.webp" alt="' + S.ACTION_TEXT[a].label + '">' + esc(S.ACTION_TEXT[a].short) + '</div>';
    }).join('') + '</div><div class="sub" style="margin:-4px 0 10px">Each treasure is worth more than the last: <b>' + worthList(v).join(', then ') + ' gold</b>, split four ways. Most gold after ' + v.config.rounds + ' treasures wins.</div>' : standingsHTML(v);
    var rc = rcfg(v);
    var worth = '<div class="worth">Sells for <b>' + rc.treasureValue + ' gold</b> &middot; ' + rc.startingGold + ' each' +
      (rc.scale > 1 ? '<small>Thefts, fines and bonuses are ' + scaleWord(rc.scale) + (v.round === v.config.rounds ? '. The biggest prize of the night.' : '.') + '</small>' : '') + '</div>';
    var d = document.createElement('div');
    d.className = 'overlay'; d.id = 'intro';
    d.innerHTML = '<div class="sheet intro"><div class="kicker">Treasure ' + v.round + ' of ' + v.config.rounds + '</div><h2>' + esc(h.title) + '</h2>' +
      A.treasureSVG(h.id) + worth + '<p>' + esc(h.intro) + '</p>' + rules +
      '<button class="btn gold" data-a="closeintro">Divide the loot</button></div>';
    app.querySelector('.screen').appendChild(d);
    Snd.play('chest');
    setTimeout(closeIntro, v.round === 1 ? 14000 : 9000);
  }
  function standingsHTML(v) {
    var order = [0, 1, 2, 3].sort(function (a, b) { return v.scores[b] - v.scores[a] || a - b; });
    return '<div class="standings">' + order.map(function (s) {
      return '<div>' + mini(v.seats[s].character, v.scores[s] === v.scores[order[0]] ? 'smug' : 'neutral') + '<b>' + v.scores[s] + '</b><span>' + esc(s === v.you ? 'You' : v.seats[s].name) + '</span></div>';
    }).join('') + '</div>';
  }
  function showRules() {
    var v = st.view, c = v && v.config ? rcfg(v) : E.roundConfig(E.DEFAULT_CONFIG, 1);
    var wl = v && v.config ? worthList(v) : [1, 2, 3].map(function (r) { return E.roundConfig(E.DEFAULT_CONFIG, r).treasureValue; });
    var old = document.getElementById('rules'); if (old) { old.remove(); return; }
    var d = document.createElement('div');
    d.className = 'overlay'; d.id = 'rules';
    d.innerHTML = '<div class="sheet intro rules"><h2>How to rob your friends</h2>' +
      '<p>The party sells one treasure at a time, and each sale puts a share of gold in front of everyone. Each treasure is worth more than the last: <b>' + wl.join(', then ') + ' gold</b>. This one puts <b>' + c.startingGold + ' gold</b> in front of each of you, and every number below grows with it. Then everyone secretly picks one card, and all cards are revealed at once.</p>' +
      '<div class="rl">' + A.iconSVG('HELP') + '<div><b>Help</b> a friend: every theft aimed at them is blocked. If someone tries, you earn <b>+' + c.helpReward + '</b> and the thief\'s fine. If you <b>help each other</b>, you both get <b>+' + c.pactBonus + '</b>.</div></div>' +
      '<div class="rl">' + A.iconSVG('STEAL') + '<div><b>Steal</b> from a friend: take <b>' + c.stealAmount + ' gold</b>. If they guard or are protected, you\'re caught and pay a <b>' + c.caughtFine + '-gold fine</b>.</div></div>' +
      '<div class="rl">' + A.iconSVG('GUARD') + '<div><b>Guard</b>: every theft aimed at you is blocked, and each thief pays you their fine.</div></div>' +
      '<p><b>Pacts</b> are promises made out loud. Nothing forces anyone to keep them. That\'s the point.</p>' +
      '<p>Forget to choose and your share of that treasure is lost. Most gold after <b>' + c.rounds + ' treasures</b> wins.</p>' +
      '<button class="btn gold" data-a="closerules">Got it</button></div>';
    (app.querySelector('.screen') || app).appendChild(d);
  }
  function closeIntro() { var d = document.getElementById('intro'); if (d) d.remove(); }

  /* panel */
  function renderPanel() {
    var v = st.view, p = document.getElementById('panel');
    if (!p) return;
    var key, html;
    var you = v.you;
    if (you < 0 && v.phase !== 'RESULTS' && v.phase !== 'COMPLETE') {
      key = 'W' + v.phase + v.round + ':' + v.messages.length + ':' + (v.committed || []).map(Boolean).join();
      html = panelWatch(v);
    } else if (v.phase === 'NEGOTIATION') {
      key = 'N' + v.round + ':' + v.ready[you] + ':' + st.local.talkTo + ':' + v.ready.join() + ':' + v.messages.length + ':' + v.seats.map(function (s) { return s.connected; }).join();
      html = panelNegotiation(v);
    } else if (v.phase === 'COMMIT') {
      key = 'C' + v.round + ':' + !!v.committed[you] + ':' + st.local.action + ':' + st.local.target + ':' + st.local.talkOpen + ':' + st.local.talkTo + ':' + v.committed.map(Boolean).join() + ':' + (st.local.talkOpen ? v.messages.length : 0);
      html = panelCommit(v);
    } else if (v.phase === 'REVEAL') {
      key = 'R' + v.round + ':' + (v.revealed || []).join() + ':' + (st.revealSent[v.gameId + ':' + v.round] || '');
      html = panelReveal(v);
    } else if (v.phase === 'RESULTS' || v.phase === 'COMPLETE') {
      key = 'S' + v.round + ':' + st.revealing + ':' + (v.next ? v.next.join() : '') + ':' + v.phase;
      html = panelResults(v);
    }
    if (key !== st.panelKey) { st.panelKey = key; p.innerHTML = html; }
  }
  function crowdUI() {
    return '<div class="label">Cheer from the crowd</div>' + reactUI();
  }
  function playCTA() { return '<button class="btn" data-a="quick">Play the next one yourself</button>'; }
  function panelWatch(v) {
    var head = v.phase === 'NEGOTIATION' ? ['They\'re scheming', 'Pacts and promises are flying. Someone is lying.']
      : v.phase === 'COMMIT' ? ['Envelopes are being sealed', (v.committed || []).filter(Boolean).length + ' of 4 have chosen in secret.']
      : ['Breaking the seals', 'The reveal is coming.'];
    return '<div><h3>' + head[0] + '</h3><div class="sub">' + head[1] + '</div></div>' +
      '<div class="scroll" style="display:flex;flex-direction:column;gap:8px">' + chatLog(v) + crowdUI() + '</div>' + playCTA();
  }
  function myPacts(v) {
    return S.pactsFromMessages(v.messages).filter(function (p) { return p.a === v.you || p.b === v.you; }).map(function (p) { return p.a === v.you ? p.b : p.a; });
  }
  var SWEET = [0, 1, 2, 3], THREAT = [4, 5];
  function talkUI(v, allowPacts) {
    var others = [0, 1, 2, 3].filter(function (s) { return s !== v.you; });
    var to = st.local.talkTo;
    var pacts = myPacts(v), offersToMe = S.pendingOffers(v.messages, v.you);
    function tag(s) {
      if (pacts.indexOf(s) >= 0) return '<em class="wtag pact">' + HANDSHAKE + 'Pact</em>';
      if (offersToMe.indexOf(s) >= 0) return '<em class="wtag ask">Wants a pact</em>';
      if (v.messages.some(function (m) { return m.seat === v.you && m.to === s && m.msg === S.PACT_OFFER; })) return '<em class="wtag sent">Offer sent</em>';
      return v.seats[s].isBot ? '<em class="wtag">Bot</em>' : '';
    }
    var people = '<div class="whos" role="group" aria-label="Scheme with">' + others.map(function (s) {
      return '<button class="who" data-a="talkto" data-s="' + (to === s ? -1 : s) + '" aria-pressed="' + (to === s) + '">' +
        A.portrait(v.seats[s].character, pacts.indexOf(s) >= 0 ? 'smug' : 'neutral', 'wface') + '<b>' + esc(v.seats[s].name) + '</b>' + tag(s) + '</button>';
    }).join('') + '</div>';
    var moves;
    if (to >= 0) {
      var nm = esc(v.seats[to].name), pactMove = '';
      if (allowPacts) {
        if (pacts.indexOf(to) >= 0) pactMove = '<span class="move done">' + HANDSHAKE + '<b>Pact sealed</b><i>Help each other for +' + rcfg(v).pactBonus + ' each</i></span>';
        else if (offersToMe.indexOf(to) >= 0) pactMove = '<button class="move pact" data-a="acceptpact" data-s="' + to + '">' + HANDSHAKE + '<b>Shake on it</b><i>' + nm + ' offered you a pact</i></button>';
        else {
          var sent = v.messages.some(function (m) { return m.seat === v.you && m.to === to && m.msg === S.PACT_OFFER; });
          pactMove = '<button class="move pact" data-a="pact"' + (sent ? ' disabled' : '') + '>' + HANDSHAKE + '<b>' + (sent ? 'Offer sent' : 'Offer a pact') + '</b><i>' + (sent ? 'Waiting for ' + nm : 'Promise to protect each other') + '</i></button>';
        }
      }
      moves = '<div class="moves">' + pactMove +
        '<button class="move" data-a="move" data-k="sweet"><svg class="mi" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#c7505a" stroke="#2b2420" stroke-width="1.8" stroke-linejoin="round"/></svg><b>Sweet-talk</b><i>Win ' + nm + '\'s trust</i></button>' +
        '<button class="move" data-a="move" data-k="threat"><svg class="mi" viewBox="0 0 24 24"><path d="M5 19 17 7V4h3v3L8 19M6 15l3 3M4 20l2-2" fill="none" stroke="#2b2420" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 4h3v3" fill="#c9a24a"/></svg><b>Threaten</b><i>Warn ' + nm + ' off</i></button>' +
        '<button class="move" data-a="move" data-k="accuse"><span class="mi">?!</span><b>Call them out</b><i>Look suspicious</i></button>' +
        '</div>';
    } else {
      moves = '<div class="label">Or tell everyone</div><div class="chips">' + [2, 7, 6, 0].map(function (i) { return '<button class="chip" data-a="say" data-m="' + i + '">' + esc(S.MESSAGES[i].text) + '</button>'; }).join('') + '</div>';
    }
    var hint = to < 0 && !(v.practice && v.round === 1 && !LS.get('hat:coached', false)) ? '<div class="whohint">Tap someone to scheme with them.</div>' : '';
    return '<div>' + hint + people + '</div>' + moves;
  }
  function chatLog(v) {
    var msgs = (v.messages || []).slice(-4);
    if (!msgs.length) return '';
    return '<div class="log" aria-label="Recent chat">' + msgs.map(function (m) {
      var from = m.seat === v.you ? 'You' : v.seats[m.seat].name;
      var to = m.to < 0 ? 'everyone' : m.to === v.you ? 'you' : v.seats[m.to].name;
      return '<div' + (m.to === v.you ? ' class="tome"' : '') + '><b>' + esc(from) + '</b> &rarr; ' + esc(to) + ': ' + esc(S.MESSAGES[m.msg] ? S.MESSAGES[m.msg].text : '') + '</div>';
    }).join('') + '</div>';
  }
  function offersUI(v) {
    return S.pendingOffers(v.messages, v.you).filter(function (o) { return o !== st.local.talkTo; }).map(function (o) {
      return '<div class="offer slim">' + mini(v.seats[o].character, 'happy') + '<div><b>' + esc(v.seats[o].name) + '</b> wants a pact.</div>' +
        '<button class="btn green small" data-a="acceptpact" data-s="' + o + '">' + HANDSHAKE + 'Shake</button><button class="btn paper small" data-a="declinepact" data-s="' + o + '">No</button></div>';
    }).join('');
  }
  function reactUI() {
    return '<div class="reacts">' + S.REACTIONS.map(function (r) { return '<button data-a="react" data-k="' + r.id + '" aria-label="' + r.label + '">' + r.label + '</button>'; }).join('') + '</div>';
  }
  function waitingNames(v, flags) {
    var w = [];
    for (var s = 0; s < 4; s++) if (!flags[s] && !v.seats[s].isBot) w.push(s === v.you ? 'you' : v.seats[s].name);
    return w;
  }
  function panelNegotiation(v) {
    var ready = v.ready[v.you];
    var wait = waitingNames(v, v.ready);
    var pacts = myPacts(v);
    var tip = coachTip(v, 'scheme');
    return tip + '<div><h3>Scheme with the party</h3><div class="sub"' + (tip && !pacts.length ? ' hidden' : '') + '>' + (pacts.length ? 'You shook on it with ' + esc(S.listNames(pacts.map(function (p) { return v.seats[p].name; }))) + '. Whether you mean it is your business.' : 'Make promises. Offer pacts. Nobody has to keep them.') + '</div></div>' +
      '<div class="scroll" style="display:flex;flex-direction:column;gap:8px">' + offersUI(v) + talkUI(v, true) + chatLog(v) + '</div>' +
      (ready ? '<div class="center muted" style="font-style:italic">Waiting for ' + esc(S.listNames(wait)) + '&hellip;</div>'
        : '<button class="btn green" data-a="ready">I\'m ready to decide</button>');
  }
  function coachTip(v, step) {
    if (!v.practice || v.round !== 1 || LS.get('hat:coached', false)) return '';
    var t = {
      scheme: '<b>Tap someone to scheme.</b> A pact pays +' + rcfg(v).pactBonus + ' each if you both Help each other. Bots lie too.',
      choose: '<b>Choose in secret.</b> Help shields a friend. Steal robs anyone unprotected. Guard catches thieves and fines them.',
      sealed: '<b>Sealed.</b> Your choice is locked in an envelope. Nobody sees it until everyone reveals at once.',
      after: '<b>That\'s one treasure.</b> Two more to go. Whoever has the most gold after three wins. Remember who robbed you.'
    }[step];
    return '<div class="coach" role="note"><span class="cface">' + A.portrait('finch', 'smug', 'cport') + '</span><div>' + t + '</div><button class="coachx" data-a="nocoach" aria-label="Hide tips">&times;</button></div>';
  }
  function decisionKey(v) { return 'hat:dec:' + v.gameId + ':' + v.round + ':' + v.you; }
  function actionWord(a, t, v) {
    if (a === 'GUARD') return 'Guard your own gold';
    var n = v.seats[t] ? v.seats[t].name : '?';
    return a === 'HELP' ? 'Protect ' + n : 'Rob ' + n;
  }
  function panelCommit(v) {
    if (v.committed[v.you]) {
      var d = LS.get(decisionKey(v), null);
      var wait = waitingNames(v, v.committed);
      return coachTip(v, 'sealed') + '<div class="sealed"><div class="env">' + A.iconSVG('SEAL') + '</div><div><h3>Envelope sealed</h3>' +
        (d ? '<div class="sub">Only you can see this: <b>' + esc(actionWord(d.action, d.target, v)) + '</b></div><div class="hash">seal ' + esc(v.committed[v.you]) + '&hellip;</div>'
          : v.autopilot && v.autopilot[v.you] ? '<div class="sub">You stepped away, so a bot chose for you this split. You\'re back in control for the next treasure.</div>'
          : '<div class="sub">Sealed on another device. Open this game there to reveal it, or it will be forfeited.</div>') +
        '</div></div>' +
        '<div class="center muted" style="font-style:italic">' + (wait.length ? 'Still deciding: ' + esc(S.listNames(wait)) : 'Everyone has sealed.') + '</div>' +
        (st.local.talkOpen ? '<div class="scroll" style="display:flex;flex-direction:column;gap:8px">' + talkUI(v, false) + reactUI() + chatLog(v) + '</div>'
          : '<button class="btn paper small" data-a="talkopen">Taunt the party</button>');
    }
    var a = st.local.action, t = st.local.target;
    var cfg = rcfg(v);
    var cards = '<div class="cards" role="group" aria-label="Your secret action">' + ['HELP', 'STEAL', 'GUARD'].map(function (x) {
      return '<button class="card emb ' + x + '" data-a="pickact" data-x="' + x + '" aria-pressed="' + (a === x) + '" aria-label="' + S.ACTION_TEXT[x].label + ': ' + esc(S.ACTION_TEXT[x].short) + '"><img src="emblems/' + x.toLowerCase() + '.webp" alt="" draggable="false"></button>';
    }).join('') + '</div>';
    var detail = '';
    if (!a) detail = '<div class="explain hint">Tap a shield. Nobody sees your choice until the reveal.</div>';
    if (a) detail = '<div class="explain">' + esc(S.ACTION_TEXT[a].detail.replace('{reward}', cfg.helpReward).replace('{steal}', cfg.stealAmount).replace(/\{fine\}/g, cfg.caughtFine).replace('{pact}', cfg.pactBonus)) + '</div>';
    var pacts = myPacts(v);
    var targets = '';
    if (a === 'HELP' || a === 'STEAL') {
      targets = '<div><div class="label">' + (a === 'HELP' ? 'Protect who?' : 'Rob who?') + '</div><div class="targets">' +
        [0, 1, 2, 3].filter(function (s) { return s !== v.you; }).map(function (s) {
          return '<button class="tgt" data-a="picktgt" data-s="' + s + '" aria-pressed="' + (t === s) + '">' + mini(v.seats[s].character, a === 'STEAL' ? 'neutral' : 'happy') + '<span>' + esc(v.seats[s].name) + (pacts.indexOf(s) >= 0 ? '<em class="ptag">pact</em>' : '') + '</span></button>';
        }).join('') + '</div></div>';
    }
    var valid = a === 'GUARD' || ((a === 'HELP' || a === 'STEAL') && t !== null && t !== v.you);
    return coachTip(v, 'choose') + '<div><h3>Choose in secret</h3>' + (pacts.length ? '<div class="sub">' + HANDSHAKE + ' You promised to protect ' + esc(S.listNames(pacts.map(function (p) { return v.seats[p].name; }))) + '.</div>' : '') + '</div>' +
      '<div class="scroll" style="display:flex;flex-direction:column;gap:9px;padding-top:16px;margin-top:-8px">' + cards + targets + detail + '</div>' +
      '<button class="btn" data-a="lock"' + (valid ? '' : ' disabled') + '>' + (valid ? 'Seal it: ' + esc(actionWord(a, t, v)) : !a ? 'Pick a shield' : a === 'STEAL' ? 'Now pick who to rob' : 'Now pick who to protect') + '</button>';
  }
  function panelReveal(v) {
    var d = LS.get(decisionKey(v), null);
    var note = '';
    if (v.committed[v.you] && !d) note = v.autopilot && v.autopilot[v.you] ? '<div class="explain">A bot played this split for you while you were away.</div>' : '<div class="explain">Your envelope was sealed on another device, so it can\'t be opened here.</div>';
    if (!v.committed[v.you]) note = '<div class="explain">You didn\'t seal an envelope in time. Your gold sits unguarded and won\'t be banked this time.</div>';
    return '<div class="center"><h3>Breaking the seals&hellip;</h3><div class="sub">Every envelope is checked against its seal. No changing your mind.</div></div>' + note;
  }
  function describe(res, s, v) {
    var d = res.decisions[s], N = function (i) { return esc(v.seats[i].name); };
    if (d.status === 'FORFEIT') return A.iconSVG('FORFEIT') + ' Never opened the envelope';
    if (d.status === 'ABSENT') return A.iconSVG('FORFEIT') + ' Never decided';
    var bits = [];
    if (d.action === 'STEAL') {
      var stl = res.steals.filter(function (x) { return x.thief === s; })[0];
      bits.push(A.iconSVG('STEAL') + ' Robbed ' + N(d.target) + (stl && stl.success ? ', took <b>' + stl.amount + '</b>' : ', <b>caught</b>' + (stl && stl.fine ? ', paid <b class="neg">' + stl.fine + '</b> fine' : '')));
    } else if (d.action === 'HELP') {
      var hp = res.helps.filter(function (x) { return x.helper === s; })[0];
      var earned = res.bonus[s] + ((res.fineIn && res.fineIn[s]) || 0);
      var mutual = (res.mutual || []).some(function (m) { return m.a === s || m.b === s; });
      bits.push(A.iconSVG('HELP') + ' Protected ' + N(d.target) + (mutual ? ' (mutual!)' : '') + (earned ? ', earned <b class="pos">+' + earned + '</b>' : ''));
    } else {
      var g = res.guards.filter(function (x) { return x.seat === s; })[0];
      bits.push(A.iconSVG('GUARD') + ' Guarded' + (g && g.blocked ? ', caught <b>' + g.blocked + '</b>' + (res.fineIn && res.fineIn[s] ? ', fined <b class="pos">+' + res.fineIn[s] + '</b>' : '') : ''));
    }
    if (res.stolenFrom[s]) bits.push('lost <b class="neg">' + res.stolenFrom[s] + '</b>');
    return bits.join('; ');
  }
  function panelResults(v) {
    var res = v.history[v.history.length - 1];
    if (!res) return '';
    if (st.revealing) return '<div class="center"><h3>The reveal</h3></div><div class="scroll"><div class="revealcap" id="revcap"></div></div><button class="btn paper small" data-a="skip">Skip to results</button>';
    var names = v.seats.map(function (s) { return s.name; });
    var lines = S.roundCommentary(res, { names: names, gameId: v.gameId, prev: v.history.length > 1 ? v.history[v.history.length - 2] : null });
    var last = v.round >= v.config.rounds;
    if (v.practice && last && v.phase === 'COMPLETE') LS.set('hat:coached', true);
    var me = v.you, mine = v.next && v.next[me];
    var wait = v.next ? waitingNames(v, v.next) : [];
    if (me < 0) {
      return '<div><h3>' + esc(heistOf(v).title) + ': the damage</h3></div>' +
        '<div class="scroll" style="display:flex;flex-direction:column;gap:8px">' +
        lines.map(function (l) { return '<div class="comment">' + esc(l.text) + '</div>'; }).join('') + crowdUI() + '</div>' + playCTA();
    }
    var myDelta = res.banked[me] - res.start[me];
    var rank = 1 + res.scoresAfter.filter(function (x) { return x > res.scoresAfter[me]; }).length;
    var tied = res.scoresAfter.filter(function (x) { return x === res.scoresAfter[me]; }).length > 1;
    var place = (tied ? 'tied ' : '') + ['1st', '2nd', '3rd', '4th'][rank - 1];
    var mine2 = coachTip(v, 'after') + '<div class="mine"><div class="mnum ' + (myDelta > 0 ? 'pos' : myDelta < 0 ? 'neg' : '') + '">' + (myDelta > 0 ? '+' : '') + myDelta + '</div><div><div class="what">' + describe(res, me, v) +
      res.steals.filter(function (x) { return x.target === me; }).map(function (x) { return '<br>' + esc(v.seats[x.thief].name) + (x.success ? ' robbed you of <b class="neg">' + x.amount + '</b>' : ' tried to rob you and failed'); }).join('') +
      '</div><div class="where">' + res.scoresAfter[me] + ' gold total &middot; ' + place + (last ? '' : ' with ' + (v.config.rounds - v.round) + ' treasure' + (v.config.rounds - v.round === 1 ? '' : 's') + ' left') + '</div></div></div>';
    return '<div><h3>' + esc(heistOf(v).title) + ': the damage</h3></div>' + mine2 +
      '<div class="scroll" style="display:flex;flex-direction:column;gap:8px">' +
      lines.map(function (l) { return '<div class="comment">' + esc(l.text) + '</div>'; }).join('') +
      '<div class="results">' + [0, 1, 2, 3].map(function (s) {
        var delta = res.banked[s] - res.start[s];
        return '<div class="rrow">' + mini(v.seats[s].character, st.exprs[s]) + '<div><div class="who">' + esc(v.seats[s].name) + (s === me ? ' (you)' : '') + '</div><div class="what">' + describe(res, s, v) + '</div></div>' +
          '<div class="num ' + (delta > 0 ? 'pos' : delta < 0 ? 'neg' : '') + '">' + (delta > 0 ? '+' : '') + delta + '<small>total ' + res.scoresAfter[s] + '</small></div></div>';
      }).join('') + '</div>' + reactUI() + '</div>' +
      (mine ? '<div class="center muted" style="font-style:italic">Waiting for ' + esc(S.listNames(wait)) + '&hellip;</div>'
        : '<button class="btn gold" data-a="next">' + (last ? 'Read The Daily Vine' : 'On to the next treasure') + '</button>');
  }

  /* auto reveal of the locally stored decision */
  async function autoReveal(v) {
    var k = v.gameId + ':' + v.round;
    if (st.revealSent[k] || !v.committed[v.you] || (v.revealed && v.revealed[v.you])) return;
    var d = LS.get(decisionKey(v), null);
    if (!d) return;
    st.revealSent[k] = 'sending';
    var ok = await act('reveal', { action: d.action, target: d.action === 'GUARD' ? -1 : d.target, salt: d.salt });
    st.revealSent[k] = ok ? 'done' : '';
    if (!ok) setTimeout(function () { if (st.view && st.view.phase === 'REVEAL') autoReveal(st.view); }, 2000);
  }

  /* ---------------- the reveal theatre ---------------- */
  function finalExprs(res) {
    return [0, 1, 2, 3].map(function (s) {
      var d = res.decisions[s];
      if (d.status !== 'REVEALED') return 'sad';
      if (res.stolenFrom[s] >= 15) return 'sad';
      if (res.stolenFrom[s] > 0) return 'shocked';
      var mySteal = res.steals.filter(function (x) { return x.thief === s; })[0];
      if (mySteal) return mySteal.success ? 'smug' : 'angry';
      if (res.bonus[s] > 0) return 'happy';
      var g = res.guards.filter(function (x) { return x.seat === s; })[0];
      if (g && g.blocked) return 'smug';
      return 'neutral';
    });
  }
  function playRevealIfNeeded(v) {
    var res = v.history[v.history.length - 1];
    var key = v.gameId + ':' + v.history.length;
    if (!res || st.revealPlayed[key] || st.revealing) return;
    st.revealPlayed[key] = 1;
    // Joined late or refreshed long after: skip straight to results.
    if (v.phase === 'RESULTS' && v.deadline && v.deadline - now() < (v.config ? 8000 : 0)) { st.exprs = finalExprs(res); return; }
    runReveal(res, v);
  }
  function placeActCard(s, d, v) {
    var p = seatPoint(s), rp = relPos(s), tw = document.getElementById('tw');
    var tall = tw.clientHeight > tw.clientWidth * 0.85;
    var q = rp === 0 ? { x: p.x - p.r - 50, y: p.y + 6 } : rp === 2 ? { x: p.x + p.r + 50, y: p.y - 2 }
      : tall ? { x: p.x + (rp === 1 ? 1 : -1) * 8, y: p.y + p.r + 66 } : { x: p.x + (rp === 1 ? 1 : -1) * (p.r + 46), y: p.y - 8 };
    q.x = Math.max(42, Math.min(tw.clientWidth - 42, q.x));
    var kind = d.status === 'REVEALED' ? d.action : 'FORFEIT';
    var label = kind === 'FORFEIT' ? 'No show' : S.ACTION_TEXT[kind].label;
    var sub = kind === 'HELP' || kind === 'STEAL' ? (kind === 'HELP' ? '&rarr; ' : '&rarr; ') + esc(v.seats[d.target].name) : '';
    var art = kind === 'FORFEIT' ? A.iconSVG(kind) + label : '<img src="emblems/' + kind.toLowerCase() + '.webp" alt="' + label + '">';
    var el = addFx(art + (sub ? '<small>' + sub + '</small>' : ''), q.x, q.y, 'actcard emb ' + kind);
    if (el) requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
  }
  function lineSVG(a, b, color, dash, id) {
    var f = fx(); if (!f) return;
    var tw = document.getElementById('tw');
    var svg = f.querySelector('svg.lines');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'lines');
      f.insertBefore(svg, f.firstChild);
    }
    svg.setAttribute('viewBox', '0 0 ' + tw.clientWidth + ' ' + tw.clientHeight);
    var mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M' + a.x + ' ' + a.y + ' Q' + mx + ' ' + my + ' ' + b.x + ' ' + b.y);
    path.setAttribute('fill', 'none'); path.setAttribute('stroke', color); path.setAttribute('stroke-width', '4');
    path.setAttribute('stroke-linecap', 'round'); if (dash) path.setAttribute('stroke-dasharray', dash);
    path.setAttribute('opacity', '.9');
    var len = 1000;
    if (!REDUCED) { path.style.strokeDashoffset = dash ? 0 : len; if (!dash) path.style.strokeDasharray = len; path.style.transition = 'stroke-dashoffset .45s ease-out'; }
    svg.appendChild(path);
    if (!REDUCED && !dash) requestAnimationFrame(function () { requestAnimationFrame(function () { path.style.strokeDashoffset = 0; }); });
    return { mx: mx, my: my };
  }
  function flyCoins(from, to, n, delay) {
    for (var i = 0; i < n; i++) (function (i) {
      setTimeout(function () {
        var c = addFx(A.iconSVG('COIN'), from.x, from.y, 'coinfly', 900);
        if (!c) return;
        var jx = (Math.random() - 0.5) * 18, jy = (Math.random() - 0.5) * 18;
        c.animate([
          { left: from.x + 'px', top: from.y + 'px', transform: 'translate(-50%,-50%) scale(.6)' },
          { left: ((from.x + to.x) / 2 + jx) + 'px', top: (Math.min(from.y, to.y) - 30 + jy) + 'px', transform: 'translate(-50%,-50%) scale(1.1)', offset: 0.5 },
          { left: to.x + 'px', top: to.y + 'px', transform: 'translate(-50%,-50%) scale(.8)' }
        ], { duration: REDUCED ? 10 : 650, easing: 'ease-in-out', fill: 'forwards' });
      }, (delay || 0) + i * 70);
    })(i);
  }
  function particles(kind) {
    if (REDUCED) return;
    var c = centerPoint();
    var shapes = {
      bubbles: '<svg width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#fff" fill-opacity=".5" stroke="#8fb7c9" stroke-width="1.5"/></svg>',
      feathers: '<svg width="18" height="10" viewBox="0 0 18 10"><path d="M1 5 Q9 -2 17 5 Q9 10 1 5Z" fill="#fff" stroke="#2b2420" stroke-width="1"/></svg>',
      crumbs: '<svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 3 L6 1 L9 6 L4 9Z" fill="#c48a3e" stroke="#2b2420" stroke-width="1"/></svg>',
      hearts: '<svg width="14" height="12" viewBox="0 0 14 12"><path d="M7 11 C0 6 1 1 4 1 C5.5 1 7 2.5 7 3.5 C7 2.5 8.5 1 10 1 C13 1 14 6 7 11Z" fill="#7d2a2e"/></svg>',
      sparks: '<svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 0 Q8 6 14 7 Q8 8 7 14 Q6 8 0 7 Q6 6 7 0Z" fill="#f6dc8a" stroke="#a87b22" stroke-width=".8"/></svg>',
      petals: '<svg width="10" height="10" viewBox="0 0 10 10"><rect width="10" height="10" fill="#e53b44"/><rect x="5" width="5" height="5" fill="#9e2836"/></svg>',
      splash: '<svg width="12" height="14" viewBox="0 0 12 14"><path d="M6 1 C10 7 11 9 11 10 A5 5 0 0 1 1 10 C1 9 2 7 6 1Z" fill="#8fc3d9" stroke="#2b2420" stroke-width="1"/></svg>'
    };
    for (var i = 0; i < 16; i++) {
      var el = addFx(shapes[kind] || shapes.crumbs, c.x + (Math.random() - 0.5) * 40, c.y + (Math.random() - 0.5) * 20, 'particle', 1700);
      if (!el) continue;
      var ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 80;
      el.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      el.style.setProperty('--dy', (Math.sin(ang) * dist * 0.7 + 40) + 'px');
      el.style.setProperty('--rot', ((Math.random() - 0.5) * 540) + 'deg');
    }
  }
  function caption(text) {
    var rc = document.getElementById('revcap');
    if (rc) { var d = document.createElement('div'); d.className = 'comment'; d.textContent = text; rc.appendChild(d); return; }
    var tw = document.getElementById('tw'); if (!tw) return;
    var c = document.getElementById('cap');
    if (!c) { c = document.createElement('div'); c.id = 'cap'; c.className = 'caption'; tw.appendChild(c); }
    c.textContent = text;
    c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
  }
  function clearCaption() { var c = document.getElementById('cap'); if (c) c.remove(); }

  /* ---- the big moments: only for things that happen to you ---- */
  function momentFor(s, backstab, v) {
    var me = v.you; if (me < 0) return null;
    var T = v.seats[s.thief], V = v.seats[s.target];
    if (s.target === me && s.success) return backstab
      ? { kind: 'betray', face: T.character, expr: 'smug', me: V.character, meExpr: 'angry', title: 'Backstabbed!', sub: T.name + ' shook on it. Then shook your purse.', amt: '\u2212' + s.amount }
      : { kind: 'robbed', face: T.character, expr: 'smug', me: V.character, meExpr: 'shocked', title: 'Robbed!', sub: T.name + ' helped themselves to your share.', amt: '\u2212' + s.amount };
    if (s.thief === me && s.success) return backstab
      ? { kind: 'heist', face: V.character, expr: 'shocked', me: T.character, meExpr: 'smug', title: 'Worth it?', sub: 'You broke your word to ' + V.name + '. They will remember.', amt: '+' + s.amount }
      : { kind: 'heist', face: V.character, expr: 'shocked', me: T.character, meExpr: 'smug', title: 'Got away with it', sub: 'You lifted ' + V.name + '\u2019s share.', amt: '+' + s.amount };
    if (s.thief === me && !s.success) return { kind: 'caught', face: V.character, expr: 'smug', me: T.character, meExpr: 'shocked', title: 'Caught!', sub: (V.name) + ' was ready for you.' + (s.fine ? ' The fine stings.' : ''), amt: s.fine ? '\u2212' + s.fine : '' };
    if (s.target === me && !s.success) return { kind: 'saved', face: T.character, expr: 'angry', me: V.character, meExpr: 'smug', title: 'Nice try', sub: T.name + ' reached for your gold and got nothing.', amt: s.fine ? '+fine' : '' };
    return null;
  }
  function showMoment(m, token) {
    return new Promise(function (resolve) {
      var host = document.querySelector('.gamescreen'); if (!host) return resolve();
      var d = document.createElement('div');
      d.className = 'moment ' + m.kind;
      d.setAttribute('role', 'alert');
      d.innerHTML = '<div class="mbg"></div><div class="mcard">' +
        '<div class="mfaces"><div class="mf them">' + A.portrait(m.face, m.expr) + '</div><div class="mf me">' + A.portrait(m.me, m.meExpr) + '</div></div>' +
        '<div class="mtitle">' + esc(m.title) + '</div>' +
        (m.amt ? '<div class="mamt">' + esc(m.amt) + (/^[\u2212+-]?\d+$/.test(m.amt) ? ' gold' : '') + '</div>' : '') +
        '<div class="msub">' + esc(m.sub) + '</div><div class="mtap">Tap to continue</div></div>';
      host.appendChild(d);
      var bad = m.kind === 'robbed' || m.kind === 'betray' || m.kind === 'caught';
      Snd.play(bad ? 'sad' : m.kind === 'honor' ? 'flourish' : 'coins');
      if (m.kind === 'betray') Snd.play('sting');
      try { if (bad && navigator.vibrate) navigator.vibrate(m.kind === 'betray' ? [60, 50, 120] : 80); } catch (e) {}
      var done = false, t;
      function close() { if (done) return; done = true; clearTimeout(t); clearInterval(iv); d.classList.add('out'); setTimeout(function () { d.remove(); }, 260); resolve(); }
      d.addEventListener('click', close);
      var iv = setInterval(function () { if (token.skipped) close(); }, 100);
      t = setTimeout(close, REDUCED ? 1600 : 2400);
    });
  }
  async function runReveal(res, v) {
    st.momentPact = 0;
    Snd.duck(true);
    st.revealing = true;
    var token = { skipped: false };
    st.revealToken = token;
    st.seatCache = [];
    var f0 = fx(); if (f0) Array.prototype.forEach.call(f0.querySelectorAll('.bubble'), function (n) { n.remove(); });
    updateSeats('game');
    renderPanel();
    var tw = document.getElementById('tw');
    var skipBtn = document.createElement('button');
    skipBtn.className = 'btn paper small skip'; skipBtn.style.width = 'auto'; skipBtn.textContent = 'Skip';
    skipBtn.setAttribute('data-a', 'skip');
    if (!document.querySelector('#panel [data-a="skip"]')) tw.appendChild(skipBtn);
    var wait = function (ms) { return token.skipped ? Promise.resolve() : sleep(REDUCED ? Math.min(ms, 350) : ms); };
    var names = v.seats.map(function (s) { return s.name; });
    var heist = heistOf(v);
    try {
      Snd.play('sting');
      caption('The envelopes are opened…');
      await wait(1000);
      var order = [0, 1, 2, 3].slice().sort(function (a, b) {
        var r = function (s) { var d = res.decisions[s]; return d.status !== 'REVEALED' ? 3 : { GUARD: 0, HELP: 1, STEAL: 2 }[d.action]; };
        return r(a) - r(b) || a - b;
      });
      for (var i = 0; i < order.length && !token.skipped; i++) {
        placeActCard(order[i], res.decisions[order[i]], v);
        Snd.play('slide');
        await wait(520);
      }
      await wait(350);
      // protection lines first
      res.helps.forEach(function (h) { if (!token.skipped) lineSVG(seatPoint(h.helper), seatPoint(h.ally), '#4b7a56', '2 8'); });
      var pactSet = {};
      S.pactsFromMessages(res.messages).forEach(function (p) { pactSet[p.a + '-' + p.b] = 1; });
      // thefts
      for (var k = 0; k < res.steals.length && !token.skipped; k++) {
        var s = res.steals[k];
        var a = seatPoint(s.thief), b = seatPoint(s.target);
        var bend = lineSVG(a, b, '#9a3a3c');
        var paw = addFx(A.iconSVG('PAW'), a.x, a.y, 'coinfly', 900);
        if (paw) {
          paw.style.width = '34px'; paw.style.height = '34px';
          paw.animate([{ left: a.x + 'px', top: a.y + 'px' }, { left: bend.mx + 'px', top: bend.my + 'px', offset: .5 }, { left: b.x + 'px', top: b.y + 'px' }], { duration: REDUCED ? 10 : 480, fill: 'forwards', easing: 'ease-in' });
        }
        await wait(480);
        var backstab = pactSet[Math.min(s.thief, s.target) + '-' + Math.max(s.thief, s.target)] ||
          res.helps.some(function (h) { return h.helper === s.target && h.ally === s.thief; });
        if (backstab) {
          addFx('BACKSTABBED!', b.x, b.y + b.r + 16, 'floaty backstab', 2200);
          Snd.play('sad', 300);
        }
        if (!s.success) {
          addFx(A.iconSVG('SHIELD'), b.x, b.y, 'shieldpop', 1000);
          addFx('CAUGHT', b.x, b.y - b.r - 8, 'floaty block', 1500);
          Snd.play('thunk');
          if (s.fine) {
            (s.fineTo || []).forEach(function (to) { flyCoins(a, seatPoint(to), 2, 450); });
            addFx('&minus;' + s.fine + ' fine', a.x, a.y - a.r - 8, 'floaty minus', 1600);
          }
          st.tempExpr[s.thief] = { expr: 'angry', until: Date.now() + 1500 };
          st.tempExpr[s.target] = { expr: 'smug', until: Date.now() + 1500 };
        } else {
          flyCoins(b, a, Math.min(6, Math.max(2, Math.round(s.amount / 2))));
          Snd.play('coins');
          addFx('+' + s.amount, a.x, a.y - a.r - 8, 'floaty plus', 1500);
          addFx('&minus;' + s.amount, b.x, b.y - b.r - 8, 'floaty minus', 1500);
          st.tempExpr[s.thief] = { expr: 'smug', until: Date.now() + 1500 };
          st.tempExpr[s.target] = { expr: 'shocked', until: Date.now() + 1500 };
        }
        updateSeats('game');
        await wait(850);
        var mo = momentFor(s, backstab, v);
        if (mo && !token.skipped) await showMoment(mo, token);
      }
      // honor among thieves: mutual protection
      for (var mi = 0; mi < (res.mutual || []).length && !token.skipped; mi++) {
        var mu = res.mutual[mi], pa = seatPoint(mu.a), pb2 = seatPoint(mu.b);
        lineSVG(pa, pb2, '#e0b44a');
        if (mu.bonus) {
          addFx('+' + mu.bonus + ' honor', pa.x, pa.y + pa.r + 14, 'floaty plus', 1800);
          addFx('+' + mu.bonus + ' honor', pb2.x, pb2.y + pb2.r + 14, 'floaty plus', 1800);
        }
        st.tempExpr[mu.a] = { expr: 'happy', until: Date.now() + 1800 };
        st.tempExpr[mu.b] = { expr: 'happy', until: Date.now() + 1800 };
        updateSeats('game');
        Snd.play('flourish');
        await wait(1000);
        if ((mu.a === v.you || mu.b === v.you) && !token.skipped && !st.momentPact) {
          st.momentPact = 1;
          var other = mu.a === v.you ? mu.b : mu.a;
          await showMoment({ kind: 'honor', face: v.seats[other].character, expr: 'smug', me: v.seats[v.you].character, meExpr: 'smug',
            title: 'Honor among thieves', sub: 'You and ' + v.seats[other].name + ' kept your word.', amt: mu.bonus ? '+' + mu.bonus + ' gold each' : '' }, token);
        }
      }
      // help bonuses
      var bonusShown = false;
      res.helps.forEach(function (h) {
        if (h.bonus > 0 && !token.skipped && !(res.mutual || []).some(function (m) { return m.a === h.helper || m.b === h.helper; })) {
          var p = seatPoint(h.helper);
          flyCoins(centerPoint(), p, 2);
          addFx('+' + h.bonus + ' thanks', p.x, p.y - p.r - 8, 'floaty plus', 1500);
          bonusShown = true;
        }
      });
      if (bonusShown) { Snd.play('coin'); await wait(800); }
      // flourish
      if (!token.skipped) {
        particles(heist.flourish);
        var stp = document.getElementById('stamp');
        if (stp) { stp.textContent = heist.stamp; stp.classList.remove('on'); void stp.offsetWidth; stp.classList.add('on'); }
      }
      st.exprs = finalExprs(res);
      st.tempExpr = [null, null, null, null];
      updateSeats('game');
      var anyWin = res.steals.some(function (x) { return x.success; });
      Snd.play(anyWin ? 'flourish' : 'sad');
      var lines = S.roundCommentary(res, { names: names, gameId: v.gameId, prev: v.history.length > 1 ? v.history[v.history.length - 2] : null });
      for (var j = 0; j < Math.min(3, lines.length) && !token.skipped; j++) { caption(lines[j].text); await wait(2100); }
      // A quip from the biggest winner of the round.
      if (!token.skipped) {
        var best = -1, bi = -1;
        for (var q = 0; q < 4; q++) { var dlt = res.banked[q] - res.start[q]; if (dlt > best) { best = dlt; bi = q; } }
        var who = bi >= 0 && best > 0 ? bi : -1;
        if (who >= 0) {
          var ch = charOf(v.seats[who].character), d = res.decisions[who];
          var line = d.action === 'STEAL' ? ch.lines.steal : d.action === 'HELP' ? ch.lines.help : ch.lines.guard;
          bubbleAt(who, esc(line), '', 2400);
          await wait(1600);
        }
      }
    } catch (e) { console.error(e); }
    if (token === st.revealToken) finishReveal(res);
  }
  function finishReveal(res) {
    st.revealing = false;
    Snd.duck(false);
    var fxs = fx(); if (fxs) fxs.classList.add('settled'); var stp = document.getElementById('stamp'); if (stp) setTimeout(function () { stp.classList.add('gone'); }, 1200);
    st.exprs = finalExprs(res);
    st.tempExpr = [null, null, null, null];
    clearCaption();
    st.seatCache = [];
    var sk = document.querySelector('.skip'); if (sk) sk.remove();
    var f = fx();
    if (f) Array.prototype.forEach.call(f.querySelectorAll('.coinfly,.floaty,.shieldpop,.particle,.bubble'), function (n) { n.remove(); });
    if (st.view && st.view.phase === 'COMPLETE') { showFinal(); return; }
    if (st.screen === 'game') { updateSeats('game'); st.panelKey = ''; renderPanel(); }
  }

  /* ---------------- final ---------------- */
  function showFinal() {
    var v = st.view;
    var paper = Paper.build(v);
    st.paper = paper;
    var w = paper.winners;
    var youWon = w.indexOf(v.you) >= 0;
    setScreen('final',
      '<div class="screen final scroll">' +
      '<div class="pagehead"><button class="back" data-a="leave" aria-label="Leave game">&larr;</button><h2 style="font-size:20px">' + (v.practice ? 'Practice complete' : 'The night is over') + '</h2>' + soundBtn() + '</div>' +
      '<div class="fl"><div class="winner"><div class="wpics">' + w.map(function (s) { return A.portrait(v.seats[s].character, 'smug'); }).join('') + '</div>' +
      '<h2>' + (w.length > 1 ? esc(S.listNames(w.map(function (s) { return v.seats[s].name; }))) + ' share the spoils' : esc(v.seats[w[0]].name) + ' wins the night') + '</h2>' +
      '<div style="font-family:var(--hand);font-size:22px">' + (youWon ? 'Your purse is the heaviest. Your friends are the lightest.' : 'Revenge is a dish best served next round.') + '</div></div>' +
      (v.you >= 0 ? nightHTML(v, paper) + bagHTML(v, paper) : '') +
      '</div><div class="fr"><div id="paperwrap">' + Paper.html(v, paper) + '</div></div><div class="fl fl2">' +
      '<div class="row"><button class="btn mid small" data-a="sharepaper">Share the paper</button>' + (v.you >= 0 ? '<button class="btn paper small" data-a="dossier">My Record</button>' : '') + '</div>' +
      (v.you >= 0 && !ON_ITCH && window.bash && (window.bash.profile || window.bash.emoji) ? '<div class="row">' +
        (window.bash.profile ? '<button class="btn paper small" data-a="avatar">' + (youWon ? 'Crowned avatar' : 'Use as avatar') + '</button>' : '') +
        (window.bash.emoji ? '<button class="btn paper small" data-a="emoji">Make an emoji</button>' : '') + '</div>' : '') +
      (v.you < 0 ? playCTA() : '<button class="btn gold" data-a="again">' + (v.practice ? 'Play again' : v.pub ? 'Play again' : 'Play again, same party') + '</button>') +
      '<div id="fb"></div></div>' +
      '</div>');
    Snd.play('paper'); Snd.play('flourish', 400);
    updateFinal();
    if (v.you >= 0) prepareMedia(v.seats[v.you].character, youWon);
  }
  function bagHTML(v, paper) {
    var bag = S.adventurerBag(S.matchStats(v.history), v.you, v.gameId, paper.winners.indexOf(v.you) >= 0);
    st.bag = bag;
    return '<div class="bagwrap"><div class="bagframe"><span class="bagnail" aria-hidden="true"></span><div class="bagplate">' + esc(v.seats[v.you].name) + '\'s pack</div>' +
      '<div class="bag" aria-label="What you carried home"><div class="bagt">Bag #' + bag.number + '</div>' +
      bag.lines.map(function (l) { return '<div>' + esc(l) + '</div>'; }).join('') + '</div></div>' +
      '<div class="bagcap">Everything you carried home, for adventurers.</div></div>';
  }
  function nightHTML(v, paper) {
    var me = v.you, ms = paper.stats[me], bits = [];
    var worst = -1, wa = 0;
    ms.robbedBy.forEach(function (a, i) { if (a > wa) { wa = a; worst = i; } });
    if (worst >= 0) bits.push('<b>' + esc(v.seats[worst].name) + '</b> took <b class="neg">' + wa + ' gold</b> from you. Remember that.');
    var vict = [0, 1, 2, 3].filter(function (i) { return paper.stats[i].robbedBy[me] > 0; });
    if (vict.length) bits.push('You robbed ' + esc(S.listNames(vict.map(function (i) { return v.seats[i].name; }))) + '. They will remember that.');
    if (ms.pactsKept) bits.push('You kept ' + S.numWord(ms.pactsKept) + (ms.pactsKept === 1 ? ' pact' : ' pacts') + '.');
    if (ms.pactsBroken) bits.push('You broke ' + S.numWord(ms.pactsBroken) + (ms.pactsBroken === 1 ? ' pact' : ' pacts') + '.');
    if (ms.helpsTriggered) bits.push('Your protection stopped ' + S.numWord(ms.helpsTriggered) + (ms.helpsTriggered === 1 ? ' robbery' : ' robberies') + '.');
    if (ms.finesPaid) bits.push('You paid ' + ms.finesPaid + ' gold in fines for getting caught.');
    if (!bits.length) bits.push('A quiet night. Suspiciously quiet.');
    var series = v.series && v.series.some(Boolean) && !v.practice ? '<div class="series">' + [0, 1, 2, 3].map(function (s) { return '<span>' + esc(s === me ? 'You' : v.seats[s].name) + ' <b>' + (v.series[s] || 0) + '</b></span>'; }).join('') + '</div>' : '';
    return '<div class="sheet night"><div class="label">Your night, ' + esc(paper.titles[me]) + '</div>' + bits.map(function (b) { return '<div>' + b + '</div>'; }).join('') +
      (series ? '<div class="label" style="margin-top:6px">Nights won by this party</div>' + series : '') + '</div>';
  }
  function charPNG(id, expr, crown, bg) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = c.height = 512;
        var x = c.getContext('2d');
        if (bg) { x.fillStyle = '#e9d9b4'; x.fillRect(0, 0, 512, 512); var gr = x.createRadialGradient(256, 230, 60, 256, 256, 360); gr.addColorStop(0, '#f4e7c8'); gr.addColorStop(1, '#c9a86e'); x.fillStyle = gr; x.fillRect(0, 0, 512, 512); }
        x.save(); x.beginPath(); x.arc(256, 256, 256, 0, Math.PI * 2); if (!bg) x.clip(); x.drawImage(img, 0, 0, 512, 512); x.restore();
        if (crown) {
          x.save(); x.translate(256, 70); x.rotate(-0.12); x.fillStyle = '#e0b44a'; x.strokeStyle = '#2b2420'; x.lineWidth = 9; x.lineJoin = 'round';
          x.beginPath(); x.moveTo(-90, 50); x.lineTo(-100, -30); x.lineTo(-45, 10); x.lineTo(0, -55); x.lineTo(45, 10); x.lineTo(100, -30); x.lineTo(90, 50); x.closePath(); x.fill(); x.stroke(); x.restore();
        }
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('png')); }, 'image/png');
      };
      img.onerror = reject;
      img.src = A.portraitURL(id, expr);
    });
  }
  async function prepareMedia(id, won) {
    st.media = {};
    try {
      st.media.avatar = new File([await charPNG(id, won ? 'happy' : 'smug', won, true)], id + '-avatar.png', { type: 'image/png' });
      st.media.emoji = new File([await charPNG(id, won ? 'happy' : 'smug', won, false)], id + '.png', { type: 'image/png' });
    } catch (e) {}
  }
  function updateFinal() {
    var v = st.view, fb = document.getElementById('fb');
    if (!fb || v.you < 0) return;
    var done = v.feedbackGiven || st.feedbackDone[v.gameId];
    var h = done ? '<div class="sheet feedback"><span class="hand" style="font-size:22px">Noted. The party will hear of this.</span></div>'
      : '<div class="sheet feedback"><div style="font-family:var(--display);font-size:20px">Would you split loot with this party again?</div><div class="row"><button class="btn green small" data-a="fb" data-v="yes">Yes</button><button class="btn paper small" data-a="fb" data-v="maybe">Maybe</button><button class="btn small" data-a="fb" data-v="no">No</button></div></div>';
    if (fb.getAttribute('data-h') !== h) { fb.innerHTML = h; fb.setAttribute('data-h', h); }
  }

  /* ---------------- dossier ---------------- */
  async function showDossier() {
    var back = st.session && st.view ? 'backroom' : 'home';
    setScreen('dossier',
      '<div class="screen page scroll">' +
      '<div class="pagehead"><button class="back" data-a="' + back + '" aria-label="Back">&larr;</button><h2>Criminal Record</h2>' + soundBtn() + '</div>' +
      '<div class="sheet dossier" id="dos" style="margin-top:22px"><span class="tab">CONFIDENTIAL</span><div class="hand" style="font-size:22px">Fetching your file&hellip;</div></div></div>');
    var tok = ON_ITCH ? null : await bashToken();
    var el = document.getElementById('dos');
    if (!el) return;
    if (!tok && !LS.get('hat:guest', null)) {
      el.innerHTML = '<span class="tab">CONFIDENTIAL</span><div class="head"><div class="mug">' + A.portrait(st.identity.character, 'shocked') + '</div><div><h3>No file found</h3><div class="sub">' + (ON_ITCH ? 'Finish a night at the tavern and it goes on your record, kept on this device.</div></div></div>' : 'Sign in on Bash and every split you finish goes on your permanent record.</div></div></div>' +
        '<div style="margin-top:12px"><button class="btn green small" data-a="signin">Sign in</button></div>');
      return;
    }
    try {
      var r = await api('POST', '/api/profile', { bashToken: tok });
      var p = r.profile;
      if (!p) {
        el.innerHTML = '<span class="tab">CONFIDENTIAL</span><div class="head"><div class="mug">' + A.portrait(st.identity.character, 'smug') + '</div><div><h3>A clean record</h3><div>' + r.titles.map(function (t) { return '<span class="stamp2">' + esc(t) + '</span>'; }).join('') + '</div><div class="sub">Suspicious. Finish a split to open your file.</div></div></div>';
        return;
      }
      var rows = [['Nights at the tavern', p.matches], ['Nights won', p.wins], ['Treasures split', p.rounds], ['Successful thefts', p.successfulThefts], ['Failed thefts', p.failedThefts],
        ['Times robbed', p.betrayed], ['Friends protected', p.friendsProtected], ['Gold banked, lifetime', p.gold], ['Envelopes never opened', p.forfeits]];
      el.innerHTML = '<span class="tab">CONFIDENTIAL</span><div class="head"><div class="mug">' + A.portrait(p.character || st.identity.character, 'smug') + '</div><div><div class="label">Known as</div><h3 style="font-size:26px">' + esc(p.name || p.username) + '</h3>' +
        '<div>' + r.titles.map(function (t) { return '<span class="stamp2">' + esc(t) + '</span>'; }).join('') + '</div></div></div>' +
        '<dl>' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + (x[1] || 0) + '</dd>'; }).join('') + '</dl>' +
        (p.associates && p.associates.length ? '<div class="label" style="margin-top:12px">Known associates</div>' + p.associates.map(function (a) { return '<div class="rrow" style="grid-template-columns:40px 1fr auto">' + mini(a.character) + '<div class="who">' + esc(a.name) + '</div><div class="num">' + a.count + '<small>nights</small></div></div>'; }).join('') : '') +
        (p.recent && p.recent.length ? '<div class="label" style="margin-top:12px">Recent headlines</div>' + p.recent.map(function (x) { return '<div class="comment" style="font-size:14px">' + esc(x.headline) + ' <i class="muted">(' + (x.won ? 'won, ' : '') + x.gold + 'g' + (x.practice ? ', practice' : '') + ')</i></div>'; }).join('') : '');
    } catch (e) {
      el.innerHTML = '<span class="tab">CONFIDENTIAL</span><div class="hand" style="font-size:22px">The file clerk is out. Try again later.</div>';
    }
  }

  /* ---------------- handlers ---------------- */
  var handlers = {
    mute: function (b) { openSound(b); },
    home: function () { showLanding(); },
    backroom: function () { st.screen = null; st.seatCache = []; onView(st.view); },
    host: function () { firstAction(); showPick('host'); },
    poke: function (b) {
      var c = b.getAttribute('data-c'), lines = POKES[c] || [charOf(c).quote];
      st.pokeN = (st.pokeN || 0) + 1;
      sayOnScene(b, lines[st.pokeN % lines.length], c, ['smug', 'shocked', 'angry', 'neutral'][st.pokeN % 4]);
      b.classList.remove('ping'); void b.offsetWidth; b.classList.add('ping');
      Snd.play('pop');
    },
    lootpoke: function (b) { st.lootN = (st.lootN || 0) + 1; sayOnScene(b, LOOTPOKES[st.lootN % LOOTPOKES.length]); Snd.play('coins'); },
    meet: function (b) {
      var c = charOf(b.getAttribute('data-c')), m = document.getElementById('meetcard');
      Array.prototype.forEach.call(document.querySelectorAll('.pcard'), function (x) { x.setAttribute('aria-pressed', x === b); });
      m.hidden = false;
      m.innerHTML = '<div class="big">' + A.portrait(c.id, 'smug') + '</div><div><h3>' + esc(c.name) + ' the ' + esc(c.species) + '</h3><div class="role">' + esc(c.role) + '</div>' +
        '<div class="quote">&ldquo;' + esc(c.quote) + '&rdquo;</div><div class="blurb">' + esc(c.blurb) + '</div></div>';
      Snd.play('slide');
    },
    rose: function (b) {
      if (matchMedia('(hover: none)').matches && !b.classList.contains('armed')) { b.classList.add('armed'); setTimeout(function () { b.classList.remove('armed'); }, 4000); return; }
      b.classList.remove('armed'); openLetter();
    },
    closeletter: function () { var d = document.getElementById('letter'); if (d) { d.classList.add('closing'); setTimeout(function () { d.remove(); }, 260); } },
    credits: function () { showCredits(); },
    msheet: function (b) { openSheet(b.getAttribute('data-k')); },
    closesheet: function () { closeSheet(); },
    closecredits: function () { var d = document.getElementById('credits'); if (d) d.remove(); },
    quick: async function (b) {
      firstAction();
      if (st.watch) stopWatch();
      if (st.session && st.view && st.view.phase === 'COMPLETE') { await act('leave'); setSession(null); st.view = null; st.version = 0; }
      if (!st.identity.name) { showPick('quick'); return; }
      st.flow = 'quick';
      if (b) b.disabled = true;
      try {
        var r = await api('POST', '/api/quickplay', { name: st.identity.name, character: st.identity.character, bashToken: await bashToken() });
        setSession({ code: r.code, token: r.token });
        st.version = 0; st.view = null; Snd.play('coin'); poll();
      } catch (e) { if (b) b.disabled = false; toast('Could not reach the tavern. Try again.'); }
    },
    watch: function (b) { firstAction(); startWatch(b.getAttribute('data-c')); },
    sitdown: async function (b) {
      firstAction();
      var code = b.getAttribute('data-c');
      var p = await peekRoom(code);
      if (!p) return;
      if (st.watch) stopWatch();
      st.joinCode = code; st.taken = p.taken;
      if (!st.identity.name || p.taken.indexOf(st.identity.character) >= 0) { showPick('join'); return; }
      b.disabled = true;
      try {
        var r = await api('POST', '/api/rooms/' + code + '/join', { name: st.identity.name, character: st.identity.character, bashToken: await bashToken() });
        setSession({ code: code, token: r.token });
        st.version = 0; st.view = null; Snd.play('coin'); poll();
      } catch (e) { b.disabled = false; toast(ERRORS[e.code] || 'That seat was just taken.'); }
    },
    avatar: async function () {
      if (!st.media || !st.media.avatar) { toast('Still painting your portrait. Try again in a second.'); return; }
      try { var r = await window.bash.profile.update({ profilePicture: st.media.avatar }); if (r && r.approved !== false) toast('Looking dangerous.'); } catch (e) { toast('Bash could not open that right now.'); }
    },
    emoji: async function () {
      if (!st.media || !st.media.emoji) { toast('Still painting. Try again in a second.'); return; }
      var c = charOf(st.view.seats[st.view.you].character);
      try { await window.bash.emoji.create({ image: st.media.emoji, shortname: 'hat-' + c.id }); } catch (e) { toast('Bash could not open that right now.'); }
    },
    practice: function () { firstAction(); showPick('practice'); },
    join: function () { firstAction(); if (st.screen === 'landing') st.peek = null; showJoinCode(); },
    dossier: function () { showDossier(); },
    signin: async function () {
      if (!window.bash || !window.bash.signIn) { toast('Open this game on Bash to sign in.'); return; }
      var r = await window.bash.signIn();
      if (r && r.status === 'signed-in') showDossier();
      else if (r && r.status === 'unavailable') toast('Sign-in is not available here.');
    },
    joincode: async function () {
      var i = document.getElementById('code'), btn = document.getElementById('joinbtn');
      var code = (i.value || '').toUpperCase().replace(/[^A-Z]/g, '');
      if (code.length !== 4) return;
      if (st.peek && st.peek.code === code) { st.joinCode = code; st.taken = st.peek.taken; showPick('join'); return; }
      if (st.looking === code) return;
      st.looking = code;
      var done = busy(btn, 'Looking for the table&hellip;');
      var r = await lookupRoom(code);
      st.looking = null;
      if (!document.getElementById('code') || i.value !== code) return;
      done();
      var msg = document.getElementById('joinmsg'), found = document.getElementById('joinfound');
      if (r.err) { msg.textContent = r.err; var o = document.getElementById('otp'); o.classList.remove('bad'); void o.offsetWidth; o.classList.add('bad'); Snd.play('thunk'); return; }
      st.peek = r.p;
      found.innerHTML = joinSummary(r.p);
      btn.textContent = 'Choose your adventurer';
      i.blur();
      Snd.play('coin');
    },
    reroll: function () {
      var nm = document.getElementById('nm'); nm.value = randomAlias(nm.value);
      nm.dispatchEvent(new Event('input'));
      var d = document.querySelector('.dice'); d.classList.remove('roll'); void d.offsetWidth; d.classList.add('roll');
    },
    pickchar: function (b) {
      st.identity.character = b.getAttribute('data-c');
      Array.prototype.forEach.call(document.querySelectorAll('.charbtn'), function (x) { x.setAttribute('aria-pressed', x === b); x.setAttribute('aria-checked', x === b); });
      Snd.play('slide');
      renderFeature();
    },
    go: async function (b) {
      var name = (document.getElementById('nm').value || '').trim().slice(0, 16);
      if (!name) {
        var f = document.querySelector('.nmrow'); f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad');
        document.getElementById('nmerr').textContent = 'Every adventurer needs a name. Even a fake one.';
        document.getElementById('nm').focus(); return;
      }
      st.identity.name = name;
      LS.set('hat:id', st.identity);
      var undo = busy(b, { join: 'Pulling up a chair&hellip;', quick: 'Finding a table&hellip;', practice: 'Waking the bots&hellip;' }[st.flow] || 'Opening the tavern&hellip;');
      var tok = await bashToken();
      try {
        var r;
        if (st.flow === 'quick') {
          r = await api('POST', '/api/quickplay', { name: name, character: st.identity.character, bashToken: tok });
          setSession({ code: r.code, token: r.token });
        } else if (st.flow === 'join') {
          r = await api('POST', '/api/rooms/' + st.joinCode + '/join', { name: name, character: st.identity.character, bashToken: tok, viaLink: !!st.viaLink });
          setSession({ code: st.joinCode, token: r.token });
        } else {
          r = await api('POST', '/api/rooms', { name: name, character: st.identity.character, bashToken: tok, practice: st.flow === 'practice' });
          setSession({ code: r.code, token: r.token, practice: st.flow === 'practice' });
        }
        st.version = 0; st.view = null;
        Snd.play('coin');
        poll();
      } catch (e) {
        undo();
        toast(ERRORS[e.code] || 'Could not reach the tavern. Try again.');
      }
    },
    leave: async function () {
      if (st.watch) { stopWatch(); showLanding(); return; }
      if (st.view && !['LOBBY', 'COMPLETE'].includes(st.view.phase) && !st.view.practice && !(st.leaveArmed && Date.now() - st.leaveArmed < 3000)) {
        st.leaveArmed = Date.now(); toast('Leaving forfeits your gold. Tap back again to leave anyway.'); return;
      }
      await act('leave');
      setSession(null); st.view = null; st.version = 0;
      showLanding();
    },
    copyinvite: async function () {
      var url = inviteUrl();
      try {
        if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Honor Among Thieves', text: 'Join my party (code ' + st.session.code + '). The dungeon was the easy part. Now we split the loot.', url: url }); return; }
      } catch (e) { if (e && e.name === 'AbortError') return; }
      var msg = ON_ITCH ? 'Join my party in Honor Among Thieves! Party code ' + st.session.code + '. Tap Join a Game and enter it, or open this link: ' + url : url;
      try { await navigator.clipboard.writeText(msg); toast(ON_ITCH ? 'Invite copied, with the party code.' : 'Invite link copied.'); }
      catch (e) { toast('Code: ' + st.session.code); }
    },
    chatinvite: async function () {
      var r = await window.bash.share({ text: 'We made it out of the dungeon. Come split the loot in Honor Among Thieves! Code ' + st.session.code + ': ' + inviteUrl() });
      if (!r || !r.shared) toast('Code: ' + st.session.code);
    },
    bots: function (b) { busy(b, 'Waking the bots&hellip;'); act('fill_bots'); },
    copycode: async function (b) {
      try { await navigator.clipboard.writeText(st.session.code); b.classList.add('copied'); b.querySelector('small').textContent = 'Copied'; setTimeout(function () { if (b.isConnected) { b.classList.remove('copied'); b.querySelector('small').textContent = 'Tap to copy'; } }, 1800); }
      catch (e) { toast('Code: ' + st.session.code); }
    },
    start: function (b) { Snd.play('sting'); busy(b, 'Dealing the loot&hellip;'); act('start'); },
    closeintro: function () { closeIntro(); },
    rules: function () { showRules(); },
    closerules: function () { var d = document.getElementById('rules'); if (d) d.remove(); },
    kickbot: function (b) { act('kick_bot', { seat: Number(b.getAttribute('data-s')) }); },
    seat: function (b) {
      var v = st.view, s = Number(b.getAttribute('data-s'));
      if (v && v.phase === 'LOBBY' && !v.seats[s]) {
        if (v.you < 0) { b.setAttribute('data-c', v.code); handlers.sitdown(b); }
        else if (!v.pub) handlers.copyinvite();
        return;
      }
      if (!v || v.you < 0 || s === v.you || !v.seats[s]) return;
      if (v.phase === 'NEGOTIATION' || (v.phase === 'COMMIT' && st.local.talkOpen)) { st.local.talkTo = s; renderPanel(); }
      else if (v.phase === 'COMMIT' && !v.committed[v.you]) {
        if (st.local.action !== 'HELP' && st.local.action !== 'STEAL') { toast('Pick Help or Steal first.'); return; }
        st.local.target = s; renderPanel();
      }
    },
    pact: function () { if (st.local.talkTo >= 0) act('say', { msg: S.PACT_OFFER, to: st.local.talkTo }); },
    acceptpact: function (b) { Snd.play('coin'); act('say', { msg: S.PACT_ACCEPT, to: Number(b.getAttribute('data-s')) }); },
    declinepact: function (b) { act('say', { msg: S.PACT_DECLINE, to: Number(b.getAttribute('data-s')) }); },
    talkto: function (b) { st.local.talkTo = Number(b.getAttribute('data-s')); renderPanel(); },
    talkopen: function () { st.local.talkOpen = true; renderPanel(); },
    nocoach: function () { LS.set('hat:coached', true); st.panelKey = ''; renderPanel(); },
    move: function (b) {
      var k = b.getAttribute('data-k'), to = st.local.talkTo;
      if (to < 0) return;
      var pool = k === 'sweet' ? SWEET : k === 'threat' ? THREAT : [7];
      var said = (st.view.messages || []).filter(function (m) { return m.seat === st.view.you && m.to === to; }).map(function (m) { return m.msg; });
      var fresh = pool.filter(function (i) { return said.indexOf(i) < 0; });
      var pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
      act('say', { msg: pick, to: to });
    },
    say: function (b) { act('say', { msg: Number(b.getAttribute('data-m')), to: st.local.talkTo }); },
    react: function (b) {
      if (st.watch) { fetch(API + '/api/rooms/' + st.watch + '/cheer?w=' + watcherId, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: b.getAttribute('data-k') }) }).catch(function () {}); return; }
      act('react', { kind: b.getAttribute('data-k') });
    },
    ready: function () { act('ready'); },
    pickact: function (b) {
      var x = b.getAttribute('data-x');
      st.local.action = x;
      if (x === 'GUARD') st.local.target = null;
      Snd.play('slide'); renderPanel();
    },
    picktgt: function (b) { st.local.target = Number(b.getAttribute('data-s')); renderPanel(); },
    lock: async function (b) {
      var v = st.view, a = st.local.action, t = a === 'GUARD' ? -1 : st.local.target;
      if (E.validateDecision(v.you, a, t)) return;
      b.disabled = true;
      var salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      var hash = window.sha256(E.commitmentPreimage(v.gameId, v.round, v.you, a, t, salt));
      LS.set(decisionKey(v), { action: a, target: t, salt: salt, hash: hash });
      Snd.play('lock');
      var ok = await act('commit', { commitment: hash });
      if (!ok) b.disabled = false;
    },
    skip: function () { if (st.revealToken) st.revealToken.skipped = true; },
    next: function () { act('next'); },
    again: function () { act('play_again'); },
    fb: function (b) { st.feedbackDone[st.view.gameId] = 1; act('feedback', { answer: b.getAttribute('data-v') }); updateFinal(); },
    sharepaper: async function (b) {
      b.disabled = true;
      try {
        var blob = await Paper.image(st.view, st.paper);
        var file = new File([blob], 'the-daily-crook.png', { type: 'image/png' });
        telemetry('share');
        var text = st.paper.lead.headline + ' — The Daily Vine';
        if (!ON_ITCH && window.bash && window.bash.share) {
          var r = await window.bash.share({ text: text, files: [file] });
          if (r && r.shared) { b.disabled = false; return; }
        }
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text: text }); b.disabled = false; return; } catch (e) { if (e.name === 'AbortError') { b.disabled = false; return; } } }
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'the-daily-crook.png';
        document.body.appendChild(a); a.click(); a.remove();
        toast('Saved the paper.');
      } catch (e) { toast('The printing press jammed.'); }
      b.disabled = false;
    }
  };

  /* ---------------- boot ---------------- */
  async function boot() {
    var params = new URLSearchParams(location.search);
    var roomParam = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (st.session && (!roomParam || roomParam === st.session.code)) {
      showLanding();
      poll();
      return;
    }
    var watchParam = (params.get('watch') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (watchParam.length === 4 && !st.session) { showLanding(); startWatch(watchParam); return; }
    if (params.get('play') === '1' && !st.session) { showLanding(); handlers.quick(); return; }
    if (roomParam.length === 4) {
      showLanding();
      var p = await peekRoom(roomParam);
      if (p) { st.joinCode = roomParam; st.taken = p.taken; st.flow = 'join'; st.viaLink = true; firstAction(); showPick('join'); }
      return;
    }
    showLanding();
  }
  /* ---------------- title screen ---------------- */
  var TIPS = ['Counting the coins. Recounting the coins.', 'Hiding the good dagger.', 'Polishing the Crown of the Unqualified King.', 'Teaching Pip which end of the wand is which.',
    'Convincing Brick the chest is not a chair.', 'Mags is writing a song about this. Nobody asked.', 'Reading the party contract. Nobody else did.', 'Checking everyone&rsquo;s pockets. Twice.', 'Lighting the candles. Hiding the matches.'];
  function titleScreen() {
    return new Promise(function (resolve) {
      var el = document.getElementById('boot');
      if (!el) return resolve();
      var fill = document.getElementById('bfill'), tip = document.getElementById('btip'), bar = el.querySelector('.bload'), start = document.getElementById('bstart');
      var params = new URLSearchParams(location.search);
      var coarse = matchMedia('(pointer: coarse)').matches;
      var room = params.get('room'), cta = room ? 'Tap to join the party' : st.session ? 'Tap to rejoin your table' : coarse ? 'Tap to begin' : 'Click or press any key';
      if (!coarse && room) cta = 'Click to join the party';
      document.getElementById('bcta').textContent = cta;
      var seen = false; try { seen = sessionStorage.getItem('hat:title') === '1'; } catch (e) {}
      var t0 = performance.now(), ti = Math.floor(Math.random() * TIPS.length);
      tip.innerHTML = TIPS[ti];
      var tipT = setInterval(function () { ti = (ti + 1) % TIPS.length; tip.classList.add('out'); setTimeout(function () { tip.innerHTML = TIPS[ti]; tip.classList.remove('out'); }, 220); }, 1700);
      function img(src) { return new Promise(function (r) { var i = new Image(); i.onload = i.onerror = function () { r(); }; i.src = src; }); }
      var tasks = [
        new Promise(function (r) { var i = document.getElementById('bootimg'); if (i.complete) r(); else { i.onload = i.onerror = function () { r(); }; } }).then(function () { el.classList.add('imgok'); }),
        (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, sleep(4000)]) : Promise.resolve()).then(function () { el.classList.add('fontok'); }),
        img('art/tavern-1.webp'), img('blitmap/rose-1.svg'), img('emblems/help.webp'), img('emblems/steal.webp'), img('emblems/guard.webp')].concat(A.allPortraits().map(img))
      .concat(Object.keys(A.LOOT).map(function (k) { return img(A.LOOT[k]); }));
      var done = 0, shown = 0;
      tasks.forEach(function (t) { t.then(function () { done++; }); });
      var minMs = seen ? 500 : 2200;
      (function frame() {
        var target = Math.min(done / tasks.length, (performance.now() - t0) / minMs);
        shown += (target - shown) * 0.12;
        if (target >= 1 && shown > 0.985) shown = 1;
        fill.style.width = (shown * 100).toFixed(1) + '%';
        bar.setAttribute('aria-valuenow', Math.round(shown * 100));
        if (shown < 1) requestAnimationFrame(frame); else ready();
      })();
      setTimeout(function () { done = tasks.length; }, 9000);
      var gone = false;
      function ready() {
        clearInterval(tipT);
        el.setAttribute('data-state', 'ready');
        el.classList.add('imgok', 'fontok');
        try { sessionStorage.setItem('hat:title', '1'); } catch (e) {}
        if (!coarse) start.focus({ preventScroll: true });
        if (seen) setTimeout(go, 350);
      }
      function go(ev) {
        if (gone || el.getAttribute('data-state') !== 'ready') return;
        if (ev && ev.type === 'keydown' && (ev.metaKey || ev.ctrlKey || ev.altKey || ev.key === 'Tab')) return;
        gone = true;
        document.removeEventListener('keydown', go);
        if (ev) { firstAction(); Snd.play('chest'); }
        el.setAttribute('data-state', 'leaving');
        resolve();
        setTimeout(function () { el.remove(); }, 900);
      }
      start.addEventListener('click', go);
      el.addEventListener('click', go);
      document.addEventListener('keydown', go);
    });
  }
  titleScreen().then(boot);

  window.__hat = st; // debugging aid for playtests
})();
