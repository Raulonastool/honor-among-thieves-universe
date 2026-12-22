// Balance simulator: plays many bot-only matches through the real engine and
// reports average banked gold per action. Usage: node scripts/sim.js [matches] [json-config]
const crypto = require('node:crypto');
const E = require('../shared/engine.js');
const Bots = require('../shared/bots.js');
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const N = Number(process.argv[2] || 2000);
const cfg = E.normalizeConfig(JSON.parse(process.argv[3] || '{}'));
const chars = Object.keys(Bots.PERSONALITY);
let pactsMade = 0;
const stats = { HELP: [0, 0], STEAL: [0, 0], GUARD: [0, 0] }, wins = {}, played = {};
for (let m = 0; m < N; m++) {
  const g = E.createGame('sim' + m, cfg);
  const cast = [0, 1, 2, 3].map((i) => chars[(m * 3 + i * 5 + (m >> 2)) % chars.length]);
  for (let s = 0; s < 4; s++) E.setSeat(g, s, { isBot: true });
  E.start(g, 1);
  let t = 1;
  while (g.phase !== 'COMPLETE') {
    if (g.phase === 'NEGOTIATION') {
      const msgs = [];
      for (let s = 0; s < 4; s++) Bots.chatPlan({ seat: s, character: cast[s], gameId: g.gameId, round: g.round, history: g.history }).forEach((m) => msgs.push({ seat: s, msg: m.msg, to: m.to }));
      msgs.slice().forEach((m) => {
        if (m.msg === 8 && m.to >= 0) {
          const ok = Bots.acceptsOffer({ seat: m.to, character: cast[m.to], gameId: g.gameId, round: g.round, history: g.history }, m.seat);
          msgs.push({ seat: m.to, msg: ok ? 9 : 10, to: m.seat });
        }
      });
      msgs.forEach((m) => E.addMessage(g, m.seat, m.msg, m.to, t));
      pactsMade += require('../shared/story.js').pactsFromMessages(msgs).length;
    }
    if (g.phase === 'COMMIT') {
      const salts = [], dec = [];
      for (let s = 0; s < 4; s++) {
        dec[s] = Bots.decide({ seat: s, character: cast[s], gameId: g.gameId, round: g.round, rounds: cfg.rounds, history: g.history, scores: g.scores, messages: g.current.messages });
        salts[s] = crypto.randomBytes(16).toString('hex');
        E.commit(g, s, sha(E.commitmentPreimage(g.gameId, g.round, s, dec[s].action, dec[s].target, salts[s])), t);
      }
      for (let s = 0; s < 4; s++) E.reveal(g, s, dec[s].action, dec[s].target, salts[s], sha, t);
      const r = g.history[g.history.length - 1];
      r.decisions.forEach((d, s) => { stats[d.action][0]++; stats[d.action][1] += r.banked[s]; });
    }
    t += 1e9; E.tick(g, t);
  }
  E.winners(g).forEach((s) => { wins[cast[s]] = (wins[cast[s]] || 0) + 1; });
  cast.forEach((c) => { played[c] = (played[c] || 0) + 1; });
}
console.log('config', cfg);
console.log('avg banked gold per round, by action (bot population):');
for (const k in stats) console.log(' ', k.padEnd(6), (stats[k][1] / Math.max(1, stats[k][0])).toFixed(2), `(${stats[k][0]} picks)`);
console.log('pacts per match:', (pactsMade / N).toFixed(2));
console.log('win rate by personality:');
for (const c of chars) console.log(' ', c.padEnd(8), ((wins[c] || 0) / played[c] * 100).toFixed(1) + '%');
