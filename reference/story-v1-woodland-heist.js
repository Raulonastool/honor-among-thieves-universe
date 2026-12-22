/*
 * Honor Among Thieves — content and deterministic procedural storytelling.
 * Pure functions: same inputs => same words. No AI, no randomness.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HATStory = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function hash32(str) {
    var h = 0x811c9dc5;
    str = String(str);
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function pick(list, key) { return list[hash32(key) % list.length]; }

  var he = { sub: 'he', obj: 'him', pos: 'his', Sub: 'He', Pos: 'His', has: 'has' };
  var she = { sub: 'she', obj: 'her', pos: 'her', Sub: 'She', Pos: 'Her', has: 'has' };
  var they = { sub: 'they', obj: 'them', pos: 'their', Sub: 'They', Pos: 'Their', has: 'have' };

  var CHARACTERS = [
    { id: 'finch', name: 'Finch', species: 'Fox', pr: he,
      role: 'The Mastermind', quote: 'I prefer the term redistribution.',
      blurb: 'Charming, persuasive, burgundy coat. Cannot accept the word "no".',
      lines: { steal: 'Redistribution complete.', fail: 'That was a test. You passed.', robbed: 'I am the one who robs people!', help: 'Consider it an investment.', guard: 'Nobody touches the coat. Or the gold.' } },
    { id: 'brick', name: 'Brick', species: 'Badger', pr: he,
      role: 'The Muscle', quote: 'Nobody gets left behind. Again.',
      blurb: 'Large, suspenders, intimidating. Writes poetry in a tiny notebook.',
      lines: { steal: 'Sorry. I will write you a poem.', fail: 'I was... just hugging the purse.', robbed: 'This is going in the notebook.', help: 'Nobody gets left behind.', guard: 'Big arms. Small purse. Safe.' } },
    { id: 'mags', name: 'Mags', species: 'Magpie', pr: she,
      role: 'The Pickpocket', quote: 'Oh, was that yours?',
      blurb: 'Fast hands, short attention span, collects anything shiny.',
      lines: { steal: 'Ooh. Shiny. Mine now.', fail: 'I was only admiring it!', robbed: 'Who took my shinies?!', help: 'Nobody pecks my friends but me.', guard: 'Mine. All mine. Back off.' } },
    { id: 'pip', name: 'Pip', species: 'Mouse', pr: they,
      role: 'The Locksmith', quote: 'Statistically, this is a terrible idea.',
      blurb: 'Tiny, enormous spectacles, forty-seven contingency plans.',
      lines: { steal: 'Plan Q worked. Unbelievable.', fail: 'Plan R, then.', robbed: 'This was in none of my plans.', help: 'I calculated you would need me.', guard: 'Locked. Triple-locked. Quadruple.' } },
    { id: 'velvet', name: 'Velvet', species: 'Cat', pr: she,
      role: 'The Con Artist', quote: 'Darling, trust is such an expensive habit.',
      blurb: 'Elegant, pearls, velvet stole. Secretly wants someone to trust.',
      lines: { steal: 'Darling, you looked so trusting.', fail: 'How rude of you to be prepared.', robbed: 'From ME? How vulgar.', help: 'See? I can be lovely.', guard: 'Paws off the pearls, darling.' } },
    { id: 'boom', name: 'Boom', species: 'Toad', pr: he,
      role: 'The Demolitionist', quote: "Good news! There's no longer a door.",
      blurb: 'Cheerful, goggles, permanently sooty. Solves locks with enthusiasm.',
      lines: { steal: 'Good news! Your purse is lighter!', fail: 'Huh. It did not go boom.', robbed: 'Bad news! It was me who got robbed!', help: 'I am your door now. A big door.', guard: 'I rigged my purse. Kidding. Mostly.' } },
    { id: 'nibbles', name: 'Nibbles', species: 'Rabbit', pr: they,
      role: 'The Getaway Driver', quote: "We're criminals, not animals.",
      blurb: 'Drives the getaway cart. Always signals. Never speeds.',
      lines: { steal: 'Robbed you at a legal speed.', fail: 'I yielded. It is the law.', robbed: 'Please, use your indicator next time.', help: 'Buckle up, I have got you.', guard: 'Parked. Locked. Handbrake on.' } },
    { id: 'squeak', name: 'Squeak', species: 'Rat', pr: he,
      role: 'The Informant', quote: "You didn't hear it from me. Probably.",
      blurb: 'Knows everything. Tells everyone. Hat full of notes.',
      lines: { steal: 'Do not tell anyone. I will, though.', fail: 'Someone tipped them off. It was me.', robbed: 'Nobody told ME about this!', help: 'Psst. I have got your back.', guard: 'I heard there would be thieves.' } }
  ];
  var CHAR_BY_ID = {};
  CHARACTERS.forEach(function (c) { CHAR_BY_ID[c.id] = c; });

  var HEISTS = [
    { id: 'flush', title: 'The Royal Flush', treasure: "the King's solid gold toilet",
      intro: "The King's solid gold toilet is now in your getaway cart. Nobody asked how. Now the crew must divide it, which is difficult, because it is a toilet.",
      flourish: 'splash', stamp: 'FLUSHED!',
      headline: "KING'S GOLDEN TOILET VANISHES; HIS MAJESTY 'FLUSHED WITH RAGE'",
      blotter: 'Missing: one golden toilet. Seat still warm. Reward offered, holding nose.' },
    { id: 'tub', title: 'Rub-a-Dub Robbery', treasure: "the Duchess's enormous golden bathtub",
      intro: "You have liberated the Duchess's enormous golden bathtub. She was not in it. Probably. Time to split the bubbles.",
      flourish: 'bubbles', stamp: 'SPLOSH!',
      headline: "DUCHESS'S TUB STOLEN; DUCHESS 'NOT IN IT', INSISTS DUCHESS",
      blotter: 'Missing: one clawfoot bathtub, gold, very heavy. Rubber duck also unaccounted for.' },
    { id: 'cheese', title: 'The Big Cheese', treasure: 'a legendary wheel of cheese',
      intro: 'Forty guards, nine locks, and one legendary wheel of cheese. Now it sits on your tavern table, smelling of victory and feet.',
      flourish: 'crumbs', stamp: 'GOUDA!',
      headline: "LEGENDARY CHEESE STOLEN; GUARDS SAY THEY 'SMELLED SOMETHING'",
      blotter: 'Missing: legendary cheese, aged 300 years. Do not eat. Do not sniff. Return.' },
    { id: 'goose', title: 'Goose on the Loose', treasure: 'the royal goose',
      intro: 'You have kidnapped the royal goose. It lays golden eggs. It also bites. It is biting someone right now.',
      flourish: 'feathers', stamp: 'HONK!',
      headline: "ROYAL GOOSE ABDUCTED; KIDNAPPERS REPORTEDLY 'COVERED IN BITES'",
      blotter: 'Missing: one goose, royal, furious. Answers to "Your Grace". Do not approach.' },
    { id: 'pants', title: 'Royal Underwear', treasure: "the King's lucky underpants",
      intro: "The wedding is tomorrow. The King's lucky underpants are in your sack. They are gold-threaded and, regrettably, worn.",
      flourish: 'hearts', stamp: 'YIKES!',
      headline: "KING'S LUCKY UNDERPANTS TAKEN; WEDDING 'GOING AHEAD REGARDLESS'",
      blotter: 'Missing: royal undergarments, lucky, gold thread. Please return washed. Or do not return.' },
    { id: 'bread', title: 'The Great Bread Escape', treasure: "the mayor's priceless loaf",
      intro: 'The mayor swears this loaf is worth more than the entire city. It smells amazing. It is slightly stale. It is yours.',
      flourish: 'crumbs', stamp: 'CRUNCH!',
      headline: "MAYOR'S PRICELESS LOAF STOLEN; CITY NOW WORTH SLIGHTLY MORE THAN BREAD",
      blotter: 'Missing: one loaf, sourdough, priceless (allegedly). Last seen rising.' }
  ];
  var HEIST_BY_ID = {};
  HEISTS.forEach(function (h) { HEIST_BY_ID[h.id] = h; });

  /** Cosmetic only: deterministic heist order for a game. */
  function heistForRound(gameId, round) {
    var order = HEISTS.map(function (h, i) { return { i: i, k: hash32(gameId + '#' + h.id) }; })
      .sort(function (a, b) { return a.k - b.k || a.i - b.i; });
    return HEISTS[order[(round - 1) % order.length].i];
  }

  var MESSAGES = [
    { text: 'Trust me.', friendly: true },
    { text: "I've got your back.", friendly: true },
    { text: "Let's work together.", friendly: true },
    { text: "We're friends, right?", friendly: true },
    { text: "Don't even think about it.", threat: true },
    { text: 'I remember what you did.', threat: true },
    { text: 'Nothing personal.', ominous: true },
    { text: 'Absolutely suspicious.', accuse: true }
  ];

  var REACTIONS = [
    { id: 'laugh', label: 'Laugh', word: 'HA!', expr: 'happy' },
    { id: 'gasp', label: 'Gasp', word: 'GASP!', expr: 'shocked' },
    { id: 'glare', label: 'Glare', word: 'Hmph.', expr: 'angry' },
    { id: 'smug', label: 'Smirk', word: 'Heh.', expr: 'smug' },
    { id: 'sob', label: 'Sob', word: 'Sob...', expr: 'sad' }
  ];

  var ACTION_TEXT = {
    HELP: { label: 'Help', verb: 'protects', short: 'Protect a friend from theft.',
      detail: 'Blocks every theft aimed at them. If someone actually tries, you earn a {reward}-gold thank-you.' },
    STEAL: { label: 'Steal', verb: 'robs', short: 'Rob a friend.',
      detail: 'Take up to {steal} gold from them, unless they guard or someone helps them.' },
    GUARD: { label: 'Guard', verb: 'guards', short: 'Protect your own gold.',
      detail: 'Blocks every theft aimed at you. Safe, sensible, deeply unexciting.' }
  };

  function numWord(n) {
    return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n);
  }
  function listNames(arr) {
    if (arr.length <= 1) return arr.join('');
    if (arr.length === 2) return arr[0] + ' and ' + arr[1];
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }

  /* ------------------------------------------------------------------ */
  /* Round commentary                                                      */
  /* ------------------------------------------------------------------ */

  /**
   * @param res   settled round (engine history entry)
   * @param ctx   { names:[4], chars:[4], gameId, prev: previous round res|null }
   * @returns [{text, seats:[involved], kind}] — at most 4, every line backed by an event.
   */
  function roundCommentary(res, ctx) {
    var N = ctx.names, key = ctx.gameId + ':' + res.round;
    var out = [];
    var used = {}; // steal indices already narrated
    var d = res.decisions;
    var revealed = d.filter(function (x) { return x.status === 'REVEALED'; }).length;

    function add(kind, seats, text, pri) { out.push({ kind: kind, seats: seats, text: text, pri: pri }); }
    function stealIdx(thief, target) {
      for (var i = 0; i < res.steals.length; i++) if (res.steals[i].thief === thief && res.steals[i].target === target) return i;
      return -1;
    }

    if (revealed === 4 && d.every(function (x) { return x.action === 'GUARD'; })) {
      add('boring', [0, 1, 2, 3], pick([
        'Everyone guarded their money. A remarkably boring evening for crime.',
        'Four thieves, four locked purses. The cheese, at least, had fun.',
        'Nobody trusted anybody. Correctly, as it turns out. Nothing happened.'
      ], key + 'boring'), 100);
    }

    // Betrayal: helper protected X while X robbed the helper.
    res.helps.forEach(function (h) {
      var si = stealIdx(h.ally, h.helper);
      if (si >= 0) {
        used[si] = true;
        var s = res.steals[si];
        add('betrayal', [h.helper, h.ally], N[h.helper] + ' protected ' + N[h.ally] + '. ' + N[h.ally] + ' was busy robbing ' + N[h.helper] + '.' +
          (s.success ? ' (' + s.amount + ' gold, if anyone is counting. ' + N[h.helper] + ' is.)' : ''), 95);
      }
    });

    // Mutual theft.
    for (var a = 0; a < 4; a++) for (var b = a + 1; b < 4; b++) {
      var ab = stealIdx(a, b), ba = stealIdx(b, a);
      if (ab >= 0 && ba >= 0 && !used[ab] && !used[ba]) {
        used[ab] = used[ba] = true;
        var both = res.steals[ab].success && res.steals[ba].success;
        add('mutual', [a, b], N[a] + ' and ' + N[b] + ' tried to rob each other at the exact same moment. ' +
          (both ? pick(['They swapped coins and learned nothing.', 'Romantic, in a way.'], key + 'mut' + a + b)
            : 'It did not go well for either of them.'), 90);
      }
    }

    // Promise broken: a friendly message to the victim (or to everyone), then a theft.
    res.steals.forEach(function (s, i) {
      if (used[i]) return;
      var promised = (res.messages || []).some(function (m) {
        return m.seat === s.thief && MESSAGES[m.msg] && MESSAGES[m.msg].friendly && (m.to === s.target);
      });
      var promisedAll = !promised && (res.messages || []).some(function (m) {
        return m.seat === s.thief && MESSAGES[m.msg] && MESSAGES[m.msg].friendly && m.to === -1;
      });
      if (promised || promisedAll) {
        used[i] = true;
        var who = promised ? N[s.target] : 'everyone';
        add('promise', [s.thief, s.target], N[s.thief] + ' promised ' + who + ' friendship. ' + N[s.thief] + ' chose violence. ' +
          (s.success ? 'Financially speaking.' : 'Violence was blocked.'), 88);
      }
    });

    // Dog-pile.
    for (var t = 0; t < 4; t++) {
      var on = res.steals.filter(function (s) { return s.target === t; });
      if (on.length >= 2) {
        var names = on.map(function (s) { return N[s.thief]; });
        on.forEach(function (s) { used[res.steals.indexOf(s)] = true; });
        if (on[0].success) {
          add('dogpile', [t], listNames(names) + ' all robbed ' + N[t] + ' at once. ' + N[t] + ' is now mostly pockets.', 85);
        } else {
          add('dogpile', [t], numWord(on.length).replace(/^./, function (c) { return c.toUpperCase(); }) + ' thieves descended on ' + N[t] + '. ' +
            (on[0].blockedBy === 'GUARD' ? N[t] + ' was guarding. Awkward.' : N[t] + ' had a bodyguard. Awkward.'), 85);
        }
      }
    }

    // Revenge.
    if (ctx.prev) {
      res.steals.forEach(function (s, i) {
        if (used[i] || !s.success) return;
        var wronged = ctx.prev.steals.some(function (p) { return p.success && p.thief === s.target && p.target === s.thief; });
        if (wronged) {
          used[i] = true;
          add('revenge', [s.thief, s.target], 'Revenge! ' + N[s.thief] + ' remembered what ' + N[s.target] + ' did last heist, and took ' + s.amount + ' gold back.', 87);
        }
      });
    }

    // Remaining steals.
    res.steals.forEach(function (s, i) {
      if (used[i]) return;
      used[i] = true;
      if (s.success) {
        add('steal', [s.thief, s.target], pick([
          N[s.thief] + ' lifted ' + s.amount + ' gold from ' + N[s.target] + '. ' + N[s.target] + ' has not noticed yet.',
          N[s.thief] + ' quietly relieved ' + N[s.target] + ' of ' + s.amount + ' gold. Smooth.',
          N[s.target] + ' trusted the crew. ' + N[s.thief] + ' trusted ' + N[s.target] + "'s purse even more. " + s.amount + ' gold.'
        ], key + 'st' + i), 60);
      } else if (s.blockedBy === 'GUARD') {
        add('blocked', [s.thief, s.target], pick([
          N[s.thief] + ' attempted a robbery and found nothing but disappointment.',
          N[s.thief] + ' reached for ' + N[s.target] + "'s purse. " + N[s.target] + ' was guarding it like a dragon.'
        ], key + 'bg' + i), 65);
      } else {
        var hs = listNames(s.helpers.map(function (h) { return N[h]; }));
        add('saved', [s.thief, s.target].concat(s.helpers), N[s.thief] + ' went for ' + N[s.target] + '. ' + hs + ' slapped the paw away' +
          (res.helps.some(function (h) { return h.bonus > 0; }) ? ' and pocketed a thank-you.' : '.'), 70);
      }
    });

    // Help that was never needed.
    res.helps.forEach(function (h) {
      if (!h.triggered) add('lonely', [h.helper, h.ally], pick([
        N[h.helper] + " guarded " + N[h.ally] + "'s back all night. Nobody came. A lovely, wasted gesture.",
        N[h.helper] + ' stood watch over ' + N[h.ally] + '. The only thing that tried anything was a moth.'
      ], key + 'lh' + h.helper), 30);
    });

    d.forEach(function (x, i) {
      if (x.status === 'FORFEIT') add('forfeit', [i], N[i] + ' never opened their envelope and forfeits tonight\'s takings.', 80);
      if (x.status === 'ABSENT') add('absent', [i], N[i] + ' never made a decision. Their purse stayed, unguarded and unbanked.', 80);
    });

    if (!res.steals.length && !out.some(function (o) { return o.kind === 'boring'; })) {
      add('calm', [], pick([
        'Nobody stole a single coin. The police are deeply suspicious.',
        'Not one theft. Somewhere, a criminal mentor weeps.'
      ], key + 'calm'), 40);
    }

    out.sort(function (x, y) { return y.pri - x.pri; });
    return out.slice(0, 4).map(function (o) { return { kind: o.kind, seats: o.seats, text: o.text }; });
  }

  /* ------------------------------------------------------------------ */
  /* Match aggregates, newspaper and titles                               */
  /* ------------------------------------------------------------------ */

  function matchStats(history) {
    var st = [0, 1, 2, 3].map(function () {
      return { attempts: 0, success: 0, failed: 0, goldStolen: 0, targeted: 0, robbed: 0, goldLost: 0,
        helps: 0, helpsTriggered: 0, guards: 0, guardsBlocked: 0, betrayals: 0, betrayed: 0, forfeits: 0,
        victimsTried: {}, victimsHit: {}, bonus: 0 };
    });
    var events = { betrayals: [], mutual: [], dogpiles: [], revenge: [], alliances: [] };
    history.forEach(function (res, ri) {
      res.decisions.forEach(function (d, i) {
        if (d.status !== 'REVEALED') st[i].forfeits++;
        if (d.action === 'HELP') st[i].helps++;
        if (d.action === 'GUARD') st[i].guards++;
      });
      res.steals.forEach(function (s) {
        var a = st[s.thief], v = st[s.target];
        a.attempts++; v.targeted++; a.victimsTried[s.target] = 1;
        if (s.success) { a.success++; a.goldStolen += s.amount; v.robbed++; v.goldLost += s.amount; a.victimsHit[s.target] = 1; }
        else a.failed++;
      });
      res.helps.forEach(function (h) {
        if (h.triggered) st[h.helper].helpsTriggered++;
        st[h.helper].bonus += h.bonus;
        if (res.steals.some(function (s) { return s.thief === h.ally && s.target === h.helper; })) {
          st[h.ally].betrayals++; st[h.helper].betrayed++;
          events.betrayals.push({ round: ri, helper: h.helper, traitor: h.ally });
        }
        if (res.helps.some(function (o) { return o.helper === h.ally && o.ally === h.helper; }) && h.helper < h.ally) {
          events.alliances.push({ round: ri, a: h.helper, b: h.ally });
        }
      });
      res.guards.forEach(function (g) { st[g.seat].guardsBlocked += g.blocked; });
      for (var a = 0; a < 4; a++) for (var b = a + 1; b < 4; b++) {
        var x = res.steals.some(function (s) { return s.thief === a && s.target === b; });
        var y = res.steals.some(function (s) { return s.thief === b && s.target === a; });
        if (x && y) events.mutual.push({ round: ri, a: a, b: b });
      }
      for (var t = 0; t < 4; t++) {
        var on = res.steals.filter(function (s) { return s.target === t; });
        if (on.length >= 2) events.dogpiles.push({ round: ri, target: t, thieves: on.map(function (s) { return s.thief; }), success: on[0].success });
      }
      if (ri > 0) {
        var prev = history[ri - 1];
        res.steals.forEach(function (s) {
          if (s.success && prev.steals.some(function (p) { return p.success && p.thief === s.target && p.target === s.thief; }))
            events.revenge.push({ round: ri, avenger: s.thief, victim: s.target, amount: s.amount });
        });
      }
    });
    st.forEach(function (s) { s.victimsTried = Object.keys(s.victimsTried).length; s.victimsHit = Object.keys(s.victimsHit).length; });
    return { seats: st, events: events };
  }

  function argmax(arr, f) {
    var best = -Infinity, idx = -1;
    arr.forEach(function (x, i) { var v = f(x, i); if (v > best) { best = v; idx = i; } });
    return { idx: idx, val: best };
  }

  /** One fun title per player for this match. Deterministic. */
  function matchTitles(stats, scores) {
    var top = Math.max.apply(null, scores);
    return stats.seats.map(function (s, i) {
      if (s.forfeits >= 2) return 'The Unreliable';
      if (s.betrayals >= 1) return 'Serial Backstabber';
      if (scores[i] === top && s.success >= 2) return 'Financial Menace';
      if (s.failed >= 2 && s.success === 0) return 'Terrible at Crime';
      if (s.robbed >= 2) return 'Professional Victim';
      if (s.helps >= 2 && s.attempts === 0) return "Everybody's Friend";
      if (s.attempts === 0) return 'Suspiciously Honorable';
      if (scores[i] === top) return 'Kingpin of the Evening';
      return 'The Usual Suspect';
    });
  }

  /**
   * Build The Daily Crook. Returns plain data; the client renders it.
   * @param m { history, scores, names, chars, gameId, edition }
   */
  function newspaper(m) {
    var N = m.names, C = m.chars.map(function (id) { return CHAR_BY_ID[id] || CHARACTERS[0]; });
    var stats = matchStats(m.history), S = stats.seats, E = stats.events, key = m.gameId + ':news';
    var heists = m.history.map(function (r, i) { return heistForRound(m.gameId, i + 1); });
    var stories = [];
    function story(pri, headline, deck, body, seats) { stories.push({ pri: pri, headline: headline, deck: deck, body: body, seats: seats || [] }); }
    function up(s) { return s.toUpperCase(); }
    function hname(ri) { return heists[ri] ? heists[ri].title : 'the heist'; }

    if (E.betrayals.length) {
      var b = E.betrayals[0], tr = C[b.traitor];
      story(100, up(tr.species) + ' BITES THE PAW THAT PROTECTED IT',
        'Friendship "ten gold lighter", say sources.',
        'During ' + hname(b.round) + ', ' + N[b.helper] + ' spent the evening protecting ' + N[b.traitor] + '. ' + N[b.traitor] +
        ' spent the same evening trying to rob ' + N[b.helper] + '. Asked to comment, ' + N[b.traitor] + ' said "' + tr.quote + '" and left through a window.',
        [b.traitor, b.helper]);
    }
    var bigPile = E.dogpiles.filter(function (d) { return d.thieves.length >= 3; })[0] || E.dogpiles[0];
    if (bigPile) {
      var v = N[bigPile.target];
      story(bigPile.thieves.length >= 3 ? 97 : 80,
        bigPile.thieves.length >= 3 ? 'ENTIRE CREW ROBS ' + up(v) + "; CALLS IT 'TEAM BUILDING'" : up(listNames(bigPile.thieves.map(function (t) { return N[t]; }))) + ' TEAM UP ON ' + up(v),
        bigPile.success ? v + ' described as "mostly pockets now".' : 'Plan foiled; ' + v + ' "had a feeling".',
        'In what experts are calling "a bit much", ' + listNames(bigPile.thieves.map(function (t) { return N[t]; })) + ' all targeted ' + v + ' during ' + hname(bigPile.round) + '. ' +
        (bigPile.success ? v + ' has asked to be seated closer to the door next time.' : 'Every single paw came back empty. ' + v + ' is reportedly insufferable about it.'),
        [bigPile.target].concat(bigPile.thieves));
    }
    if (E.mutual.length) {
      var mu = E.mutual[0];
      story(85, up(N[mu.a]) + ' AND ' + up(N[mu.b]) + ' ROB EACH OTHER, BREAK EVEN, FEEL NOTHING',
        'Mutual betrayal "basically a hug", claims expert.',
        'At the exact same moment during ' + hname(mu.round) + ', ' + N[mu.a] + ' and ' + N[mu.b] + ' reached into each other\'s pockets. Witnesses describe the moment as "tender" and "deeply stupid".',
        [mu.a, mu.b]);
    }
    if (E.revenge.length) {
      var rv = E.revenge[0];
      story(88, up(N[rv.avenger]) + ' GETS EVEN; ' + up(N[rv.victim]) + " 'SHOCKED, FRANKLY'",
        'Revenge served cold, with ' + rv.amount + ' gold on the side.',
        N[rv.victim] + ' robbed ' + N[rv.avenger] + ' and apparently expected that to be the end of it. It was not. ' + N[rv.avenger] + ' remembered, and ' + N[rv.avenger] + ' collected.',
        [rv.avenger, rv.victim]);
    }
    var serial = argmax(S, function (s) { return s.success * 10 + s.attempts; });
    if (serial.idx >= 0 && S[serial.idx].success >= 2) {
      var x = S[serial.idx], c = C[serial.idx];
      story(90, 'LOCAL ' + up(c.species) + ' CLAIMS ' + up(c.pr.sub) + ' ' + (c.pr === they ? 'HAVE' : 'HAS') + ' CHANGED',
        'Evidence suggests otherwise.',
        N[serial.idx] + ' attempted to rob ' + numWord(x.victimsTried) + (x.victimsTried === 1 ? ' friend' : ' friends') + ', successfully betrayed ' + numWord(x.victimsHit) +
        ' and described the entire evening as a misunderstanding. ' + c.pr.Pos + ' former associates remain unavailable for comment.',
        [serial.idx]);
    }
    var flop = argmax(S, function (s) { return s.success === 0 ? s.failed : -1; });
    if (flop.idx >= 0 && flop.val >= 2) {
      story(78, up(N[flop.idx]) + ' ATTEMPTS ' + up(numWord(flop.val)) + ' ROBBERIES, GAINS NOTHING, DEMANDS REFUND',
        'Most unsuccessful criminal in Crookhaven, possibly ever.',
        'Every time ' + N[flop.idx] + ' reached for a purse, a shield was waiting. "' + C[flop.idx].lines.fail + '" ' + N[flop.idx] + ' told reporters, unconvincingly.',
        [flop.idx]);
    }
    var loyal = argmax(S, function (s) { return s.attempts === 0 ? s.helps * 10 + s.helpsTriggered : -1; });
    if (loyal.idx >= 0 && S[loyal.idx].helps >= 2) {
      story(75, up(N[loyal.idx]) + ' THE ' + up(C[loyal.idx].species) + ' REFUSES TO STEAL, BAFFLING EXPERTS',
        'Most loyal thief "an embarrassment to the profession".',
        N[loyal.idx] + ' protected friends ' + numWord(S[loyal.idx].helps) + ' times and stole from nobody. ' +
        (S[loyal.idx].helpsTriggered ? 'Thanks to ' + N[loyal.idx] + ', ' + numWord(S[loyal.idx].helpsTriggered) + (S[loyal.idx].helpsTriggered === 1 ? ' robbery' : ' robberies') + ' failed. ' : '') +
        'The Thieves\' Guild is reviewing ' + C[loyal.idx].pr.pos + ' membership.',
        [loyal.idx]);
    }
    if (E.alliances.length) {
      var al = E.alliances[0];
      story(70, up(N[al.a]) + ' AND ' + up(N[al.b]) + ' FORM ALLIANCE; NOBODY KNOWS WHY',
        'Unexpected alliance "disgustingly wholesome".',
        'During ' + hname(al.round) + ', ' + N[al.a] + ' and ' + N[al.b] + ' protected each other at the same time. Both deny it. Both are lying, which is at least on brand.',
        [al.a, al.b]);
    }
    var tgt = argmax(S, function (s) { return s.targeted; });
    if (tgt.idx >= 0 && tgt.val >= 3) {
      story(72, up(N[tgt.idx]) + " NAMED CROOKHAVEN'S MOST POPULAR ROBBERY DESTINATION",
        'Targeted ' + numWord(tgt.val) + ' times in one night.',
        'Tourist guides now list ' + N[tgt.idx] + '\'s purse as a "must-visit". ' + N[tgt.idx] + ' has lost ' + S[tgt.idx].goldLost + ' gold and all faith in friendship.',
        [tgt.idx]);
    }
    var anySuccess = S.some(function (s) { return s.success > 0; });
    if (!anySuccess) {
      story(60, 'NOTHING STOLEN ALL NIGHT. POLICE CONFUSED, SLIGHTLY INSULTED',
        'Perfectly uneventful heist "a first", sources say.',
        'Four of Crookhaven\'s most notorious thieves spent an entire evening together and nobody lost a single coin. The constabulary suspects a trick.',
        [0, 1, 2, 3]);
    }
    var win = argmax(m.scores, function (s) { return s; });
    var winners = [0, 1, 2, 3].filter(function (i) { return m.scores[i] === win.val; });
    story(50, winners.length > 1 ? up(listNames(winners.map(function (w) { return N[w]; }))) + ' SPLIT THE NIGHT' : up(N[win.idx]) + ' WALKS HOME WITH ' + win.val + ' GOLD',
      winners.length > 1 ? 'A tie. Everyone involved is furious.' : '"' + C[win.idx].quote + '"',
      winners.length > 1 ? listNames(winners.map(function (w) { return N[w]; })) + ' finished level on ' + win.val + ' gold. They have agreed to share the victory, and absolutely nothing else.'
        : N[win.idx] + ' left the tavern with the heaviest purse in the crew. Friends describe ' + C[win.idx].pr.obj + ' as "suspicious" and "buying the next round, hopefully".',
      winners);

    stories.sort(function (a, b) { return b.pri - a.pri; });
    var titles = matchTitles(stats, m.scores);
    var classifieds = [
      'LOST: trust. Last seen at the tavern. If found, do not return; it will only be stolen.',
      'FOR SALE: one guard dog, slightly used, never guarded anything. Ask for Brick.',
      'WANTED: honest locksmith. Must not be honest. Must be a locksmith.',
      'NOTICE: The Crookhaven Lost & Found has been stolen. Again.',
      'SEEKING: friends who will not rob me. Willing to pay. Will probably be robbed.',
      'GETAWAY CART for hire. Obeys all traffic laws. Ask for Nibbles. Slowly.'
    ];
    return {
      edition: m.edition || (hash32(m.gameId) % 900 + 100),
      lead: stories[0],
      secondary: stories.slice(1, 3),
      titles: titles,
      winners: winners,
      blotter: heists.map(function (h) { return h.blotter; }),
      heistHeadlines: heists.map(function (h) { return h.headline; }),
      classified: pick(classifieds, key + 'cl'),
      weather: pick(['Cloudy with a chance of betrayal.', 'Light drizzle of suspicion.', 'Clear skies. Unclear motives.', 'Fog. Perfect for crime.'], key + 'wx'),
      stats: S
    };
  }

  /* Long-term criminal record titles from persistent profile stats. */
  function profileTitles(p) {
    var t = [];
    var rounds = p.rounds || 0, total = (p.steals || 0) + (p.helps || 0) + (p.guards || 0);
    if ((p.matches || 0) >= 5) t.push('The Usual Suspect');
    if (total >= 3 && (p.helps || 0) * 5 >= total * 3) t.push("Everybody's Friend");
    if ((p.successfulThefts || 0) >= 5) t.push('Serial Backstabber');
    if ((p.gold || 0) >= 300) t.push('Financial Menace');
    if ((p.failedThefts || 0) >= 3 && p.failedThefts > (p.successfulThefts || 0)) t.push('Terrible at Crime');
    if (rounds >= 6 && !(p.steals > 0)) t.push('Suspiciously Honorable');
    if ((p.forfeits || 0) >= 2) t.push('The Unreliable');
    if ((p.betrayed || 0) >= 4) t.push('Professional Victim');
    if ((p.wins || 0) >= 3) t.push('Kingpin');
    if (!t.length) t.push(rounds ? 'Promising Delinquent' : 'Fresh Face');
    return t;
  }

  return {
    hash32: hash32, CHARACTERS: CHARACTERS, CHAR_BY_ID: CHAR_BY_ID, HEISTS: HEISTS, HEIST_BY_ID: HEIST_BY_ID,
    MESSAGES: MESSAGES, REACTIONS: REACTIONS, ACTION_TEXT: ACTION_TEXT, heistForRound: heistForRound,
    roundCommentary: roundCommentary, matchStats: matchStats, matchTitles: matchTitles, newspaper: newspaper,
    profileTitles: profileTitles, listNames: listNames, numWord: numWord
  };
});
