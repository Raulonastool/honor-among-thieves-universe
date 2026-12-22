/*
 * Bot personalities. Deterministic given (seed, public history, public chat). Bots only see
 * public information: settled past rounds, scores and this round's chat. They never see
 * unrevealed decisions (the server doesn't know those either: it only holds hashes).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./story.js'));
  else root.HATBots = factory(root.HATStory);
})(typeof self !== 'undefined' ? self : this, function (Story) {
  'use strict';

  // Integer PRNG (mulberry32). Seeded from a string so behaviour is reproducible.
  function rng(seedStr) {
    var a = Story.hash32(seedStr);
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) % 1000; // integer 0..999
    };
  }

  /*
   * w: base weights out of 1000 for [help, steal, guard]
   * honor: chance (‰) of keeping a pact; accept: chance of accepting an offer; offer: chance of proposing one.
   */
  var PERSONALITY = {
    finch:   { w: [150, 600, 250], honor: 350, accept: 950, offer: 500, style: 'opportunist' },
    brick:   { w: [600, 120, 280], honor: 920, accept: 850, offer: 700, style: 'protector' },
    mags:    { w: [333, 334, 333], honor: 500, accept: 600, offer: 400, style: 'chaos' },
    pip:     { w: [200, 130, 670], honor: 800, accept: 400, offer: 150, style: 'cautious' },
    velvet:  { w: [300, 350, 350], honor: 650, accept: 700, offer: 500, style: 'adaptive' },
    boom:    { w: [200, 550, 250], honor: 550, accept: 800, offer: 300, style: 'chaos' },
    nibbles: { w: [450, 150, 400], honor: 850, accept: 700, offer: 450, style: 'protector' },
    squeak:  { w: [300, 400, 300], honor: 500, accept: 650, offer: 350, style: 'opportunist' }
  };
  function persona(c) { return PERSONALITY[c] || PERSONALITY.mags; }
  function others(seat) { return [0, 1, 2, 3].filter(function (s) { return s !== seat; }); }
  function choose(r, list) { return list[r() % list.length]; }

  // Public memory: who robbed / protected / betrayed me, across the whole match.
  function memory(seat, history) {
    var robbedBy = [0, 0, 0, 0], helpedBy = [0, 0, 0, 0], brokePact = [0, 0, 0, 0];
    history.forEach(function (res) {
      res.steals.forEach(function (s) { if (s.target === seat) robbedBy[s.thief] += s.success ? 2 : 1; });
      res.helps.forEach(function (h) { if (h.ally === seat) helpedBy[h.helper]++; });
      Story.pactsFromMessages(res.messages).forEach(function (p) {
        if (p.a !== seat && p.b !== seat) return;
        var o = p.a === seat ? p.b : p.a, d = res.decisions[o];
        if (!(d.action === 'HELP' && d.target === seat)) brokePact[o]++;
      });
    });
    return { robbedBy: robbedBy, helpedBy: helpedBy, brokePact: brokePact };
  }

  function grudge(mem, s) { return mem.robbedBy[s] + mem.brokePact[s] * 3; }

  /** Should this bot accept a pact offer from `from`? */
  function acceptsOffer(ctx, from) {
    var p = persona(ctx.character), mem = memory(ctx.seat, ctx.history);
    var r = rng(ctx.gameId + '|accept|' + ctx.round + '|' + ctx.seat + '|' + from);
    var chance = p.accept - grudge(mem, from) * 120 + mem.helpedBy[from] * 150;
    if (ctx.character === 'finch') chance = 950; // Finch accepts everything. Whether he means it is another matter.
    return r() < chance;
  }

  /** Bots chat with intent. Returns [{delayMs, msg, to}] for the negotiation phase. */
  function chatPlan(ctx) {
    var p = persona(ctx.character), r = rng(ctx.gameId + '|chat|' + ctx.round + '|' + ctx.seat);
    var mem = memory(ctx.seat, ctx.history), opp = others(ctx.seat), plan = [];
    var enemy = opp.slice().sort(function (a, b) { return grudge(mem, b) - grudge(mem, a) || a - b; })[0];
    var friend = opp.slice().sort(function (a, b) { return mem.helpedBy[b] - mem.helpedBy[a] || grudge(mem, a) - grudge(mem, b) || a - b; })[0];
    var t = 1200 + (r() % 6) * 700;
    if (grudge(mem, enemy) > 0 && r() < 750) {
      plan.push({ delayMs: t, msg: mem.brokePact[enemy] ? 5 : r() < 500 ? 5 : 4, to: enemy }); // "I remember what you did." / "Don't even think about it."
      t += 3500;
    }
    if (r() < p.offer) {
      var partner = mem.helpedBy[friend] || p.style !== 'opportunist' ? friend : choose(r, opp);
      plan.push({ delayMs: t, msg: Story.PACT_OFFER, to: partner });
      t += 3500;
    } else {
      var lines = p.style === 'opportunist' ? [0, 3, 6] : p.style === 'protector' ? [1, 2, 3] : p.style === 'cautious' ? [7, 4] : [0, 1, 2, 3, 4, 5, 6, 7];
      plan.push({ delayMs: t, msg: choose(r, lines), to: r() % 3 === 0 ? -1 : choose(r, opp) });
    }
    return plan;
  }

  /**
   * @param ctx { seat, character, gameId, round, history:[settled rounds], scores:[4], messages:[this round's chat] }
   * @returns { action, target }
   */
  function decide(ctx) {
    var p = persona(ctx.character);
    var r = rng(ctx.gameId + '|bot|' + ctx.round + '|' + ctx.seat);
    var me = ctx.seat, opp = others(me), mem = memory(me, ctx.history);
    var pacts = Story.pactsFromMessages(ctx.messages || []).filter(function (x) { return x.a === me || x.b === me; })
      .map(function (x) { return x.a === me ? x.b : x.a; });

    // Pacts come first: keep it, or betray it (rob the partner).
    if (pacts.length) {
      var partner = pacts.length > 1 ? pacts.slice().sort(function (a, b) { return grudge(mem, a) - grudge(mem, b) || a - b; })[0] : pacts[0];
      var honor = p.honor - grudge(mem, partner) * 150 + mem.helpedBy[partner] * 100;
      if (ctx.round === (ctx.rounds || 3) && p.style === 'opportunist') honor -= 250; // last heist: no future to protect
      if (r() < honor) return { action: 'HELP', target: partner };
      if (p.style !== 'cautious') return { action: 'STEAL', target: partner };
      return { action: 'GUARD', target: -1 };
    }

    var w = p.w.slice();
    var last = ctx.history.length ? ctx.history[ctx.history.length - 1] : null;
    var attackers = opp.filter(function (s) { return mem.robbedBy[s] > 0; });
    if (p.style === 'adaptive' && last) {
      if (attackers.length) w = [100, 700, 200];
      else if (opp.some(function (s) { return mem.helpedBy[s]; })) w = [650, 100, 250];
    }
    if (p.style === 'protector' && attackers.length) w = [w[0] - 150, w[1] + 150, w[2]];
    // Nobody went after me last round: even the careful ones get a little greedy.
    if (last && !attackers.length && p.style === 'cautious') w = [w[0] + 50, w[1] + 200, w[2] - 250];

    var roll = r(), action;
    if (roll < w[0]) action = 'HELP';
    else if (roll < w[0] + w[1]) action = 'STEAL';
    else action = 'GUARD';
    if (action === 'GUARD') return { action: 'GUARD', target: -1 };

    var target;
    var lastGuards = last ? last.decisions.map(function (d) { return d.action === 'GUARD'; }) : [false, false, false, false];
    if (action === 'STEAL') {
      if ((p.style === 'adaptive' || p.style === 'protector') && attackers.length) {
        target = attackers.sort(function (a, b) { return grudge(mem, b) - grudge(mem, a) || a - b; })[0];
      } else if (p.style === 'opportunist') {
        var soft = opp.filter(function (s) { return !lastGuards[s]; });
        var pool = soft.length ? soft : opp;
        pool.sort(function (a, b) { return ctx.scores[b] - ctx.scores[a] || a - b; });
        target = r() < 600 ? pool[0] : choose(r, pool);
      } else target = choose(r, opp);
    } else {
      var robbed = last ? last.steals.filter(function (s) { return s.success && s.target !== me; }).map(function (s) { return s.target; }) : [];
      var friends = opp.filter(function (s) { return mem.helpedBy[s] > 0 && grudge(mem, s) === 0; });
      if (friends.length && p.style !== 'chaos') target = choose(r, friends);
      else if (p.style === 'protector' && robbed.length) target = choose(r, robbed);
      else target = choose(r, opp.filter(function (s) { return grudge(mem, s) === 0; }).concat(opp).slice(0, 3));
    }
    return { action: action, target: target };
  }

  return { decide: decide, chatPlan: chatPlan, acceptsOffer: acceptsOffer, PERSONALITY: PERSONALITY, rng: rng };
});
