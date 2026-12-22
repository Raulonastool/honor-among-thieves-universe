/*
 * Honor Among Thieves — room coordinator.
 *
 * This server is a *trusted coordinator*, not a referee: it relays seats, chat and
 * commitment hashes, enforces deadlines and calls the pure engine. It never sees a
 * human's decision before the reveal phase (clients send only a salted hash first),
 * and it makes no discretionary gameplay choices. Bots are deterministic policies
 * that read only public history.
 */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Engine = require('./shared/engine.js');
const Story = require('./shared/story.js');
const Bots = require('./shared/bots.js');

const PORT = Number(process.env.PORT || 3000);
const DATA = path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const BASH_VERIFY = 'https://bash.tv/bash/auth/verify';

/* ---------------- persistence helpers ---------------- */
function loadJSON(name, dflt) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')); } catch { return dflt; }
}
const saveTimers = {};
function saveJSON(name, obj) {
  clearTimeout(saveTimers[name]);
  saveTimers[name] = setTimeout(() => {
    const tmp = path.join(DATA, name + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(obj));
    fs.renameSync(tmp, path.join(DATA, name));
  }, 400);
}

let configOverrides = loadJSON('config.json', {});
function currentConfig() { return Engine.normalizeConfig(Object.assign({}, Engine.DEFAULT_CONFIG, configOverrides)); }
let devKey;
try { devKey = fs.readFileSync(path.join(DATA, 'dev-key.txt'), 'utf8').trim(); } catch {
  devKey = crypto.randomBytes(12).toString('hex');
  fs.writeFileSync(path.join(DATA, 'dev-key.txt'), devKey);
}

const rooms = new Map(Object.entries(loadJSON('rooms.json', {})));
for (const r of rooms.values()) r.game.config = Engine.normalizeConfig(r.game.config);
const profiles = loadJSON('profiles.json', {});
const analytics = Object.assign({
  roomsCreated: 0, practiceStarted: 0, multiplayerStarted: 0, completed: { practice: 0, multi: 0 },
  rematches: { practice: 0, multi: 0 }, joins: 0, joinsViaLink: 0, abandoned: 0,
  actions: { human: { HELP: 0, STEAL: 0, GUARD: 0 }, bot: { HELP: 0, STEAL: 0, GUARD: 0 } },
  payoff: { HELP: { n: 0, sum: 0 }, STEAL: { n: 0, sum: 0 }, GUARD: { n: 0, sum: 0 } },
  forfeits: 0, absents: 0, feedback: { yes: 0, maybe: 0, no: 0 }, firstActionMs: [], shares: 0, visits: 0
}, loadJSON('analytics.json', {}));
const saveRooms = () => saveJSON('rooms.json', Object.fromEntries(rooms));
const saveProfiles = () => saveJSON('profiles.json', profiles);
const saveAnalytics = () => saveJSON('analytics.json', analytics);

/* ---------------- helpers ---------------- */
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const newToken = () => crypto.randomBytes(18).toString('hex');
const CODE_ALPHA = 'BCDFGHJKLMNPQRSTVWXZ';
function newCode() {
  for (;;) {
    let c = '';
    const b = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) c += CODE_ALPHA[b[i] % CODE_ALPHA.length];
    if (!rooms.has(c)) return c;
  }
}
function cleanName(n) {
  n = String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);
  return n || 'Anonymous';
}
const CHAR_IDS = Story.CHARACTERS.map((c) => c.id);

let previewOrigin = null;
function audience() {
  if (previewOrigin) return previewOrigin;
  try {
    const env = fs.readFileSync('/etc/bashtv/agent.env', 'utf8');
    const m = env.match(/BASHTV_PREVIEW_ORIGIN_TEMPLATE="?([^"\n]+)"?/);
    if (m) previewOrigin = m[1].replace('{port}', String(PORT));
  } catch {}
  return previewOrigin;
}
async function verifyBash(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const r = await fetch(BASH_VERIFY, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, audience: audience() }) });
    const j = await r.json();
    if (!j || !j.valid) return null;
    const u = j.user || j;
    if (!verifyBash.logged) { verifyBash.logged = true; console.log('verify response keys', Object.keys(j), j.space ? Object.keys(j.space) : null); }
    const sp = (j.space && j.space.id) || j.spaceId || (u.space && u.space.id) || null;
    return u && u.id ? { id: String(u.id), username: u.username || null, spaceId: sp ? String(sp) : null } : null;
  } catch { return null; }
}

/* Bash sign-in when available; otherwise a secret per-device guest key (itch.io build). Guest ids never collide with Bash ids. */
async function playerIdentity(body) {
  const v = await verifyBash(body.bashToken);
  if (v) return v;
  if (typeof body.guestKey === 'string' && /^[0-9a-f]{32}$/.test(body.guestKey))
    return { id: 'g:' + crypto.createHash('sha256').update('hat-guest:' + body.guestKey).digest('hex').slice(0, 24), username: null, guest: true };
  return null;
}

