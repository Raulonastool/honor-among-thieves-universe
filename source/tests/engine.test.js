const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const E = require('../shared/engine.js');
const Story = require('../shared/story.js');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const cfg = E.normalizeConfig({ caughtFine: 0, pactBonus: 0 }); // original spec rules
const cfg2 = E.normalizeConfig({});
const R = (action, target = -1) => ({ status: 'REVEALED', action, target });
const S0 = [25, 25, 25, 25];

function conserved(res) {
  const stolen = res.stolenFrom.reduce((a, b) => a + b, 0);
  const gained = res.gained.reduce((a, b) => a + b, 0);
  assert.strictEqual(stolen, gained, 'stolen == gained');
  const total = res.final.reduce((a, b) => a + b, 0);
  assert.strictEqual(total, res.start.reduce((a, b) => a + b, 0) + res.minted);
  res.final.forEach((g) => assert.ok(g >= 0 && Number.isInteger(g)));
}

test('everyone guards: nothing happens', () => {
  const r = E.settleRound(cfg, S0, [R('GUARD'), R('GUARD'), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(r.final, [25, 25, 25, 25]);
  assert.strictEqual(r.steals.length, 0);
  conserved(r);
});

test('single successful steal', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 1), R('HELP', 2), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(r.final, [35, 15, 25, 25]);
  assert.strictEqual(r.helps[0].bonus, 0);
  conserved(r);
});

test('guard blocks all thieves', () => {
  const r = E.settleRound(cfg, S0, [R('GUARD'), R('STEAL', 0), R('STEAL', 0), R('STEAL', 0)]);
  assert.deepStrictEqual(r.final, [25, 25, 25, 25]);
  assert.ok(r.steals.every((s) => !s.success && s.blockedBy === 'GUARD'));
  assert.strictEqual(r.guards[0].blocked, 3);
});

test('multiple helpers protect one player and each earns the bonus', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 1), R('GUARD'), R('HELP', 1), R('HELP', 1)]);
  assert.deepStrictEqual(r.final, [25, 25, 30, 30]);
  assert.strictEqual(r.minted, 10);
  conserved(r);
});

test('help bonus only when ally is actually targeted', () => {
  const r = E.settleRound(cfg, S0, [R('HELP', 1), R('GUARD'), R('GUARD'), R('STEAL', 2)]);
  assert.strictEqual(r.bonus[0], 0);
});

test('help blocks theft on unguarded ally', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 1), R('STEAL', 2), R('HELP', 1), R('GUARD')]);
  // 0 -> 1 blocked by 2's help; 1 -> 2 succeeds
  assert.deepStrictEqual(r.final, [25, 35, 15 + 5, 25]);
  conserved(r);
});

test('three thieves on one target: proportional split, seat-order remainder', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 3), R('STEAL', 3), R('STEAL', 3), R('HELP', 0)]);
  // seats 0,1,2 rob seat 3 (25 gold, demand 30): 8 each + 1 remainder to seat 0
  const got = r.steals.map((s) => [s.thief, s.amount]);
  assert.deepStrictEqual(got, [[0, 9], [1, 8], [2, 8]]);
  assert.strictEqual(r.final[3], 0);
  conserved(r);
});

test('mutual theft swaps coins', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 1), R('STEAL', 0), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(r.final, [25, 25, 25, 25]);
  assert.strictEqual(r.steals.filter((s) => s.success).length, 2);
});

test('theft uses starting balances, not sequential updates', () => {
  const c = E.normalizeConfig({ startingGold: 10, stealAmount: 10 });
  const r = E.settleRound(c, [10, 10, 10, 10], [R('STEAL', 1), R('STEAL', 2), R('STEAL', 3), R('STEAL', 0)]);
  assert.deepStrictEqual(r.final, [10, 10, 10, 10]);
});

test('forfeit/absent players bank nothing but can be robbed', () => {
  const r = E.settleRound(cfg, S0, [R('STEAL', 1), { status: 'FORFEIT' }, { status: 'ABSENT' }, R('GUARD')]);
  assert.deepStrictEqual(r.final, [35, 15, 25, 25]);
  assert.deepStrictEqual(r.banked, [35, 0, 0, 25]);
  assert.strictEqual(r.totalBurned, 40);
});

test('v2: blocked thief pays a fine to the guard', () => {
  const r = E.settleRound(cfg2, S0, [R('GUARD'), R('STEAL', 0), R('STEAL', 0), R('GUARD')]);
  assert.deepStrictEqual(r.final, [35, 20, 20, 25]);
  conserved(r);
});

