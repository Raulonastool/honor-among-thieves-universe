// Simulates extra human players on "other phones" for playtesting: node scripts/phones.js CODE token1 token2 ...
const crypto = require('node:crypto');
const E = require('../shared/engine.js');
const B = process.env.BASE || 'http://localhost:3000';
const [code, ...tokens] = process.argv.slice(2);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const post = (t, body) => fetch(`${B}/api/rooms/${code}/act`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: t, ...body }) }).then((r) => r.json());
tokens.forEach(async (tok, idx) => {
  let since = 0; const mem = {};
  for (;;) {
    const v = await (await fetch(`${B}/api/rooms/${code}/state?token=${tok}&since=${since}`)).json();
    if (v.error) return console.log('left', v.error);
    since = v.version;
    const k = v.gameId + v.round + v.phase;
    if (mem[k]) continue; mem[k] = 1;
    const others = [0, 1, 2, 3].filter((s) => s !== v.you);
    if (v.phase === 'NEGOTIATION') { setTimeout(() => post(tok, { type: 'say', msg: idx % 8, to: others[idx % 3] }), 800 + idx * 500); setTimeout(() => post(tok, { type: 'ready' }), 2500); }
    if (v.phase === 'COMMIT') {
      const a = ['STEAL', 'HELP', 'GUARD'][(idx + v.round) % 3], t = a === 'GUARD' ? -1 : others[(v.round + idx) % 3];
      const salt = crypto.randomBytes(16).toString('hex'); mem.d = { a, t, salt };
      setTimeout(() => post(tok, { type: 'commit', commitment: sha(E.commitmentPreimage(v.gameId, v.round, v.you, a, t, salt)) }), 1500 + idx * 700);
    }
    if (v.phase === 'REVEAL' && mem.d) post(tok, { type: 'reveal', action: mem.d.a, target: mem.d.t, salt: mem.d.salt });
    if (v.phase === 'RESULTS') setTimeout(() => post(tok, { type: 'react', kind: ['laugh', 'gasp', 'glare'][idx % 3] }).then(() => setTimeout(() => post(tok, { type: 'next' }), 6000)), 12000);
    if (v.phase === 'COMPLETE') { post(tok, { type: 'feedback', answer: 'yes' }); }
  }
});