/* ---------------- creator-only itch.io download ---------------- */
// Owner and space come from private per-space config outside the project. Missing config fails closed.
const PRIV = path.join(process.env.HOME || '/home/bashtv', '.aero-engine-private');
function deliveryConfig() {
  try {
    const dir = path.join(PRIV, 'owners');
    const f = fs.readdirSync(dir).find((n) => n.endsWith('.json'));
    const c = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    return c.ownerId && c.spaceId ? c : null;
  } catch { return null; }
}
function itchZip() {
  try {
    const dir = path.join(PRIV, 'itch');
    const f = fs.readdirSync(dir).filter((n) => /^honor-among-thieves-itch_\d+x\d+\.zip$/.test(n))
      .map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs })).sort((a, b) => b.t - a.t)[0];
    return f ? { name: f.n, file: path.join(dir, f.n) } : null;
  } catch { return null; }
}
async function isCreator(token) {
  const c = deliveryConfig();
  if (!c) return false;
  const u = await verifyBash(token);
  return !!(u && u.id === c.ownerId && u.spaceId === c.spaceId);
}

/* ---------------- rooms ---------------- */
function bump(room) {
  room.version = (room.version || 0) + 1;
  room.lastActive = Date.now();
  const ws = waiters.get(room.code);
  if (ws) { waiters.delete(room.code); ws.forEach((w) => w()); }
  saveRooms();
}

const QUICK_WAIT = 20000;
let frontpage = loadJSON('frontpage.json', []);
function createRoom(practice, pub) {
  const code = newCode();
  const room = {
    code, practice: !!practice, pub: !!pub && !practice, autoStartAt: pub ? Date.now() + QUICK_WAIT : 0, watchers: {}, createdAt: Date.now(), lastActive: Date.now(), version: 1, matchNo: 1,
    hostSeat: 0, players: [null, null, null, null], reactions: [], feedback: {},
    botPrivate: {}, botChat: [], recordedGame: null, phaseKey: ''
  };
  room.game = Engine.createGame(code + '-' + room.matchNo + '-' + crypto.randomBytes(3).toString('hex'), currentConfig());
  rooms.set(code, room);
  analytics.roomsCreated++; saveAnalytics();
  return room;
}

function seatPlayer(room, seat, p) {
  const prev = room.players[seat];
  if (!prev || !p || prev.token !== p.token || prev.isBot !== p.isBot) {
    room.series = room.series || [0, 0, 0, 0];
    room.series[seat] = 0;
    if (room.champions) room.champions = room.champions.filter((c) => c !== seat);
  }
  room.players[seat] = p;
  Engine.setSeat(room.game, seat, p ? { isBot: p.isBot } : null);
}

function fillBots(room) {
  const taken = room.players.filter(Boolean).map((p) => p.character);
  // A different mix of personalities each night, so practice tables don't feel the same.
  const free = CHAR_IDS.filter((c) => !taken.includes(c));
  for (let i = free.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [free[i], free[j]] = [free[j], free[i]]; }
  for (let s = 0; s < 4; s++) {
    if (room.players[s]) continue;
    const ch = free.shift();
    const c = Story.CHAR_BY_ID[ch];
    seatPlayer(room, s, { token: null, name: c.name, character: ch, isBot: true, lastSeen: 0 });
  }
}

function findSeat(room, token) {
  if (!token) return -1;
  return room.players.findIndex((p) => p && p.token === token);
}

function isConnected(room, s) {
  const p = room.players[s];
  if (!p) return false;
  if (p.isBot) return true;
  return Date.now() - (p.lastSeen || 0) < 25000;
}

/* Bot driver + deadline enforcement. Deterministic engine; only bot inputs here. */
function drive(room, now) {
  const g = room.game;
  let changed = false;
  for (let i = 0; i < 10; i++) {
    Engine.tick(g, now);
    const key = g.gameId + ':' + g.phase + ':' + g.round;
    if (key === room.phaseKey) break;
    room.phaseKey = key; changed = true;
    onEnterPhase(room, now);
  }
  // Bots answer pact offers made to them (after a short, suspicious pause).
  if (g.phase === 'NEGOTIATION' && g.current) {
    const msgs = g.current.messages;
    for (let i = room.botSeenMsg || 0; i < msgs.length; i++) {
      const m = msgs[i], bot = room.players[m.to];
      if (m.msg === Story.PACT_OFFER && bot && bot.isBot) {
        const ok = Bots.acceptsOffer({ seat: m.to, character: bot.character, gameId: g.gameId, round: g.round, history: g.history }, m.seat);
        room.botChat.push({ at: now + 1400 + (i % 3) * 600, seat: m.to, msg: ok ? Story.PACT_ACCEPT : Story.PACT_DECLINE, to: m.seat, round: g.round });
        room.botChat.sort((a, b) => a.at - b.at);
      }
    }
    room.botSeenMsg = msgs.length;
  }
  // Scheduled bot chat.
  if (g.phase === 'NEGOTIATION' || g.phase === 'COMMIT') {
    while (room.botChat.length && room.botChat[0].at <= now) {
      const m = room.botChat.shift();
      if (m.round !== g.round) continue;
      if (m.msg === Story.PACT_ACCEPT && !Story.pendingOffers(g.current.messages, m.seat).includes(m.to)) continue;
      if (m.msg === Story.PACT_OFFER && Story.pactsFromMessages(g.current.messages).some((p) => (p.a === m.seat && p.b === m.to) || (p.b === m.seat && p.a === m.to))) continue;
      if (Engine.addMessage(g, m.seat, m.msg, m.to, now).ok) changed = true;
    }
  }
  return changed;
}

