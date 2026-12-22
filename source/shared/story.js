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
      role: 'The Self-Appointed Leader', quote: "I prefer the term 'leadership fee'.",
      blurb: 'Drew the map, lost the map, took credit for the map. Has prepared a short speech on why he deserves the biggest share.',
      lines: { steal: 'Leadership fee, collected.', fail: 'That was a trust exercise. You passed.', robbed: 'I am the one who robs people!', help: 'Consider it an investment in me.', guard: 'Nobody touches the cloak. Or the gold.' } },
    { id: 'brick', name: 'Brick', species: 'Badger', pr: he,
      role: 'The Shield', quote: 'Nobody gets left behind. Again.',
      blurb: 'Carried the entire party out of the dungeon. Twice. Writes sad poems about it in a very small notebook.',
      lines: { steal: 'Sorry. I will write you a poem.', fail: 'I was... just hugging the purse.', robbed: 'This is going in the notebook.', help: 'Behind the shield. Now.', guard: 'Big shield. Small purse. Safe.' } },
    { id: 'mags', name: 'Mags', species: 'Magpie', pr: she,
      role: 'The Bard', quote: 'Oh, was that yours? I wrote a song about it.',
      blurb: 'Sings ballads of the party\'s heroism, mostly about herself. Appraises treasure by putting it in her pocket.',
      lines: { steal: 'Ooh. Shiny. That\'s verse two.', fail: 'I was only admiring it! Musically!', robbed: 'Who took my shinies?! That rhymes with nothing!', help: 'Nobody pecks my friends but me.', guard: 'Mine. All mine. It\'s in the chorus.' } },
    { id: 'pip', name: 'Pip', species: 'Mouse', pr: they,
      role: 'The Wizard (Third Year, Unfinished)', quote: 'Statistically, this is a terrible idea.',
      blurb: 'Knows forty-seven spells and has successfully cast two. Has a contingency plan for everything except success.',
      lines: { steal: 'Plan Q worked. Unbelievable.', fail: 'Plan R, then.', robbed: 'This was in none of my scrolls.', help: 'I calculated you would need a ward.', guard: 'Warded. Triple-warded. Quadruple.' } },
    { id: 'velvet', name: 'Velvet', species: 'Cat', pr: she,
      role: 'The Enchantress', quote: 'Darling, trust is such an expensive habit.',
      blurb: 'Charmed a dragon into a nap and its hoard into her purse. Secretly hopes someone will charm her back.',
      lines: { steal: 'Darling, you looked so trusting.', fail: 'How rude of you to be prepared.', robbed: 'From ME? How vulgar.', help: 'See? I can be lovely.', guard: 'Paws off the pearls, darling.' } },
    { id: 'boom', name: 'Boom', species: 'Toad', pr: he,
      role: 'The Alchemist', quote: "Good news! There's no longer a door.",
      blurb: 'Opened every locked door in the dungeon, and several walls. Eyebrows sold separately.',
      lines: { steal: 'Good news! Your purse is lighter!', fail: 'Huh. It did not go boom.', robbed: 'Bad news! It was me who got robbed!', help: 'I am your door now. A big door.', guard: 'I rigged my purse. Kidding. Mostly.' } },
    { id: 'nibbles', name: 'Nibbles', species: 'Rabbit', pr: they,
      role: 'The Cleric', quote: "We're adventurers, not animals.",
      blurb: 'Heals anyone who asks, follows every rule in the Holy Handbook, and invoices for bandages.',
      lines: { steal: 'Robbed you, strictly by the book.', fail: 'The Handbook forbids it, apparently.', robbed: 'Please file a complaint with the temple.', help: 'Bless you. That will be two gold.', guard: 'Sanctuary. Page twelve.' } },
    { id: 'squeak', name: 'Squeak', species: 'Rat', pr: he,
      role: 'The Quartermaster', quote: "You didn't read the small print. Nobody does.",
      blurb: 'Wrote the party contract. Nobody read it. He read it twelve times, especially the part about shares.',
      lines: { steal: 'Clause nine. Look it up.', fail: 'Someone read the contract. Unprecedented.', robbed: 'This violates at least four clauses!', help: 'Psst. You are covered. Clause two.', guard: 'Inventory locked. Ledger balanced.' } }
  ];
  var CHAR_BY_ID = {};
  CHARACTERS.forEach(function (c) { CHAR_BY_ID[c.id] = c; });

  /* The treasures dragged out of the dungeon. One is divided per round. Cosmetic only. */
  var HEISTS = [
    { id: 'crown', title: 'Crown of the Unqualified King', treasure: 'a slightly dented crown', img: 'loot/crown.webp',
      intro: 'Taken from a king who was, by every account, not qualified. It does not fit anyone. Everyone wants to try it on. The fence pays in gold, and the gold is on the table.',
      flourish: 'sparks', stamp: 'ALL HAIL!',
      headline: "CROWN OF UNQUALIFIED KING SPLIT FOUR WAYS; KING 'STILL NOT QUALIFIED'",
      blotter: 'Lost: one crown, dented, price tag still attached. King says he will "just wear a hat".' },
    { id: 'dagger', title: 'The Honest Dagger', treasure: 'a dagger that cannot lie', img: 'loot/dagger.webp',
      intro: 'A dagger that has never once stabbed anyone in the back. It is waiting for the right moment. It may be tonight.',
      flourish: 'sparks', stamp: 'SHINK!',
      headline: "HONEST DAGGER SEES THINGS IT CANNOT UNSEE",
      blotter: 'Found: one dagger, honest. Has opinions about everyone at the table. Will not say them aloud.' },
    { id: 'goblet', title: 'Goblet of Poor Decisions', treasure: 'a goblet of poor decisions', img: 'loot/goblet.webp',
      intro: 'One sip and you will make a poor decision. Nobody has sipped it. Somehow everyone is about to make one anyway.',
      flourish: 'bubbles', stamp: 'GLUG!',
      headline: "GOBLET OF POOR DECISIONS UNTOUCHED; POOR DECISIONS MADE REGARDLESS",
      blotter: 'Missing: one goblet, fizzing. Do not drink. Do not sniff. Do not make eye contact.' },
    { id: 'boots', title: 'Boots of Questionable Escape', treasure: 'a pair of boots that disagree', img: 'loot/boots.webp',
      intro: 'They grant incredible speed, in two different directions at once. Brick wore them in the dungeon. Brick is still dizzy.',
      flourish: 'feathers', stamp: 'WHOOSH!',
      headline: "BOOTS OF QUESTIONABLE ESCAPE FLEE TAVERN; LEFT BOOT RETURNS, RIGHT BOOT 'NEEDS SPACE'",
      blotter: 'Wanted: whoever taught the boots to argue. They will not stop.' },
    { id: 'rock', title: 'An Inexplicably Valuable Rock', treasure: 'an inexplicably valuable rock', img: 'loot/rock.webp',
      intro: 'It was guarded by three trolls and a riddle. It is a rock. The appraiser fainted. Nobody knows why it is worth so much, and nobody is going to ask.',
      flourish: 'sparks', stamp: 'ROCK!',
      headline: "ROCK REMAINS VALUABLE; EXPERTS 'DO NOT WANT TO TALK ABOUT IT'",
      blotter: 'Lost: one rock. Grey. Lumpy. Priceless. If found, please do not explain it.' },
    { id: 'bread', title: 'The Last Loaf of Dungeon Bread', treasure: 'the last loaf of dungeon bread', img: 'loot/bread.webp',
      intro: 'Baked before the dungeon was built. Slightly mossy. It glows. The party survived on it for nine days, and now it is worth a fortune. Do not eat the profits.',
      flourish: 'crumbs', stamp: 'CRUNCH!',
      headline: "LAST LOAF OF DUNGEON BREAD SOLD; ADVENTURERS 'STILL HUNGRY, NOW RICH'",
      blotter: 'Missing: one loaf, ancient, sacred, a bit green. Last seen rising.' },
    { id: 'hourglass', title: 'The Six-Second Hourglass', treasure: 'an hourglass that loops forever', img: 'loot/hourglass.webp',
      intro: 'It runs for exactly six seconds, flips itself, and starts again. Forever. Watching it is strangely hard to stop.',
      flourish: 'sparks', stamp: 'LOOP!',
      headline: "SIX-SECOND HOURGLASS DIVIDED; PARTY 'WATCHED IT FOR THREE HOURS'",
      blotter: 'Found: one hourglass. Six seconds. Then six seconds. Then six seconds. Then' },
    { id: 'sword', title: 'A Very Small Sword', treasure: 'a very small sword', img: 'loot/sword.webp',
      intro: 'Forged by the greatest smith of the age, for reasons she took to her grave, at the size of a fork. It is legendary. It is tiny. It is extremely sharp.',
      flourish: 'sparks', stamp: 'TINK!',
      headline: "LEGENDARY TINY SWORD CHANGES HANDS; HANDS 'FINE, MOSTLY'",
      blotter: 'Lost: one sword, legendary, fork-sized. Please check your soup.' }
  ];
  /* Very occasionally, the last thing on the table is something nobody can put a price on. */
  var ROSE = { id: 'rose', title: 'The Everbloom Rose', treasure: 'a rose that never wilts', img: 'loot/rose.webp',
    intro: 'At the very bottom of the dungeon, in a room nobody remembers entering, a single rose was growing out of solid stone. It has never wilted. They say it never will, as long as the ones who share it keep their word.',
    flourish: 'petals', stamp: 'PRICELESS',
    headline: "PARTY SPLITS ROSE THAT NEVER WILTS; SEVERAL PROMISES DO",
    blotter: 'Found: one rose, grown in stone, still blooming. Please water with honesty.' };
  var HEIST_BY_ID = {};
  HEISTS.forEach(function (h) { HEIST_BY_ID[h.id] = h; });
  HEIST_BY_ID.rose = ROSE;

  /** Cosmetic only: deterministic treasure order for a game. About one night in ten ends with the rose. */
  function heistForRound(gameId, round, rounds) {
    if (round === (rounds || 3) && hash32(gameId + '#rose') % 10 === 0) return ROSE;
    var order = HEISTS.map(function (h, i) { return { i: i, k: hash32(gameId + '#' + h.id) }; })
      .sort(function (a, b) { return a.k - b.k || a.i - b.i; });
    return HEISTS[order[(round - 1) % order.length].i];
  }

  var MESSAGES = [
    { text: 'Trust me.', friendly: true },
    { text: "I've got your back.", friendly: true },
    { text: "Let's split it fairly.", friendly: true },
    { text: 'We survived that dungeon together, right?', friendly: true },
    { text: "Don't even think about it.", threat: true },
    { text: 'I remember what you did.', threat: true },
    { text: 'Nothing personal.', ominous: true },
    { text: 'Absolutely suspicious.', accuse: true },
    { text: 'Pact? We protect each other.', friendly: true, pactOffer: true },
    { text: 'Deal. Shake on it.', friendly: true, pactAccept: true },
    { text: 'No deal.', decline: true }
  ];
  var PACT_OFFER = 8, PACT_ACCEPT = 9, PACT_DECLINE = 10;

  /** Pacts = an offer from A to B followed by B's acceptance sent to A. Public, from chat only. */
  function pactsFromMessages(messages) {
    var offers = {}, pacts = [], seen = {};
    (messages || []).forEach(function (m) {
      if (m.msg === PACT_OFFER && m.to >= 0) offers[m.seat + '>' + m.to] = true;
      if (m.msg === PACT_ACCEPT && m.to >= 0 && offers[m.to + '>' + m.seat]) {
        var a = Math.min(m.seat, m.to), b = Math.max(m.seat, m.to);
        if (!seen[a + '-' + b]) { seen[a + '-' + b] = 1; pacts.push({ a: a, b: b }); }
      }
      if (m.msg === PACT_DECLINE && m.to >= 0) delete offers[m.to + '>' + m.seat];
    });
    return pacts;
  }
  /** Offers made to `seat` that are still waiting for an answer. */
  function pendingOffers(messages, seat) {
    var open = {};
    (messages || []).forEach(function (m) {
      if (m.msg === PACT_OFFER && m.to === seat) open[m.seat] = true;
      if ((m.msg === PACT_ACCEPT || m.msg === PACT_DECLINE) && m.seat === seat && m.to >= 0) delete open[m.to];
    });
    return Object.keys(open).map(Number);
  }

  var REACTIONS = [
    { id: 'laugh', label: 'Laugh', word: 'HA!', expr: 'happy' },
    { id: 'gasp', label: 'Gasp', word: 'GASP!', expr: 'shocked' },
    { id: 'glare', label: 'Glare', word: 'Hmph.', expr: 'angry' },
    { id: 'smug', label: 'Smirk', word: 'Heh.', expr: 'smug' },
    { id: 'sob', label: 'Sob', word: 'Sob...', expr: 'sad' }
  ];

  var ACTION_TEXT = {
    HELP: { label: 'Help', verb: 'protects', short: 'Cover a friend\'s share. Mutual help pays both.',
      detail: 'Blocks every theft aimed at them. If someone tries, you earn {reward} gold plus their fine. If they protect you back, you both get +{pact}.' },
    STEAL: { label: 'Steal', verb: 'robs', short: 'Pocket a friend\'s share. Get caught, pay a fine.',
      detail: 'Take up to {steal} gold from them. If they guard or someone protects them, you are caught and pay a {fine}-gold fine.' },
    GUARD: { label: 'Guard', verb: 'guards', short: 'Sit on your share. Fine any thief.',
      detail: 'Blocks every theft aimed at you, and every thief caught pays you a {fine}-gold fine.' }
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
      out.boring = true;
      add('boring', [0, 1, 2, 3], pick([
        'Everyone sat on their share. The most boring treasure split in recorded history.',
        'Four adventurers, four locked purses. The treasure, at least, had fun.',
        'Nobody trusted anybody. Correctly, as it turns out. Nothing happened.'
      ], key + 'boring'), 100);
    }

    var helpOf = function (x) { return d[x].action === 'HELP' ? d[x].target : -1; };
    var pactPairs = {};
    pactsFromMessages(res.messages).forEach(function (p) {
      pactPairs[p.a + '-' + p.b] = 1;
      var ab = stealIdx(p.a, p.b), ba = stealIdx(p.b, p.a);
      var aKept = helpOf(p.a) === p.b, bKept = helpOf(p.b) === p.a;
      if (aKept && bKept) {
        add('pact-kept', [p.a, p.b], N[p.a] + ' and ' + N[p.b] + ' shook on a pact and both actually kept it. Honor among thieves: +' + ((res.mutual && res.mutual[0] && res.mutual[0].bonus) || 0) + ' each.', 92);
      } else if (ab >= 0 || ba >= 0) {
        var tr = ab >= 0 ? p.a : p.b, vi = ab >= 0 ? p.b : p.a, si = ab >= 0 ? ab : ba;
        used[si] = true;
        add('pact-broken', [tr, vi], N[tr] + " shook " + N[vi] + "'s paw, then used the same paw to pick " + N[vi] + "'s pocket." +
          (res.steals[si].success ? '' : ' It did not even work.'), 99);
      } else if (aKept || bKept) {
        var k = aKept ? p.a : p.b, o = aKept ? p.b : p.a;
        add('pact-ignored', [k, o], N[k] + ' kept the pact. ' + N[o] + ' spent the split doing something else entirely.', 89);
      } else {
        add('pact-forgot', [p.a, p.b], N[p.a] + ' and ' + N[p.b] + ' made a solemn pact. Neither of them remembered it.', 72);
      }
    });
    (res.mutual || []).forEach(function (m) {
      if (pactPairs[m.a + '-' + m.b]) return;
      add('alliance', [m.a, m.b], N[m.a] + ' and ' + N[m.b] + ' protected each other without a word. Honor among thieves: +' + m.bonus + ' each.', 86);
    });

    // Betrayal: helper protected X while X robbed the helper.
    res.helps.forEach(function (h) {
      var si = stealIdx(h.ally, h.helper);
      if (si >= 0 && !used[si]) {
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
          add('dogpile', [t], listNames(names) + (names.length === 2 ? ' both robbed ' : ' all robbed ') + N[t] + ' at once. ' + N[t] + ' is now mostly pockets.', 85);
        } else {
          add('dogpile', [t], numWord(on.length).replace(/^./, function (c) { return c.toUpperCase(); }) + ' thieves descended on ' + N[t] + '. ' +
            (on[0].blockedBy === 'GUARD' ? N[t] + ' was guarding, and collected fines from all of them.' : N[t] + ' had a bodyguard. Awkward.'), 85);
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
          add('revenge', [s.thief, s.target], 'Revenge! ' + N[s.thief] + ' remembered what ' + N[s.target] + ' did last split, and took ' + s.amount + ' gold back.', 87);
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
          N[s.target] + ' trusted the party. ' + N[s.thief] + ' trusted ' + N[s.target] + "'s purse even more. " + s.amount + ' gold.'
        ], key + 'st' + i), 60);
      } else if (s.blockedBy === 'GUARD') {
        add('blocked', [s.thief, s.target], (s.fine ? pick([
          N[s.thief] + ' was caught red-handed in ' + N[s.target] + "'s purse and paid " + s.fine + ' gold to make it go away.',
          N[s.thief] + ' reached for ' + N[s.target] + "'s purse. " + N[s.target] + ' was guarding it, and charged ' + s.fine + ' gold for the lesson.'
        ], key + 'bg' + i) : pick([
          N[s.thief] + ' attempted a robbery and found nothing but disappointment.',
          N[s.thief] + ' reached for ' + N[s.target] + "'s purse. " + N[s.target] + ' was guarding it like a dragon. A real one. They met one earlier.'
        ], key + 'bg' + i)), 65);
      } else {
        var hs = listNames(s.helpers.map(function (h) { return N[h]; }));
        add('saved', [s.thief, s.target].concat(s.helpers), N[s.thief] + ' went for ' + N[s.target] + '. ' + hs + ' slapped the paw away' +
          (s.fine ? ' and fined ' + N[s.thief] + ' ' + s.fine + ' gold.' : '.'), 70);
      }
    });

    // Help that was never needed.
    res.helps.forEach(function (h) {
      var betrayed = res.steals.some(function (x) { return x.thief === h.ally && x.target === h.helper; });
      if (!h.triggered && !betrayed) add('lonely', [h.helper, h.ally], pick([
        N[h.helper] + " watched " + N[h.ally] + "'s back all night. Nobody came. A lovely, wasted gesture.",
        N[h.helper] + ' stood watch over ' + N[h.ally] + '. The only thing that tried anything was a moth.'
      ], key + 'lh' + h.helper), 30);
    });

    d.forEach(function (x, i) {
      if (x.status === 'FORFEIT') add('forfeit', [i], N[i] + ' never opened their envelope and forfeits this share.', 80);
      if (x.status === 'ABSENT') add('absent', [i], N[i] + ' never made a decision. Their purse stayed, unguarded and unbanked.', 80);
    });

    if (!res.steals.length && !out.some(function (o) { return o.kind === 'boring'; })) {
      add('calm', [], pick([
        'Nobody stole a single coin. The tavern keeper is deeply suspicious.',
        'Not one theft. Somewhere, a goblin mentor weeps.'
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
        victimsTried: {}, victimsHit: {}, bonus: 0, pactsKept: 0, pactsBroken: 0, finesPaid: 0, finesWon: 0, robbedBy: [0, 0, 0, 0] };
    });
    var events = { betrayals: [], mutual: [], dogpiles: [], revenge: [], alliances: [], pactsBroken: [], pactsKept: [] };
    history.forEach(function (res, ri) {
      res.decisions.forEach(function (d, i) {
        if (d.status !== 'REVEALED') st[i].forfeits++;
        if (d.action === 'HELP') st[i].helps++;
        if (d.action === 'GUARD') st[i].guards++;
      });
      res.steals.forEach(function (s) {
        var a = st[s.thief], v = st[s.target];
        a.attempts++; v.targeted++; a.victimsTried[s.target] = 1;
        if (s.success) { a.success++; a.goldStolen += s.amount; v.robbed++; v.goldLost += s.amount; a.victimsHit[s.target] = 1; v.robbedBy[s.thief] += s.amount; }
        else a.failed++;
        if (s.fine) { a.finesPaid += s.fine; }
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
      (res.fineIn || []).forEach(function (f, i) { st[i].finesWon += f; });
      pactsFromMessages(res.messages).forEach(function (p) {
        var da = res.decisions[p.a], db = res.decisions[p.b];
        var aKept = da.action === 'HELP' && da.target === p.b, bKept = db.action === 'HELP' && db.target === p.a;
        if (aKept && bKept) { st[p.a].pactsKept++; st[p.b].pactsKept++; events.pactsKept.push({ round: ri, a: p.a, b: p.b }); }
        else {
          [[p.a, p.b, aKept], [p.b, p.a, bKept]].forEach(function (x) {
            if (x[2]) return;
            st[x[0]].pactsBroken++;
            var robbed = res.steals.some(function (s) { return s.thief === x[0] && s.target === x[1]; });
            events.pactsBroken.push({ round: ri, traitor: x[0], victim: x[1], robbed: robbed });
          });
        }
      });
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
      if (s.pactsBroken >= 1 && s.success >= 1) return 'Oathbreaker';
      if (s.pactsKept >= 2) return 'True to the Paw';
      if (s.betrayals >= 1) return 'Serial Backstabber';
      if (scores[i] === top && s.success >= 2) return 'Financial Menace';
      if (s.failed >= 2 && s.success === 0) return 'Terrible at Treachery';
      if (s.robbed >= 2) return 'Professional Victim';
      if (s.helps >= 2 && s.attempts === 0) return "Everybody's Friend";
      if (s.attempts === 0) return 'Suspiciously Honorable';
      if (scores[i] === top) return 'Hero of the Hour';
      return 'The Usual Suspect';
    });
  }

  /**
   * Build The Daily Vine. Returns plain data; the client renders it.
   * @param m { history, scores, names, chars, gameId, edition }
   */
  function newspaper(m) {
    var N = m.names, C = m.chars.map(function (id) { return CHAR_BY_ID[id] || CHARACTERS[0]; });
    var stats = matchStats(m.history), S = stats.seats, E = stats.events, key = m.gameId + ':news';
    var heists = m.history.map(function (r, i) { return heistForRound(m.gameId, i + 1, m.history.length); });
    var stories = [];
    function story(pri, headline, deck, body, seats) { stories.push({ pri: pri, headline: headline, deck: deck, body: body, seats: seats || [] }); }
    function up(s) { return s.toUpperCase(); }
    function hname(ri) { return heists[ri] ? 'the split of ' + heists[ri].title : 'the split'; }

    var pb = E.pactsBroken.filter(function (x) { return x.robbed; })[0] || E.pactsBroken[0];
    if (pb) {
      story(pb.robbed ? 102 : 84, up(N[pb.traitor]) + ' BREAKS SACRED PAW-SHAKE; ' + up(N[pb.victim]) + " 'NOT EVEN SURPRISED'",
        pb.robbed ? 'Pact signed, sealed and immediately robbed.' : 'Pact "slipped my mind", claims ' + N[pb.traitor] + '.',
        'Before ' + hname(pb.round) + ', ' + N[pb.traitor] + ' and ' + N[pb.victim] + ' publicly shook on a pact to protect each other. ' +
        (pb.robbed ? N[pb.traitor] + ' then robbed ' + N[pb.victim] + ' at the first opportunity. ' : N[pb.traitor] + ' then did not protect anyone named ' + N[pb.victim] + '. ') +
        'Witnesses describe the handshake as "firm" and "completely meaningless". ' + C[pb.traitor].pr.Sub + ' said only: "' + C[pb.traitor].quote + '"',
        [pb.traitor, pb.victim]);
    }
    if (E.pactsKept.length) {
      var pk = E.pactsKept[0];
      story(76, 'HONOR AMONG THIEVES FOUND, BRIEFLY',
        N[pk.a] + ' and ' + N[pk.b] + ' "kept their word", experts baffled.',
        'In scenes rarely seen in any tavern, ' + N[pk.a] + ' and ' + N[pk.b] + ' made a pact during ' + hname(pk.round) + ' and then actually honored it. Both walked away richer. The Adventurers\' Guild has called an emergency meeting.',
        [pk.a, pk.b]);
    }
    var freshBetrayals = E.betrayals.filter(function (x) { return !(pb && pb.robbed && pb.round === x.round && pb.traitor === x.traitor && pb.victim === x.helper); });
    if (freshBetrayals.length) {
      var b = freshBetrayals[0], tr = C[b.traitor];
      story(100, up(tr.species) + ' BITES THE PAW THAT PROTECTED IT',
        'Friendship "complicated", say sources.',
        'During ' + hname(b.round) + ', ' + N[b.helper] + ' spent the evening protecting ' + N[b.traitor] + '. ' + N[b.traitor] +
        ' spent the same evening trying to rob ' + N[b.helper] + '. Asked to comment, ' + N[b.traitor] + ' said "' + tr.quote + '" and left through a window.',
        [b.traitor, b.helper]);
    }
    var bigPile = E.dogpiles.filter(function (d) { return d.thieves.length >= 3; })[0] || E.dogpiles[0];
    if (bigPile) {
      var v = N[bigPile.target];
      story(bigPile.thieves.length >= 3 ? 97 : 80,
        bigPile.thieves.length >= 3 ? 'ENTIRE PARTY ROBS ' + up(v) + "; CALLS IT 'TEAM BUILDING'" : up(listNames(bigPile.thieves.map(function (t) { return N[t]; }))) + ' TEAM UP ON ' + up(v),
        bigPile.success ? v + ' described as "mostly pockets now".' : 'Plan foiled; ' + v + ' "had a feeling".',
        'In what experts are calling "a bit much", ' + listNames(bigPile.thieves.map(function (t) { return N[t]; })) + (bigPile.thieves.length === 2 ? ' both targeted ' : ' all targeted ') + v + ' during ' + hname(bigPile.round) + '. ' +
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
        'Least successful adventurer since the one who fell in the first pit.',
        'Every time ' + N[flop.idx] + ' reached for a purse, a shield was waiting. "' + C[flop.idx].lines.fail + '" ' + N[flop.idx] + ' told reporters, unconvincingly.',
        [flop.idx]);
    }
    var loyal = argmax(S, function (s) { return s.attempts === 0 ? s.helps * 10 + s.helpsTriggered : -1; });
    if (loyal.idx >= 0 && S[loyal.idx].helps >= 2) {
      story(75, up(N[loyal.idx]) + ' THE ' + up(C[loyal.idx].species) + ' REFUSES TO STEAL, BAFFLING THE PARTY',
        'Most loyal adventurer "an embarrassment to the profession".',
        N[loyal.idx] + ' protected friends ' + numWord(S[loyal.idx].helps) + ' times and stole from nobody. ' +
        (S[loyal.idx].helpsTriggered ? 'Thanks to ' + N[loyal.idx] + ', ' + numWord(S[loyal.idx].helpsTriggered) + (S[loyal.idx].helpsTriggered === 1 ? ' robbery' : ' robberies') + ' failed. ' : '') +
        'The Adventurers\' Guild is reviewing ' + C[loyal.idx].pr.pos + ' membership.',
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
      story(72, up(N[tgt.idx]) + " NAMED TAVERN'S MOST POPULAR ROBBERY DESTINATION",
        'Targeted ' + numWord(tgt.val) + ' times in one night.',
        'Dungeon guides now list ' + N[tgt.idx] + '\'s purse as a "must-visit". ' + N[tgt.idx] + ' has lost ' + S[tgt.idx].goldLost + ' gold and all faith in friendship.',
        [tgt.idx]);
    }
    var anySuccess = S.some(function (s) { return s.success > 0; });
    if (!anySuccess) {
      story(60, 'NOTHING STOLEN ALL NIGHT. TAVERN KEEPER CONFUSED, SLIGHTLY INSULTED',
        'Perfectly fair split "a first", sources say.',
        'Four of the realm\'s most questionable adventurers divided an entire dungeon\'s treasure and nobody lost a single coin. The bard is already writing a song nobody will believe.',
        [0, 1, 2, 3]);
    }
    var win = argmax(m.scores, function (s) { return s; });
    var winners = [0, 1, 2, 3].filter(function (i) { return m.scores[i] === win.val; });
    story(50, winners.length > 1 ? up(listNames(winners.map(function (w) { return N[w]; }))) + ' SPLIT THE NIGHT' : up(N[win.idx]) + ' WALKS HOME WITH ' + win.val + ' GOLD',
      winners.length > 1 ? 'A tie. Everyone involved is furious.' : '"' + C[win.idx].quote + '"',
      winners.length > 1 ? listNames(winners.map(function (w) { return N[w]; })) + ' finished level on ' + win.val + ' gold. They have agreed to share the victory, and absolutely nothing else.'
        : N[win.idx] + ' left the tavern with the heaviest purse in the party. Friends describe ' + C[win.idx].pr.obj + ' as "suspicious" and "buying the next round, hopefully".',
      winners);

    stories.sort(function (a, b) { return b.pri - a.pri; });
    var titles = matchTitles(stats, m.scores);
    var classifieds = [
      'LOST: trust. Last seen at the tavern. If found, do not return; it will only be stolen.',
      'FOR HIRE: one shield, slightly used, mostly hugged. Ask for Brick.',
      'WANTED: honest dungeon guide. Must not be honest. Must know the dungeon.',
      'NOTICE: The Crooked Spoon Lost & Found has been stolen. Again.',
      'SEEKING: party members who will not rob me. Willing to pay. Will probably be robbed.',
      'BANDAGES for sale, blessed, per the Handbook. Two gold each. Ask Nibbles.',
      'FOUND: one bag, for adventurers. Contents: eight things. Owner, please describe them.',
      'LOST: one hourglass. Still running. Still running. Still running.'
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
      weather: pick(['Snow, with a chance of betrayal.', 'Light flurries of suspicion.', 'Clear skies. Unclear motives.', 'Fog over the dungeon. Perfect for lying.'], key + 'wx'),
      stats: S
    };
  }

  /*
   * An adventurer's bag: eight lines, one per slot, earned from what this player actually did tonight.
   * Weapon, chest, head, waist, foot, hand, neck, ring. Deterministic.
   */
  function adventurerBag(stats, seat, gameId, won) {
    var s = stats.seats[seat], k = gameId + ':bag:' + seat;
    function p(list, slot) { return pick(list, k + slot); }
    var weapon = s.pactsBroken ? 'The Honest Dagger' : s.betrayals ? p(['Dagger of Backs', 'A Knife, Recently Used'], 'w')
      : s.success >= 2 ? p(['Grim Shortsword of Pockets', 'Very Small Sword'], 'w') : s.attempts && !s.success ? 'Blunt Butter Knife' : p(['Wand of Good Intentions', 'Walking Stick', 'Quarterstaff of Patience'], 'w');
    var chest = s.helps >= 2 ? 'Divine Robe' : s.robbed >= 2 ? 'Robe of Many Pockets, Empty' : p(['Leather Armor', 'Ornate Chestplate of Excuses', 'Linen Shirt, Lightly Singed'], 'c');
    var head = won ? 'Crown of the Unqualified King' : s.forfeits ? 'Hood of Forgetting' : p(['Dented Helm', 'Feathered Cap', 'Wizard Hat, Borrowed'], 'h');
    var waist = s.goldStolen >= 15 ? 'Heavy Belt of Other People\'s Gold' : s.finesPaid ? 'Belt of Fines Paid' : p(['Sash', 'Rope Belt', 'Hide Belt of Holding On'], 'wa');
    var foot = s.attempts >= 2 && s.failed >= 1 ? 'Boots of Questionable Escape' : p(['Divine Slippers', 'Muddy Boots', 'Greaves of the Long Walk Home'], 'f');
    var hand = s.guardsBlocked ? 'Gauntlets of Saying No' : s.success ? 'Sticky Gloves' : p(['Gloves', 'Silk Gloves of Gentle Waving', 'Wool Mittens'], 'ha');
    var neck = s.pactsKept ? 'Amulet of a Promise Kept' : s.pactsBroken ? 'Pendant of a Promise, Cracked' : p(['Pendant', 'Amulet of Mild Suspicion', 'Locket With Nobody Inside'], 'n');
    var ring = s.helpsTriggered ? 'Ring of the Bodyguard' : p(['Gold Ring', 'Ring of Six Seconds', 'Titanium Ring', 'An Inexplicably Valuable Rock (on a ring)'], 'r');
    return { number: hash32(k) % 7777 + 1, lines: [weapon, chest, head, waist, foot, hand, neck, ring] };
  }

  /* Long-term criminal record titles from persistent profile stats. */
  function profileTitles(p) {
    var t = [];
    var rounds = p.rounds || 0, total = (p.steals || 0) + (p.helps || 0) + (p.guards || 0);
    if ((p.matches || 0) >= 5) t.push('The Usual Suspect');
    if (total >= 3 && (p.helps || 0) * 5 >= total * 3) t.push("Everybody's Friend");
    if ((p.successfulThefts || 0) >= 5) t.push('Serial Backstabber');
    if ((p.gold || 0) >= 300) t.push('Financial Menace');
    if ((p.failedThefts || 0) >= 3 && p.failedThefts > (p.successfulThefts || 0)) t.push('Terrible at Treachery');
    if (rounds >= 6 && !(p.steals > 0)) t.push('Suspiciously Honorable');
    if ((p.forfeits || 0) >= 2) t.push('The Unreliable');
    if ((p.betrayed || 0) >= 4) t.push('Professional Victim');
    if ((p.wins || 0) >= 3) t.push('Legend of the Tavern');
    if ((p.pactsBroken || 0) >= 2) t.push('Oathbreaker');
    if ((p.pactsKept || 0) >= 3) t.push('True to the Paw');
    if (!t.length) t.push(rounds ? 'Promising Scoundrel' : 'Fresh Recruit');
    return t;
  }

  return {
    hash32: hash32, CHARACTERS: CHARACTERS, CHAR_BY_ID: CHAR_BY_ID, HEISTS: HEISTS, HEIST_BY_ID: HEIST_BY_ID, ROSE: ROSE,
    MESSAGES: MESSAGES, REACTIONS: REACTIONS, ACTION_TEXT: ACTION_TEXT, heistForRound: heistForRound,
    roundCommentary: roundCommentary, pactsFromMessages: pactsFromMessages, pendingOffers: pendingOffers, PACT_OFFER: PACT_OFFER, PACT_ACCEPT: PACT_ACCEPT, PACT_DECLINE: PACT_DECLINE, matchStats: matchStats, matchTitles: matchTitles, newspaper: newspaper,
    profileTitles: profileTitles, adventurerBag: adventurerBag, listNames: listNames, numWord: numWord
  };
});
