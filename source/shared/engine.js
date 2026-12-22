/*
 * Honor Among Thieves — pure deterministic game engine.
 *
 * No I/O, no clocks, no randomness, no floats in settlement. Every function takes
 * explicit inputs (including `now` in ms) and either mutates the given state after
 * validating, or returns an error without touching it. This mirrors how a Cairo
 * contract would expose entry points (commit / reveal / settle / advance).
 *
 * State machine:
 *   LOBBY -> NEGOTIATION -> COMMIT -> REVEAL -> SETTLEMENT -> RESULTS -> (NEGOTIATION | COMPLETE)
 *   COMPLETE -> LOBBY (rematch, same crew, new game id)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HATEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SEATS = 4;
  var ACTIONS = ['HELP', 'STEAL', 'GUARD'];
  var PHASE = {
    LOBBY: 'LOBBY', NEGOTIATION: 'NEGOTIATION', COMMIT: 'COMMIT', REVEAL: 'REVEAL',
    SETTLEMENT: 'SETTLEMENT', RESULTS: 'RESULTS', COMPLETE: 'COMPLETE'
  };
  // Decision status after the reveal phase closes.
  var STATUS = { REVEALED: 'REVEALED', FORFEIT: 'FORFEIT', ABSENT: 'ABSENT' };
  var MAX_MESSAGES_PER_ROUND = 60;

  /*
   * Every balancing knob lives here. Durations are seconds so that longer
   * asynchronous deadlines (hours) are just bigger numbers.
   */
  var DEFAULT_CONFIG = {
    startingGold: 25,       // each player's share of the treasure at the start of every heist
    stealAmount: 10,        // max gold one successful theft takes
    helpReward: 5,          // newly minted bonus for a helper whose ally was actually targeted
    caughtFine: 5,          // a blocked thief pays this (if they still have it) to whoever blocked them
    pactBonus: 5,           // two players who Help each other each get this, newly minted ("honor among thieves")
    rounds: 3,
    // Each treasure is worth more than the last: every gold amount above is multiplied
    // by roundScale[round-1] (last entry repeats). Integer-only, so it ports to Cairo as-is.
    roundScale: [1, 2, 3],
    negotiationSeconds: 45, // includes the short heist intro
    commitSeconds: 45,
    revealSeconds: 15,
    resultsSeconds: 50,
    // Forfeit policy for missing commitments or reveals: the player's action is void,
    // their stake can still be stolen, and whatever remains of it is NOT banked.
    forfeitBanksNothing: true
  };

  function toInt(v, d, lo, hi) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) n = d;
    return Math.max(lo, Math.min(hi, n));
  }

  function normalizeConfig(c) {
    c = c || {};
    var d = DEFAULT_CONFIG;
    return {
      startingGold: toInt(c.startingGold, d.startingGold, 0, 1000000),
      stealAmount: toInt(c.stealAmount, d.stealAmount, 0, 1000000),
      helpReward: toInt(c.helpReward, d.helpReward, 0, 1000000),
      caughtFine: toInt(c.caughtFine, d.caughtFine, 0, 1000000),
      pactBonus: toInt(c.pactBonus, d.pactBonus, 0, 1000000),
      rounds: toInt(c.rounds, d.rounds, 1, 12),
      roundScale: (Array.isArray(c.roundScale) && c.roundScale.length ? c.roundScale : d.roundScale).slice(0, 12).map(function (m) { return toInt(m, 1, 1, 1000); }),
      negotiationSeconds: toInt(c.negotiationSeconds, d.negotiationSeconds, 0, 7 * 86400),
      commitSeconds: toInt(c.commitSeconds, d.commitSeconds, 5, 7 * 86400),
      revealSeconds: toInt(c.revealSeconds, d.revealSeconds, 5, 7 * 86400),
      resultsSeconds: toInt(c.resultsSeconds, d.resultsSeconds, 5, 7 * 86400),
      forfeitBanksNothing: c.forfeitBanksNothing === undefined ? d.forfeitBanksNothing : !!c.forfeitBanksNothing
    };
  }

  /** The gold amounts in force for a given round (1-based). */
  function roundConfig(config, round) {
    var sc = config.roundScale || [1];
    var m = sc[Math.max(0, Math.min(sc.length - 1, (round | 0) - 1))] || 1;
    var o = {};
    for (var k in config) o[k] = config[k];
    o.scale = m;
    o.startingGold = config.startingGold * m;
    o.stealAmount = config.stealAmount * m;
    o.helpReward = config.helpReward * m;
    o.caughtFine = config.caughtFine * m;
    o.pactBonus = config.pactBonus * m;
    o.treasureValue = o.startingGold * SEATS;
    return o;
  }

  function fill(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(typeof v === 'function' ? v(i) : v); return a; }
  function ok() { return { ok: true }; }
  function err(e) { return { ok: false, error: e }; }
  function validSeat(s) { return typeof s === 'number' && s >= 0 && s < SEATS && Math.floor(s) === s; }

  /** Validate a decision shape. Returns null if valid, else an error code. */
  function validateDecision(seat, action, target) {
    if (ACTIONS.indexOf(action) < 0) return 'bad_action';
    if (action === 'GUARD') return target === -1 ? null : 'guard_has_no_target';
    if (!validSeat(target)) return 'bad_target';
    if (target === seat) return 'self_target';
    return null;
  }

  /** Canonical string a commitment hashes. Kept stable: the client computes the same bytes. */
  function commitmentPreimage(gameId, round, seat, action, target, salt) {
    return ['HAT1', gameId, round, seat, action, target, salt].join('|');
  }

  /* ------------------------------------------------------------------ */
  /* Settlement: pure function of starting balances and decisions.        */
  /* ------------------------------------------------------------------ */

  /**
   * @param config   normalized config
   * @param start    int[4] starting-round balances
   * @param decisions [{status, action, target}] x4 (action null unless REVEALED)
   */
  function settleRound(config, start, decisions) {
    var n = SEATS, i, j;
    var act = fill(n, function (k) {
      var d = decisions[k];
      return d && d.status === STATUS.REVEALED ? d.action : null;
    });
    var tgt = fill(n, function (k) {
      var d = decisions[k];
      return d && d.status === STATUS.REVEALED ? d.target : -1;
    });

    var guarded = fill(n, false);
    var helpers = fill(n, function () { return []; });
    for (i = 0; i < n; i++) {
      if (act[i] === 'GUARD') guarded[i] = true;
      if (act[i] === 'HELP') helpers[tgt[i]].push(i);
    }

    var thievesOn = fill(n, function () { return []; });
    for (i = 0; i < n; i++) if (act[i] === 'STEAL') thievesOn[tgt[i]].push(i); // ascending seat order

    var stolenFrom = fill(n, 0), gained = fill(n, 0), bonus = fill(n, 0), burned = fill(n, 0);
    var steals = [];

    for (var t = 0; t < n; t++) {
      var thieves = thievesOn[t];
      if (!thieves.length) continue;
      var blockedBy = guarded[t] ? 'GUARD' : (helpers[t].length ? 'HELP' : null);
      if (blockedBy) {
        for (j = 0; j < thieves.length; j++) {
          steals.push({ thief: thieves[j], target: t, success: false, amount: 0,
            blockedBy: blockedBy, helpers: helpers[t].slice() });
        }
        continue;
      }
      var avail = Math.max(0, start[t]);
      var demand = config.stealAmount * thieves.length;
      var shares = fill(thieves.length, 0);
      if (demand <= avail) {
        for (j = 0; j < thieves.length; j++) shares[j] = config.stealAmount;
      } else if (demand > 0) {
        // Proportional split (equal demands => equal split), integer floor,
        // remainder handed out one coin at a time in ascending seat order.
        var given = 0;
        for (j = 0; j < thieves.length; j++) {
          shares[j] = Math.floor(avail * config.stealAmount / demand);
          given += shares[j];
        }
        var rem = avail - given;
        for (j = 0; j < thieves.length && rem > 0; j++) {
          if (shares[j] < config.stealAmount) { shares[j]++; rem--; }
        }
      }
      for (j = 0; j < thieves.length; j++) {
        stolenFrom[t] += shares[j];
        gained[thieves[j]] += shares[j];
        steals.push({ thief: thieves[j], target: t, success: shares[j] > 0, amount: shares[j],
          blockedBy: null, helpers: [] , empty: shares[j] === 0 });
      }
    }

    // Caught red-handed: each blocked thief pays a fine from whatever they still hold
    // after being robbed themselves, to the guard or (split, seat order) the helpers.
    var finePaid = fill(n, 0), fineIn = fill(n, 0);
    for (j = 0; j < steals.length; j++) {
      var s = steals[j];
      s.fine = 0; s.fineTo = [];
      if (s.success || !s.blockedBy || config.caughtFine <= 0) continue;
      var have = Math.max(0, start[s.thief] - stolenFrom[s.thief] - finePaid[s.thief]);
      var f = Math.min(config.caughtFine, have);
      if (f <= 0) continue;
      var to = s.blockedBy === 'GUARD' ? [s.target] : s.helpers.slice();
      var each = Math.floor(f / to.length), left = f - each * to.length;
      for (var q = 0; q < to.length; q++) {
        var amt = each + (q < left ? 1 : 0);
        fineIn[to[q]] += amt;
      }
      finePaid[s.thief] += f;
      s.fine = f; s.fineTo = to;
    }

    var helps = [];
    for (i = 0; i < n; i++) {
      if (act[i] !== 'HELP') continue;
      var ally = tgt[i];
      var triggered = thievesOn[ally].length > 0;
      var b = triggered ? config.helpReward : 0;
      bonus[i] += b;
      helps.push({ helper: i, ally: ally, triggered: triggered, bonus: b,
        blocked: triggered && !guarded[ally] ? thievesOn[ally].length : 0 });
    }
    // Honor among thieves: mutual protection pays both sides.
    var pacts = [];
    for (i = 0; i < n; i++) {
      if (act[i] === 'HELP' && tgt[i] > i && act[tgt[i]] === 'HELP' && tgt[tgt[i]] === i) {
        bonus[i] += config.pactBonus; bonus[tgt[i]] += config.pactBonus;
        pacts.push({ a: i, b: tgt[i], bonus: config.pactBonus });
      }
    }
    var guards = [];
    for (i = 0; i < n; i++) if (act[i] === 'GUARD') guards.push({ seat: i, blocked: thievesOn[i].length });

    var final = fill(n, 0), banked = fill(n, 0);
    for (i = 0; i < n; i++) {
      final[i] = Math.max(0, start[i] - stolenFrom[i] + gained[i] + bonus[i] - finePaid[i] + fineIn[i]);
      var eligible = act[i] !== null || !config.forfeitBanksNothing;
      banked[i] = eligible ? final[i] : 0;
      if (!eligible) burned[i] = final[i];
    }
    var minted = 0, totalBurned = 0;
    for (i = 0; i < n; i++) { minted += bonus[i]; totalBurned += burned[i]; }

    return {
      start: start.slice(),
      decisions: fill(n, function (k) {
        return { status: decisions[k] ? decisions[k].status : STATUS.ABSENT, action: act[k], target: tgt[k] };
      }),
      stolenFrom: stolenFrom, gained: gained, bonus: bonus, finePaid: finePaid, fineIn: fineIn, mutual: pacts, final: final, banked: banked, burned: burned,
      steals: steals, helps: helps, guards: guards, minted: minted, totalBurned: totalBurned
    };
  }

  /* ------------------------------------------------------------------ */
  /* Game lifecycle                                                        */
  /* ------------------------------------------------------------------ */

  function createGame(gameId, config) {
    return {
      v: 1,
      gameId: String(gameId),
      config: normalizeConfig(config),
      phase: PHASE.LOBBY,
      round: 0,
      deadline: 0,
      seats: fill(SEATS, null),        // {isBot:boolean} or null
      scores: fill(SEATS, 0),
      history: [],                     // settled rounds (public)
      current: null                    // live round (contains private commitments/reveals)
    };
  }

  function setSeat(state, seat, info) {
    if (state.phase !== PHASE.LOBBY) return err('not_in_lobby');
    if (!validSeat(seat)) return err('bad_seat');
    state.seats[seat] = info ? { isBot: !!info.isBot } : null;
    return ok();
  }

  function allSeated(state) {
    for (var i = 0; i < SEATS; i++) if (!state.seats[i]) return false;
    return true;
  }

  function beginRound(state, now) {
    state.round += 1;
    state.phase = PHASE.NEGOTIATION;
    state.deadline = now + state.config.negotiationSeconds * 1000;
    state.current = {
      round: state.round,
      ready: fill(SEATS, function (i) { return state.seats[i].isBot; }),
      messages: [],
      commits: fill(SEATS, null),
      reveals: fill(SEATS, null),
      next: fill(SEATS, function (i) { return state.seats[i].isBot; })
    };
  }

  function start(state, now) {
    if (state.phase !== PHASE.LOBBY) return err('not_in_lobby');
    if (!allSeated(state)) return err('seats_not_full');
    state.scores = fill(SEATS, 0);
    state.history = [];
    state.round = 0;
    beginRound(state, now);
    return ok();
  }

  function humansAll(state, flags) {
    for (var i = 0; i < SEATS; i++) if (!state.seats[i].isBot && !flags[i]) return false;
    return true;
  }

  function markReady(state, seat, now) {
    if (state.phase !== PHASE.NEGOTIATION) return err('wrong_phase');
    if (!validSeat(seat)) return err('bad_seat');
    state.current.ready[seat] = true;
    advance(state, now);
    return ok();
  }

  function addMessage(state, seat, msg, to, now) {
    if (state.phase !== PHASE.NEGOTIATION && state.phase !== PHASE.COMMIT) return err('wrong_phase');
    if (!validSeat(seat)) return err('bad_seat');
    if (to !== -1 && (!validSeat(to) || to === seat)) return err('bad_target');
    if (state.current.messages.length >= MAX_MESSAGES_PER_ROUND) return err('too_many_messages');
    state.current.messages.push({ seat: seat, msg: msg, to: to, at: now, phase: state.phase });
    return ok();
  }

  function enterCommit(state, now) {
    state.phase = PHASE.COMMIT;
    state.deadline = now + state.config.commitSeconds * 1000;
  }

  function commit(state, seat, hash, now) {
    if (state.phase !== PHASE.COMMIT) return err('wrong_phase');
    if (!validSeat(seat)) return err('bad_seat');
    if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/.test(hash)) return err('bad_commitment');
    if (state.current.commits[seat]) return err('already_committed');
    state.current.commits[seat] = hash;
    advance(state, now);
    return ok();
  }

  /**
   * hashFn(preimage) -> lowercase hex digest. Injected so the engine stays
   * transport/crypto agnostic (sha256 here; Poseidon in Cairo).
   */
  function reveal(state, seat, action, target, salt, hashFn, now) {
    if (state.phase !== PHASE.REVEAL) return err('wrong_phase');
    if (!validSeat(seat)) return err('bad_seat');
    var c = state.current;
    if (!c.commits[seat]) return err('no_commitment');
    if (c.reveals[seat]) return err('already_revealed');
    if (typeof salt !== 'string' || !/^[0-9a-f]{32,128}$/.test(salt)) return err('bad_salt');
    target = typeof target === 'number' ? target : -1;
    var digest = hashFn(commitmentPreimage(state.gameId, c.round, seat, action, target, salt));
    if (digest !== c.commits[seat]) return err('commitment_mismatch');
    var invalid = validateDecision(seat, action, target);
    // A reveal that matches its commitment but encodes an illegal move counts as a forfeit.
    c.reveals[seat] = invalid ? { invalid: invalid } : { action: action, target: target };
    advance(state, now);
    return ok();
  }

  function settle(state, now) {
    state.phase = PHASE.SETTLEMENT;
    var c = state.current;
    var rc = roundConfig(state.config, c.round);
    var start = fill(SEATS, rc.startingGold);
    var decisions = fill(SEATS, function (i) {
      if (!c.commits[i]) return { status: STATUS.ABSENT };
      var r = c.reveals[i];
      if (!r || r.invalid) return { status: STATUS.FORFEIT };
      return { status: STATUS.REVEALED, action: r.action, target: r.target };
    });
    var res = settleRound(rc, start, decisions);
    for (var i = 0; i < SEATS; i++) state.scores[i] += res.banked[i];
    res.round = c.round;
    res.scoresAfter = state.scores.slice();
    res.messages = c.messages.slice();
    res.commits = c.commits.slice();
    state.history.push(res);
    state.phase = PHASE.RESULTS;
    state.deadline = now + state.config.resultsSeconds * 1000;
  }

  function markNext(state, seat, now) {
    if (state.phase !== PHASE.RESULTS) return err('wrong_phase');
    if (!validSeat(seat)) return err('bad_seat');
    state.current.next[seat] = true;
    advance(state, now);
    return ok();
  }

  function finishResults(state, now) {
    if (state.round >= state.config.rounds) {
      state.phase = PHASE.COMPLETE;
      state.deadline = 0;
      state.current = null;
    } else {
      beginRound(state, now);
    }
  }

  /** Apply any transition whose condition is met. Called after every action and on clock ticks. */
  function advance(state, now) {
    for (var guard = 0; guard < 8; guard++) {
      var c = state.current, p = state.phase, timeUp = state.deadline > 0 && now >= state.deadline;
      if (p === PHASE.NEGOTIATION && (timeUp || humansAll(state, c.ready))) { enterCommit(state, now); continue; }
      if (p === PHASE.COMMIT) {
        var allC = true;
        for (var i = 0; i < SEATS; i++) if (!c.commits[i]) allC = false;
        if (allC || timeUp) {
          state.phase = PHASE.REVEAL;
          state.deadline = now + state.config.revealSeconds * 1000;
          continue;
        }
      }
      if (p === PHASE.REVEAL) {
        var allR = true;
        for (var k = 0; k < SEATS; k++) if (c.commits[k] && !c.reveals[k]) allR = false;
        if (allR || timeUp) { settle(state, now); continue; }
      }
      if (p === PHASE.RESULTS && (timeUp || humansAll(state, c.next))) { finishResults(state, now); continue; }
      break;
    }
  }

  function tick(state, now) { advance(state, now); return ok(); }

  function rematch(state, newGameId) {
    if (state.phase !== PHASE.COMPLETE) return err('not_complete');
    var seats = state.seats;
    var g = createGame(newGameId, state.config);
    g.seats = seats.map(function (s) { return s ? { isBot: s.isBot } : null; });
    for (var k in g) state[k] = g[k];
    return ok();
  }

  /** Winners = all seats tied for the top score. */
  function winners(state) {
    var best = -1, w = [];
    for (var i = 0; i < SEATS; i++) {
      if (state.scores[i] > best) { best = state.scores[i]; w = [i]; }
      else if (state.scores[i] === best) w.push(i);
    }
    return w;
  }

  return {
    SEATS: SEATS, ACTIONS: ACTIONS, PHASE: PHASE, STATUS: STATUS, DEFAULT_CONFIG: DEFAULT_CONFIG,
    normalizeConfig: normalizeConfig, validateDecision: validateDecision, commitmentPreimage: commitmentPreimage,
    settleRound: settleRound, roundConfig: roundConfig, createGame: createGame, setSeat: setSeat, start: start, markReady: markReady,
    addMessage: addMessage, commit: commit, reveal: reveal, markNext: markNext, tick: tick, advance: advance,
    rematch: rematch, winners: winners, allSeated: allSeated
  };
});