function onEnterPhase(room, now) {
  const g = room.game;
  const bots = room.players.map((p, s) => (p && p.isBot ? s : -1)).filter((s) => s >= 0);
  if (g.phase === 'NEGOTIATION') {
    room.botChat = [];
    room.botSeenMsg = 0;
    bots.forEach((s) => Bots.chatPlan({ seat: s, character: room.players[s].character, gameId: g.gameId, round: g.round, history: g.history }).forEach((m) => {
      room.botChat.push({ at: now + 4500 + m.delayMs, seat: s, msg: m.msg, to: m.to, round: g.round });
    }));
    room.botChat.sort((a, b) => a.at - b.at);
  }
  if (g.phase === 'COMMIT') {
    room.botPrivate = {};
    room.autopilot = [false, false, false, false];
    if (room.pub) room.players.forEach((p, s) => {
      // A stranger who wandered off gets a bot stand-in so the table keeps its fun. Only in public rooms.
      if (p && !p.isBot && !isConnected(room, s)) { room.autopilot[s] = true; bots.push(s); }
    });
    bots.forEach((s) => {
      const d = Bots.decide({ seat: s, character: room.players[s].character, gameId: g.gameId, round: g.round, rounds: g.config.rounds, history: g.history, scores: g.scores, messages: g.current.messages });
      const salt = crypto.randomBytes(16).toString('hex');
      room.botPrivate[s] = { action: d.action, target: d.target, salt };
      Engine.commit(g, s, sha256(Engine.commitmentPreimage(g.gameId, g.round, s, d.action, d.target, salt)), now);
    });
  }
  if (g.phase === 'REVEAL') {
    Object.keys(room.botPrivate || {}).map(Number).forEach((s) => {
      const b = room.botPrivate[s];
      if (b) Engine.reveal(g, s, b.action, b.target, b.salt, sha256, now);
    });
  }
  if (g.phase === 'RESULTS') {
    room.botPrivate = {};
    const res = g.history[g.history.length - 1];
    res.decisions.forEach((d, s) => {
      const kind = room.players[s].isBot ? 'bot' : 'human';
      if (d.status === 'REVEALED') {
        analytics.actions[kind][d.action]++;
        analytics.payoff[d.action].n++;
        analytics.payoff[d.action].sum += res.banked[s];
      } else if (d.status === 'FORFEIT') analytics.forfeits++;
      else analytics.absents++;
    });
    saveAnalytics();
  }
  if (g.phase === 'COMPLETE') recordMatch(room);
}

function recordMatch(room) {
  const g = room.game;
  if (room.recordedGame === g.gameId) return;
  room.recordedGame = g.gameId;
  analytics.completed[room.practice ? 'practice' : 'multi']++;
  saveAnalytics();
  const stats = Story.matchStats(g.history).seats;
  const winners = Engine.winners(g);
  room.series = room.series || [0, 0, 0, 0];
  winners.forEach((w) => { room.series[w]++; });
  room.champions = winners.slice();
  const titles = Story.matchTitles({ seats: stats }, g.scores);
  const paper = Story.newspaper({ history: g.history, scores: g.scores, names: room.players.map((p) => p.name),
    chars: room.players.map((p) => p.character), gameId: g.gameId });
  if (room.pub || room.practice) {
    // Friends' private rooms never reach the public front page.
    frontpage.unshift({ at: Date.now(), headline: paper.lead.headline, sub: paper.lead.deck || '', chars: (paper.lead.seats || []).map((c) => room.players[c] && room.players[c].character).filter(Boolean),
      winner: winners.map((w) => room.players[w].name).join(' & '), humans: room.players.filter((p) => p && !p.isBot).length });
    frontpage = frontpage.slice(0, 20);
    saveJSON('frontpage.json', frontpage);
  }
  room.players.forEach((p, s) => {
    if (!p || p.isBot || !p.userId) return;
    const pr = profiles[p.userId] || (profiles[p.userId] = { createdAt: Date.now(), associates: {}, recent: [] });
    const st = stats[s];
    const inc = (k, v) => { pr[k] = (pr[k] || 0) + v; };
    pr.username = p.username; pr.name = p.name; pr.character = p.character;
    inc('matches', 1); if (room.practice) inc('practiceMatches', 1);
    if (winners.includes(s)) inc('wins', 1);
    inc('rounds', g.history.length);
    inc('successfulThefts', st.success); inc('failedThefts', st.failed); inc('steals', st.attempts);
    inc('helps', st.helps); inc('guards', st.guards); inc('betrayed', st.robbed);
    inc('friendsProtected', st.helpsTriggered); inc('gold', g.scores[s]); inc('forfeits', st.forfeits);
    inc('pactsKept', st.pactsKept); inc('pactsBroken', st.pactsBroken);
    room.players.forEach((q, t) => {
      if (t === s || !q || q.isBot || !q.userId) return;
      const a = pr.associates[q.userId] || (pr.associates[q.userId] = { count: 0 });
      a.count++; a.name = q.name; a.character = q.character;
    });
    pr.recent.unshift({ at: Date.now(), gold: g.scores[s], won: winners.includes(s), title: titles[s], headline: paper.lead.headline, practice: room.practice });
    pr.recent = pr.recent.slice(0, 6);
    pr.lastPlayed = Date.now();
  });
  saveProfiles();
}

