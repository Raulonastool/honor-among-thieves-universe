// End-to-end API smoke test: a 4-human multiplayer match + a practice match.
const crypto = require('node:crypto');
const E = require('../shared/engine.js');
const B = process.env.BASE || 'http://localhost:3000';
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const j = async (m, p, b) => { const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); return [r.status, await r.json()]; };
const state = async (code, token) => (await j('GET', `/api/rooms/${code}/state?token=${token}&since=0`))[1];
const act = async (code, token, body) => j('POST', `/api/rooms/${code}/act`, Object.assign({ token }, body));
(async () => {
  const [, host] = await j('POST', '/api/rooms', { name: 'Raul', character: 'finch' });
  const code = host.code; const toks = [host.token];
  for (const n of ['Ana', 'Ben', 'Cy']) { const [, r] = await j('POST', `/api/rooms/${code}/join`, { name: n, character: 'finch' }); toks.push(r.token); }
  console.log('5th join:', (await j('POST', `/api/rooms/${code}/join`, { name: 'Late' }))[1]);
  let s = await state(code, toks[1]);
  console.log('chars', s.seats.map((x) => x.character), 'isHost(ana)', s.isHost);
  console.log('non-host start', (await act(code, toks[1], { type: 'start' }))[1]);
  console.log('start', (await act(code, toks[0], { type: 'start' }))[1]);
  for (let round = 1; round <= 3; round++) {
    await act(code, toks[0], { type: 'say', msg: 0, to: 1 });
    for (const t of toks) await act(code, t, { type: 'ready' });
    s = await state(code, toks[0]);
    const dec = [['STEAL', 1], ['HELP', 0], ['STEAL', 1], ['GUARD', -1]];
    const salts = [];
    for (let i = 0; i < 4; i++) {
      salts[i] = crypto.randomBytes(16).toString('hex');
      const h = sha(E.commitmentPreimage(s.gameId, s.round, i, dec[i][0], dec[i][1], salts[i]));
      const r = await act(code, toks[i], { type: 'commit', commitment: h });
      if (i === 0) console.log('dup commit', (await act(code, toks[0], { type: 'commit', commitment: h }))[1]);
      if (i === 1) { const v = await state(code, toks[2]); console.log('leak check (phase/committed/revealed):', v.phase, v.committed, v.revealed, JSON.stringify(v).includes('STEAL')); }
    }
    s = await state(code, toks[0]);
    console.log('phase after commits', s.phase);
    for (let i = 0; i < 4; i++) await act(code, toks[i], { type: 'reveal', action: dec[i][0], target: dec[i][1], salt: salts[i] });
    s = await state(code, toks[0]);
    console.log('round', s.round, s.phase, 'scores', s.scores);
    for (const t of toks) await act(code, t, { type: 'next' });
  }
  s = await state(code, toks[0]);
  console.log('final', s.phase, s.scores);
  console.log('again', (await act(code, toks[2], { type: 'play_again' }))[1], (await state(code, toks[0])).phase);
  // practice
  const [, p] = await j('POST', '/api/rooms', { name: 'Solo', character: 'pip', practice: true });
  s = await state(p.code, p.token);
  console.log('practice', s.phase, s.seats.map((x) => x.name + (x.isBot ? '*' : '')));
  await act(p.code, p.token, { type: 'ready' });
  s = await state(p.code, p.token);
  console.log('practice commit phase', s.phase, s.committed);
})();
