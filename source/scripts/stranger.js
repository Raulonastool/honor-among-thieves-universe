// Simulated stranger: quick-plays into a public table and plays simply (for testing matchmaking/watching).
// usage: node scripts/stranger.js [name] [character]
const crypto = require('crypto');
const E = require('../shared/engine.js');
const BASE = 'http://localhost:3000';
const name = process.argv[2] || 'Gus', character = process.argv[3] || 'boom';
const j = async (m, p, b) => (await fetch(BASE + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined })).json();
(async () => {
  const me = await j('POST', '/api/quickplay', { name, character });
  console.log('joined', me);
  let ver = 0; const done = {};
  for (;;) {
    const v = await j('GET', `/api/rooms/${me.code}/state?token=${me.token}&since=${ver}`);
    if (v.error) { console.log('gone', v.error); return; }
    ver = v.version;
    const act = (type, x) => j('POST', `/api/rooms/${me.code}/act`, Object.assign({ token: me.token, type }, x || {}));
    const k = v.gameId + v.phase + v.round;
    if (done[k]) continue; done[k] = 1;
    console.log(v.phase, v.round, v.scores.join(','));
    if (v.phase === 'NEGOTIATION') { await act('say', { msg: 0, to: -1 }); await act('ready'); }
    if (v.phase === 'COMMIT') {
      const t = (me.seat + 1) % 4, a = v.round === 2 ? 'STEAL' : 'HELP';
      me.d = { a, t, salt: crypto.randomBytes(16).toString('hex') };
      const h = crypto.createHash('sha256').update(E.commitmentPreimage(v.gameId, v.round, me.seat, a, t, me.d.salt)).digest('hex');
      await act('commit', { commitment: h });
    }
    if (v.phase === 'REVEAL' && me.d) await act('reveal', { action: me.d.a, target: me.d.t, salt: me.d.salt });
    if (v.phase === 'RESULTS') setTimeout(() => act('next'), 6000);
    if (v.phase === 'COMPLETE') { console.log('final', v.scores); return; }
  }
})();