function watcherCount(room) {
  const now = Date.now(); let n = 0;
  for (const k in room.watchers || {}) { if (now - room.watchers[k] < 25000) n++; else delete room.watchers[k]; }
  return n;
}
function liveTables() {
  const now = Date.now(), out = [];
  for (const r of rooms.values()) {
    if (!r.pub) continue;
    const humans = r.players.filter((p, s) => p && !p.isBot && isConnected(r, s)).length;
    if (!humans) continue;
    const g = r.game;
    out.push({ code: r.code, phase: g.phase, round: g.round, rounds: g.config.rounds, scores: g.scores,
      seats: r.players.map((p) => (p ? { name: p.name, character: p.character, isBot: p.isBot } : null)),
      free: g.phase === 'LOBBY' ? r.players.filter((p) => !p).length : 0, startsIn: g.phase === 'LOBBY' ? Math.max(0, r.autoStartAt - now) : 0,
      watching: watcherCount(r), humans });
  }
  return out.sort((a, b) => (b.phase === 'LOBBY') - (a.phase === 'LOBBY') || b.humans - a.humans).slice(0, 8);
}
function onlineCount() {
  let n = 0;
  for (const r of rooms.values()) { r.players.forEach((p, s) => { if (p && !p.isBot && isConnected(r, s)) n++; }); n += watcherCount(r); }
  return n;
}

function viewFor(room, seat) {
  const g = room.game, c = g.current, now = Date.now();
  const heist = g.round > 0 ? Story.heistForRound(g.gameId, g.round, g.config.rounds) : null;
  return {
    code: room.code, practice: room.practice, pub: !!room.pub, autoStartAt: room.autoStartAt || 0, version: room.version, serverNow: now,
    watching: watcherCount(room), autopilot: room.autopilot && g.phase !== 'LOBBY' && g.phase !== 'COMPLETE' ? room.autopilot : [false, false, false, false],
    you: seat, isHost: seat === room.hostSeat, hostSeat: room.hostSeat,
    seats: room.players.map((p, s) => (p ? { name: p.name, character: p.character, isBot: p.isBot, connected: isConnected(room, s) } : null)),
    gameId: g.gameId, phase: g.phase, round: g.round, deadline: g.deadline,
    config: { startingGold: g.config.startingGold, stealAmount: g.config.stealAmount, helpReward: g.config.helpReward, rounds: g.config.rounds, roundScale: g.config.roundScale,
      caughtFine: g.config.caughtFine, pactBonus: g.config.pactBonus, negotiationSeconds: g.config.negotiationSeconds, commitSeconds: g.config.commitSeconds,
      revealSeconds: g.config.revealSeconds, resultsSeconds: g.config.resultsSeconds },
    heistId: heist ? heist.id : null,
    ready: c ? c.ready : null,
    committed: c ? c.commits.map((h) => (h ? h.slice(0, 8) : null)) : null,
    // During REVEAL only *whether* someone revealed is public; contents wait for settlement.
    revealed: c && g.phase === 'REVEAL' ? c.reveals.map(Boolean) : null,
    next: c ? c.next : null,
    messages: c ? c.messages : [],
    history: g.history,
    scores: g.scores,
    reactions: room.reactions.slice(-16),
    feedbackGiven: seat >= 0 && !!room.feedback[g.gameId + ':' + seat],
    matchNo: room.matchNo,
    series: room.series || [0, 0, 0, 0],
    champions: room.champions || []
  };
}