test('v2: fine split between helpers, remainder by seat order', () => {
  const c = E.normalizeConfig({ caughtFine: 5, helpReward: 0, pactBonus: 0 });
  const r = E.settleRound(c, S0, [R('STEAL', 1), R('HELP', 2), R('HELP', 1), R('HELP', 1)]);
  assert.deepStrictEqual(r.fineIn, [0, 0, 3, 2]);
  assert.deepStrictEqual(r.final, [20, 25, 28, 27]);
  conserved(r);
});

test('v2: fine only from what the thief still has', () => {
  const c = E.normalizeConfig({ startingGold: 10, stealAmount: 10, caughtFine: 5 });
  const r = E.settleRound(c, [10, 10, 10, 10], [R('STEAL', 1), R('GUARD'), R('STEAL', 0), R('GUARD')]);
  // seat 0 is robbed of all 10 by seat 2, so can pay no fine to seat 1
  assert.strictEqual(r.finePaid[0], 0);
  assert.ok(r.final.every((g) => g >= 0));
  conserved(r);
});

test('v2: mutual help pays the pact bonus (prisoner\'s dilemma payoffs)', () => {
  const coop = E.settleRound(cfg2, S0, [R('HELP', 1), R('HELP', 0), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(coop.final.slice(0, 2), [30, 30]);
  const betray = E.settleRound(cfg2, S0, [R('STEAL', 1), R('HELP', 0), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(betray.final.slice(0, 2), [35, 15]);
  const both = E.settleRound(cfg2, S0, [R('STEAL', 1), R('STEAL', 0), R('GUARD'), R('GUARD')]);
  assert.deepStrictEqual(both.final.slice(0, 2), [25, 25]);
  conserved(coop);
});

test('validateDecision rejects self target and bad shapes', () => {
  assert.strictEqual(E.validateDecision(0, 'STEAL', 0), 'self_target');
  assert.strictEqual(E.validateDecision(0, 'HELP', 5), 'bad_target');
  assert.strictEqual(E.validateDecision(0, 'GUARD', 1), 'guard_has_no_target');
  assert.strictEqual(E.validateDecision(0, 'NAP', -1), 'bad_action');
  assert.strictEqual(E.validateDecision(0, 'HELP', 2), null);
});

function play(g, now, decisions) {
  const salts = [];
  for (let s = 0; s < 4; s++) {
    if (!decisions[s]) continue;
    const salt = crypto.randomBytes(16).toString('hex');
    salts[s] = salt;
    const [a, t] = decisions[s];
    assert.ok(E.commit(g, s, sha(E.commitmentPreimage(g.gameId, g.round, s, a, t, salt)), now).ok);
  }
  return salts;
}

test('full lifecycle, duplicates, mismatched reveal, deadlines, ties, rematch', () => {
  const g = E.createGame('G1', {});
  assert.strictEqual(E.start(g, 0).error, 'seats_not_full');
  for (let s = 0; s < 4; s++) E.setSeat(g, s, { isBot: s > 1 });
  assert.ok(E.start(g, 0).ok);
  assert.strictEqual(g.phase, 'NEGOTIATION');
  assert.strictEqual(E.commit(g, 0, 'a'.repeat(64), 0).error, 'wrong_phase');
  E.markReady(g, 0, 1); E.markReady(g, 1, 1);
  assert.strictEqual(g.phase, 'COMMIT');
  const dec = [['STEAL', 1], ['HELP', 0], ['GUARD', -1], ['GUARD', -1]];
  const salts = play(g, 2, dec);
  assert.strictEqual(g.phase, 'REVEAL');
  assert.strictEqual(E.commit(g, 0, 'b'.repeat(64), 3).error, 'wrong_phase');
  // wrong reveal
  assert.strictEqual(E.reveal(g, 0, 'GUARD', -1, salts[0], sha, 3).error, 'commitment_mismatch');
  for (let s = 0; s < 4; s++) assert.ok(E.reveal(g, s, dec[s][0], dec[s][1], salts[s], sha, 3).ok);
  assert.strictEqual(E.reveal(g, 0, 'STEAL', 1, salts[0], sha, 3).error, 'wrong_phase');
  assert.strictEqual(g.phase, 'RESULTS');
  assert.deepStrictEqual(g.scores, [35, 15, 25, 25]);

  // round 2: nobody acts, deadlines advance everything
  E.markNext(g, 0, 4); E.markNext(g, 1, 4);
  assert.strictEqual(g.phase, 'NEGOTIATION');
  E.tick(g, g.deadline);
  assert.strictEqual(g.phase, 'COMMIT');
  // only bots commit; humans absent
  const s2 = play(g, g.deadline - 1000, [null, null, ['GUARD', -1], ['GUARD', -1]]);
  E.tick(g, g.deadline);
  assert.strictEqual(g.phase, 'REVEAL');
  E.reveal(g, 2, 'GUARD', -1, s2[2], sha, g.deadline - 1);
  // seat 3 committed but never reveals
  E.tick(g, g.deadline);
  assert.strictEqual(g.phase, 'RESULTS');
  const r2 = g.history[1];
  assert.deepStrictEqual(r2.decisions.map((d) => d.status), ['ABSENT', 'ABSENT', 'REVEALED', 'FORFEIT']);
  assert.deepStrictEqual(g.scores, [35, 15, 75, 25]); // treasure 2 pays double

  E.tick(g, g.deadline);
  E.tick(g, g.deadline); E.tick(g, g.deadline); E.tick(g, g.deadline); E.tick(g, g.deadline);
  assert.strictEqual(g.phase, 'COMPLETE');
  assert.strictEqual(g.history.length, 3);
  assert.ok(E.winners(g).length >= 1);
  assert.ok(E.rematch(g, 'G2').ok);
  assert.strictEqual(g.phase, 'LOBBY');
  assert.ok(E.allSeated(g));
});

test('invalid move that matches commitment is a forfeit', () => {
  const g = E.createGame('G3', { negotiationSeconds: 0 });
  for (let s = 0; s < 4; s++) E.setSeat(g, s, { isBot: false });
  E.start(g, 1000); E.tick(g, 1000);
  const salt = crypto.randomBytes(16).toString('hex');
  E.commit(g, 0, sha(E.commitmentPreimage('G3', 1, 0, 'STEAL', 0, salt)), 1);
  E.tick(g, g.deadline);
  assert.ok(E.reveal(g, 0, 'STEAL', 0, salt, sha, g.deadline - 1).ok);
  E.tick(g, g.deadline);
  assert.strictEqual(g.history[0].decisions[0].status, 'FORFEIT');
});

test('tied scores share victory', () => {
  const g = E.createGame('T', {});
  g.scores = [40, 40, 10, 10];
  assert.deepStrictEqual(E.winners(g), [0, 1]);
});

test('commentary and newspaper only cite real events', () => {
  const res = E.settleRound(cfg, S0, [R('STEAL', 1), R('HELP', 0), R('STEAL', 1), R('GUARD')]);
  res.round = 1; res.messages = [{ seat: 0, msg: 0, to: 1 }];
  const lines = Story.roundCommentary(res, { names: ['Finch', 'Brick', 'Mags', 'Pip'], gameId: 'x' });
  assert.ok(lines.some((l) => l.kind === 'betrayal'));
  assert.ok(lines.length <= 4);
  const paper = Story.newspaper({ history: [res], scores: res.final, names: ['A', 'B', 'C', 'D'], chars: ['finch', 'brick', 'mags', 'pip'], gameId: 'x' });
  assert.ok(paper.lead.headline.includes('BITES'));
  const boring = E.settleRound(cfg, S0, [R('GUARD'), R('GUARD'), R('GUARD'), R('GUARD')]);
  boring.round = 1;
  const l2 = Story.roundCommentary(boring, { names: ['A', 'B', 'C', 'D'], gameId: 'y' });
  assert.strictEqual(l2[0].kind, 'boring');
});

test('each treasure is worth more than the last', () => {
  const c = E.normalizeConfig({});
  const r = [1, 2, 3, 4].map((n) => E.roundConfig(c, n));
  assert.deepStrictEqual(r.map((x) => x.treasureValue), [100, 200, 300, 300]);
  assert.deepStrictEqual(r.map((x) => x.stealAmount), [10, 20, 30, 30]);
  assert.deepStrictEqual(r.map((x) => x.pactBonus), [5, 10, 15, 15]);
  assert.deepStrictEqual(E.normalizeConfig({ roundScale: [1, 1, 1] }).roundScale, [1, 1, 1]);
  const flat = E.normalizeConfig({ roundScale: ['x', -4] }).roundScale;
  assert.deepStrictEqual(flat, [1, 1]);
});