/* ---------------- HTTP ---------------- */
const waiters = new Map();
function send(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve) => {
    let d = '';
    req.on('data', (c) => { d += c; if (d.length > 20000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } });
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
function serveStatic(req, res, urlPath) {
  let base = path.join(__dirname, 'public');
  let rel = urlPath;
  if (urlPath.startsWith('/shared/')) { base = path.join(__dirname, 'shared'); rel = urlPath.slice(7); }
  if (rel === '/' || rel === '') rel = '/index.html';
  if (rel === '/dev') rel = '/dev.html';
  const file = path.normalize(path.join(base, rel));
  if (!file.startsWith(base)) { res.writeHead(403); return res.end(); }
  if (path.extname(file) === '.mp3') {
    // Media needs byte-range support (Safari won't play audio without it).
    return fs.stat(file, (e, stat) => {
      if (e) { res.writeHead(404); return res.end(); }
      const size = stat.size, m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      const head = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=86400' };
      if (!m) { res.writeHead(200, Object.assign(head, { 'content-length': size })); return fs.createReadStream(file).pipe(res); }
      let start = m[1] ? Number(m[1]) : size - Number(m[2]), end = m[1] && m[2] ? Number(m[2]) : size - 1;
      if (!m[1]) end = size - 1;
      if (start >= size || start > end) { res.writeHead(416, { 'content-range': 'bytes */' + size }); return res.end(); }
      end = Math.min(end, size - 1);
      res.writeHead(206, Object.assign(head, { 'content-range': 'bytes ' + start + '-' + end + '/' + size, 'content-length': end - start + 1 }));
      fs.createReadStream(file, { start, end }).pipe(res);
    });
  }
  fs.readFile(file, (e, buf) => {
    if (e) {
      if (!path.extname(rel)) return serveStatic(req, res, '/');
      res.writeHead(404); return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(buf);
  });
}

function playerJoin(room, seat, body, verified) {
  let character = CHAR_IDS.includes(body.character) ? body.character : null;
  const taken = room.players.filter(Boolean).map((p) => p.character);
  if (!character || taken.includes(character)) character = CHAR_IDS.find((c) => !taken.includes(c));
  const p = { token: newToken(), name: cleanName(body.name), character, isBot: false, lastSeen: Date.now(), joinedAt: Date.now() };
  if (verified) { p.userId = verified.id; p.username = verified.username; }
  seatPlayer(room, seat, p);
  return p;
}

const lastChat = new Map();

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const now = Date.now();

  if (req.method === 'POST' && parts[1] === 'delivery-access') {
    const body = await readBody(req);
    const ok = await isCreator(body.token);
    const z = ok ? itchZip() : null;
    return send(res, 200, { creator: ok, filename: z ? z.name : null });
  }
  if (req.method === 'POST' && parts[1] === 'itch-zip') {
    const body = await readBody(req);
    if (!(await isCreator(body.token))) return send(res, 403, { error: 'not_creator' });
    const z = itchZip();
    if (!z) return send(res, 404, { error: 'no_package' });
    const buf = fs.readFileSync(z.file);
    res.writeHead(200, { 'content-type': 'application/zip', 'content-length': buf.length, 'cache-control': 'no-store',
      'content-disposition': 'attachment; filename="' + z.name + '"', 'access-control-allow-origin': 'null' });
    return res.end(buf);
  }
  if (req.method === 'POST' && parts[1] === 'rooms' && parts.length === 2) {
    const body = await readBody(req);
    const verified = await playerIdentity(body);
    const room = createRoom(body.practice);
    const p = playerJoin(room, 0, body, verified);
    if (room.practice) {
      fillBots(room);
      Engine.start(room.game, now);
      analytics.practiceStarted++; saveAnalytics();
      drive(room, now);
    }
    bump(room);
    return send(res, 200, { code: room.code, token: p.token, seat: 0 });
  }

  if (req.method === 'POST' && parts[1] === 'quickplay') {
    const body = await readBody(req);
    const verified = await playerIdentity(body);
    let room = null;
    for (const r of rooms.values()) {
      if (!r.pub || r.game.phase !== 'LOBBY' || !r.players.some((p) => !p)) continue;
      if (r.autoStartAt - now < 3000) continue;
      if (!r.players.some((p, s) => p && !p.isBot && isConnected(r, s))) continue;
      if (!room || r.players.filter(Boolean).length > room.players.filter(Boolean).length) room = r;
    }
    if (!room) room = createRoom(false, true);
    const seat = room.players.findIndex((p) => !p);
    const p = playerJoin(room, seat, body, verified);
    if (room.players.every((q) => q && !q.isBot)) room.autoStartAt = Math.min(room.autoStartAt, now + 3000);
    analytics.quickplay = (analytics.quickplay || 0) + 1; saveAnalytics();
    if (room.players.filter(Boolean).length === 1) room.hostSeat = seat;
    bump(room);
    return send(res, 200, { code: room.code, token: p.token, seat });
  }
  if (req.method === 'GET' && parts[1] === 'live') {
    return send(res, 200, { online: onlineCount(), tables: liveTables(), headlines: frontpage.slice(0, 6) });
  }

  const code = (parts[2] || '').toUpperCase();
  const room = rooms.get(code);
  if (parts[1] === 'rooms' && !room) return send(res, 404, { error: 'no_such_room' });

  if (parts[1] === 'rooms' && parts[3] === 'peek') {
    return send(res, 200, {
      code, phase: room.game.phase, practice: room.practice, pub: !!room.pub,
      taken: room.players.filter(Boolean).map((p) => p.character),
      free: room.players.filter((p) => !p).length,
      host: room.players[room.hostSeat] ? room.players[room.hostSeat].name : null,
      seats: room.players.map((p) => p ? { name: p.name, character: p.character, isBot: !!p.isBot } : null)
    });
  }

  if (req.method === 'POST' && parts[1] === 'rooms' && parts[3] === 'join') {
    const body = await readBody(req);
    const existing = findSeat(room, body.token);
    if (existing >= 0) return send(res, 200, { code, token: body.token, seat: existing });
    if (room.practice) return send(res, 400, { error: 'practice_room' });
    if (room.game.phase !== 'LOBBY') return send(res, 409, { error: 'already_started' });
    const seat = room.players.findIndex((p) => !p);
    if (seat < 0) return send(res, 409, { error: 'room_full' });
    const verified = await playerIdentity(body);
    const p = playerJoin(room, seat, body, verified);
    analytics.joins++; if (body.viaLink) analytics.joinsViaLink++; saveAnalytics();
    bump(room);
    return send(res, 200, { code, token: p.token, seat });
  }

  if (parts[1] === 'rooms' && (parts[3] === 'watch' || parts[3] === 'cheer')) {
    if (!room.pub) return send(res, 403, { error: 'private_room' });
    const w = String(url.searchParams.get('w') || '').slice(0, 40);
    if (!w) return send(res, 400, { error: 'no_watcher' });
    room.watchers = room.watchers || {};
    if (parts[3] === 'cheer') {
      const body = await readBody(req);
      if (!Story.REACTIONS.some((x) => x.id === body.kind)) return send(res, 400, { error: 'bad_reaction' });
      const k = code + 'w' + w;
      if (now - (lastChat.get(k) || 0) < 1500) return send(res, 429, { error: 'slow_down' });
      const crowd = room.reactions.filter((r) => r.seat < 0 && now - r.at < 3000).length;
      if (crowd >= 4) return send(res, 429, { error: 'slow_down' });
      lastChat.set(k, now);
      room.reactions.push({ id: crypto.randomBytes(4).toString('hex'), seat: -1, kind: body.kind, at: now });
      room.reactions = room.reactions.slice(-30);
      bump(room);
      return send(res, 200, { ok: true });
    }
    const isNew = !room.watchers[w];
    room.watchers[w] = now;
    if (isNew) { analytics.watches = (analytics.watches || 0) + 1; bump(room); }
    const since = Number(url.searchParams.get('since') || 0);
    if (room.version > since) return send(res, 200, viewFor(room, -1));
    let done = false;
    const finish = () => { if (done) return; done = true; clearTimeout(timer); room.watchers[w] = Date.now(); send(res, 200, viewFor(room, -1)); };
    const timer = setTimeout(finish, 15000);
    if (!waiters.has(code)) waiters.set(code, []);
    waiters.get(code).push(finish);
    req.on('close', () => { done = true; clearTimeout(timer); });
    return;
  }

  if (req.method === 'GET' && parts[1] === 'rooms' && parts[3] === 'state') {
    const token = url.searchParams.get('token');
    const since = Number(url.searchParams.get('since') || 0);
    const seat = findSeat(room, token);
    if (seat < 0) return send(res, 403, { error: 'not_in_room' });
    const touch = () => { const p = room.players[seat]; if (p && p.token === token) p.lastSeen = Date.now(); };
    touch();
    if (room.version > since) return send(res, 200, viewFor(room, seat));
    let done = false;
    const finish = () => {
      if (done) return; done = true; clearTimeout(timer); touch();
      const s2 = findSeat(room, token);
      if (s2 < 0) return send(res, 403, { error: 'not_in_room' });
      send(res, 200, viewFor(room, s2));
    };
    const timer = setTimeout(finish, 15000);
    if (!waiters.has(code)) waiters.set(code, []);
    waiters.get(code).push(finish);
    req.on('close', () => { done = true; clearTimeout(timer); });
    return;
  }

  if (req.method === 'POST' && parts[1] === 'rooms' && parts[3] === 'act') {
    const body = await readBody(req);
    const seat = findSeat(room, body.token);
    if (seat < 0) return send(res, 403, { error: 'not_in_room' });
    room.players[seat].lastSeen = now;
    const g = room.game;
    let r = { ok: true };
    const isHost = seat === room.hostSeat;
    switch (body.type) {
      case 'fill_bots':
        if (!isHost) r = { ok: false, error: 'host_only' };
        else if (g.phase !== 'LOBBY') r = { ok: false, error: 'not_in_lobby' };
        else fillBots(room);
        break;
      case 'kick_bot': {
        const s = Number(body.seat);
        if (!isHost || g.phase !== 'LOBBY' || !room.players[s] || !room.players[s].isBot) r = { ok: false, error: 'not_allowed' };
        else seatPlayer(room, s, null);
        break;
      }
      case 'start':
        if (!isHost) r = { ok: false, error: 'host_only' };
        else {
          if (room.pub) fillBots(room);
          r = Engine.start(g, now);
          if (r.ok) { if (room.matchNo > 1) analytics.rematches.multi++; else analytics.multiplayerStarted++; saveAnalytics(); }
        }
        break;
      case 'ready': r = Engine.markReady(g, seat, now); break;
      case 'say': {
        const msg = Number(body.msg), to = Number(body.to);
        if (!(msg >= 0 && msg < Story.MESSAGES.length)) { r = { ok: false, error: 'bad_message' }; break; }
        if (msg === Story.PACT_OFFER || msg === Story.PACT_ACCEPT || msg === Story.PACT_DECLINE) {
          if (g.phase !== 'NEGOTIATION') { r = { ok: false, error: 'pacts_closed' }; break; }
          if (!(to >= 0)) { r = { ok: false, error: 'pick_someone' }; break; }
          const pend = Story.pendingOffers(g.current.messages, seat);
          if (msg !== Story.PACT_OFFER && !pend.includes(to)) { r = { ok: false, error: 'no_offer' }; break; }
          const exists = Story.pactsFromMessages(g.current.messages).some((p) => (p.a === seat && p.b === to) || (p.b === seat && p.a === to));
          if (msg === Story.PACT_OFFER && exists) { r = { ok: false, error: 'already_pact' }; break; }
          if (msg === Story.PACT_OFFER && g.current.messages.some((m) => m.seat === seat && m.to === to && m.msg === Story.PACT_OFFER)) { r = { ok: false, error: 'already_offered' }; break; }
        }
        const k = code + seat;
        if (now - (lastChat.get(k) || 0) < 900) { r = { ok: false, error: 'slow_down' }; break; }
        lastChat.set(k, now);
        r = Engine.addMessage(g, seat, msg, to, now);
        break;
      }
      case 'react': {
        if (!Story.REACTIONS.some((x) => x.id === body.kind)) { r = { ok: false, error: 'bad_reaction' }; break; }
        const k = code + seat + 'r';
        if (now - (lastChat.get(k) || 0) < 700) { r = { ok: false, error: 'slow_down' }; break; }
        lastChat.set(k, now);
        room.reactions.push({ id: crypto.randomBytes(4).toString('hex'), seat, kind: body.kind, at: now });
        room.reactions = room.reactions.slice(-30);
        break;
      }
      case 'commit': r = Engine.commit(g, seat, String(body.commitment || ''), now); break;
      case 'reveal': r = Engine.reveal(g, seat, body.action, Number(body.target), String(body.salt || ''), sha256, now); break;
      case 'next': r = Engine.markNext(g, seat, now); break;
      case 'play_again':
        if (g.phase !== 'COMPLETE') { r = { ok: false, error: 'not_complete' }; break; }
        room.matchNo++;
        Engine.rematch(g, code + '-' + room.matchNo + '-' + crypto.randomBytes(3).toString('hex'));
        g.config = currentConfig();
        room.phaseKey = '';
        room.reactions = [];
        if (room.pub) {
          // Public tables reopen: bots and absent strangers make way for newcomers.
          room.players.forEach((p, s) => { if (p && (p.isBot || !isConnected(room, s))) seatPlayer(room, s, null); });
          room.autoStartAt = now + QUICK_WAIT;
          reassignHost(room);
        }
        if (room.practice) {
          Engine.start(g, now);
          analytics.rematches.practice++; saveAnalytics();
        }
        break;
      case 'leave':
        if (g.phase === 'LOBBY' || g.phase === 'COMPLETE') {
          seatPlayer(room, seat, null);
          if (g.phase === 'COMPLETE') room.players[seat] = null;
          reassignHost(room);
        } else room.players[seat].lastSeen = 0;
        break;
      case 'feedback': {
        const a = ['yes', 'maybe', 'no'].includes(body.answer) ? body.answer : null;
        const k = g.gameId + ':' + seat;
        if (!a || room.feedback[k]) { r = { ok: false, error: 'bad_feedback' }; break; }
        room.feedback[k] = a; analytics.feedback[a]++; saveAnalytics();
        break;
      }
      default: r = { ok: false, error: 'unknown_action' };
    }
    drive(room, now);
    bump(room);
    return send(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { error: r.error });
  }

  if (parts[1] === 'profile') {
    const body = req.method === 'POST' ? await readBody(req) : {};
    const v = await playerIdentity(body);
    if (!v) return send(res, 401, { error: 'not_signed_in' });
    const p = profiles[v.id] || null;
    if (!p) return send(res, 200, { profile: null, titles: Story.profileTitles({}) });
    const associates = Object.values(p.associates || {}).sort((a, b) => b.count - a.count).slice(0, 5);
    const out = Object.assign({}, p, { associates });
    return send(res, 200, { profile: out, titles: Story.profileTitles(p) });
  }

  if (req.method === 'POST' && parts[1] === 'telemetry') {
    const body = await readBody(req);
    if (body.kind === 'first_action' && Number.isFinite(body.ms) && body.ms > 0 && body.ms < 600000) {
      analytics.firstActionMs.push(Math.round(body.ms)); analytics.firstActionMs = analytics.firstActionMs.slice(-300);
    }
    if (body.kind === 'visit') analytics.visits++;
    if (body.kind === 'share') analytics.shares++;
    saveAnalytics();
    return send(res, 200, { ok: true });
  }

  if (parts[1] === 'dev' && parts[2] === 'stats') {
    const roomsByPhase = {};
    for (const r of rooms.values()) roomsByPhase[r.game.phase] = (roomsByPhase[r.game.phase] || 0) + 1;
    return send(res, 200, { analytics, config: currentConfig(), defaults: Engine.DEFAULT_CONFIG, overrides: configOverrides, rooms: rooms.size, roomsByPhase });
  }
  if (req.method === 'POST' && parts[1] === 'dev' && parts[2] === 'config') {
    const body = await readBody(req);
    if (body.key !== devKey) return send(res, 403, { error: 'bad_key' });
    const next = {};
    Object.keys(Engine.DEFAULT_CONFIG).forEach((k) => { if (body.config && body.config[k] !== undefined && body.config[k] !== '') next[k] = body.config[k]; });
    configOverrides = Engine.normalizeConfig(Object.assign({}, Engine.DEFAULT_CONFIG, next));
    saveJSON('config.json', configOverrides);
    return send(res, 200, { ok: true, config: currentConfig() });
  }

  send(res, 404, { error: 'not_found' });
}

function reassignHost(room) {
  if (room.players[room.hostSeat] && !room.players[room.hostSeat].isBot) return;
  const h = room.players.findIndex((p) => p && !p.isBot);
  room.hostSeat = h >= 0 ? h : 0;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    // The itch.io build is served from another origin. No cookies are used, so a wildcard is safe.
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
    res.setHeader('access-control-max-age', '86400');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    api(req, res, url).catch((e) => { console.error(e); try { send(res, 500, { error: 'server_error' }); } catch {} });
  } else serveStatic(req, res, url.pathname);
});

/* Clock: deadlines, bot chat, lobby cleanup, host hand-off, garbage collection. */
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    let changed = drive(room, now);
    const g = room.game;
    if (room.pub && g.phase === 'LOBBY') {
      const humans = room.players.filter((p, s) => p && !p.isBot && isConnected(room, s)).length;
      if (!humans && now - room.createdAt > 60000) { rooms.delete(room.code); saveRooms(); continue; }
      if (humans && room.autoStartAt <= now) {
        room.players.forEach((p, s) => { if (p && !p.isBot && !isConnected(room, s)) seatPlayer(room, s, null); });
        fillBots(room);
        if (Engine.start(g, now).ok) { analytics.multiplayerStarted++; saveAnalytics(); }
        drive(room, now);
        changed = true;
      }
    }
    if (g.phase === 'LOBBY' || g.phase === 'COMPLETE') {
      room.players.forEach((p, s) => {
        if (p && !p.isBot && now - (p.lastSeen || 0) > 120000 && g.phase === 'LOBBY') { seatPlayer(room, s, null); changed = true; }
      });
    }
    // Hand host to a connected human if the host vanished.
    const host = room.players[room.hostSeat];
    if (!host || host.isBot || !isConnected(room, room.hostSeat)) {
      const h = room.players.findIndex((p, s) => p && !p.isBot && isConnected(room, s));
      if (h >= 0 && h !== room.hostSeat) { room.hostSeat = h; changed = true; }
    }
    if (changed) bump(room);
    if (now - room.lastActive > 6 * 3600 * 1000) {
      if (g.phase !== 'COMPLETE' && g.phase !== 'LOBBY') analytics.abandoned++;
      rooms.delete(room.code); saveRooms();
    }
  }
}, 500);

server.listen(PORT, '0.0.0.0', () => console.log('Honor Among Thieves on :' + PORT, 'dev key in data/dev-key.txt'));
