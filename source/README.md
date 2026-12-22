# Honor Among Thieves — MVP prototype

*The dungeon was the easy part.* A four-player social game about splitting the loot.

```
npm start          # server on :3000 (no dependencies; Node 20+)
npm test           # engine edge-case tests
npm run sim        # bot-vs-bot balance simulation (node scripts/sim.js 3000 '{"helpReward":8}')
node scripts/smoke.js          # end-to-end API test (4 humans + practice)
node scripts/phones.js CODE t1 t2 t3   # fake "other phones" for solo playtesting
```

Developer dashboard: `/dev` shows hypothesis metrics, action counts, and a config editor. You need the key in `data/dev-key.txt` to save changes.

## What is real and what is simulated

| Feature | Status |
|---|---|
| Multiplayer rooms (code + invite link, separate devices, separate sessions) | **Real**. HTTP long-polling through the Node coordinator. |
| Hidden decisions | **Real commit/reveal.** The browser makes a 128-bit salt with `crypto.getRandomValues` and sends only `sha256("HAT1|gameId|round|seat|action|target|salt")`. The plain decision is sent only during REVEAL and must match the hash. The server cannot see a decision early because it doesn't have it. |
| Bots (practice mode, filling empty seats) | Deterministic seeded policies. They only read public history and chat. They run on the server and commit/reveal the same way players do. |
| Criminal records | Saved on the server, keyed by the **verified** Bash user ID (the server checks the token with `bash.tv/bash/auth/verify`). Guests can play but don't get a record. |
| Onchain / trustless | **Not.** The coordinator is trusted to relay messages and enforce deadlines. It makes no gameplay decisions. |

## Architecture (built so the engine can be ported to Cairo)

- `shared/engine.js`: the **pure deterministic engine**. No I/O, no clock (`now` is passed in), no randomness, integer math only, fixed 4 seats, chat capped at 60 messages per round. It runs an explicit state machine: `LOBBY → NEGOTIATION → COMMIT → REVEAL → SETTLEMENT → RESULTS → (NEGOTIATION | COMPLETE)`, and `COMPLETE → LOBBY` for a rematch. Each entry point checks its phase and inputs before changing anything. The hash function is passed in (sha256 here; Poseidon in Cairo).
- `shared/story.js`: content and **template-based** commentary and newspaper text. It's deterministic and every line comes from a settled event. No AI.
- `shared/bots.js`: bot personalities driven by a seeded integer random generator.
- `server.js`: transport, sessions, persistence (JSON files in `data/`), deadline clock, bot driver, analytics, Bash token verification.
- `public/`: presentation. `art.js` holds the original SVG illustrations, `app.js` the screens and reveal sequence, `paper.js` The Daily Vine (HTML version plus a canvas PNG for sharing), `sound.js` synthesized sound with mute, `sha256.js` the commitment hashing.

## Rules as implemented (`DEFAULT_CONFIG` in engine.js)

- Every heist, each player starts with a fresh stake: **25, then 50, then 75 gold** (`roundScale: [1,2,3]`). Steal amount, fines, help reward and pact bonus all scale with it, so each treasure is worth more than the last (100, 200, 300). What a player ends the round with is added to their running total. After 3 heists, the highest total wins.
- Guard blocks every theft aimed at you. Help blocks every theft aimed at your ally. Stealing takes up to 10 gold from a target who isn't protected.
- Helpers earn **+5 newly minted gold** only if their ally was actually targeted (`minted`).
- Thefts are calculated from starting balances, all at once. If several thieves take more than the target has, the gold is split evenly (floored), and leftover coins go out one at a time in seat order.
- You can't target yourself, and balances never go below zero.

### v2 balancing changes (added after the first audit; set either to 0 in `/dev` to get the original spec rules)
- **Caught red-handed (`caughtFine` 5):** a blocked thief pays 5 gold, taken from what they still hold after any thefts against them. It goes to the guard, or is split between the helpers (seat order for the remainder). This moves gold around but creates none.
- **Honor among thieves (`pactBonus` 5):** two players who Help *each other* each get +5, newly minted. Between two players this makes a real prisoner's dilemma: both keep the deal 30/30, betray 35 vs 15, both betray 25/25.
- **Pacts** are public chat only ("Pact? We protect each other." / "Deal." / "No deal."). The engine never enforces them. The bonus comes from the actions alone. The story layer finds kept and broken pacts and writes them up.
- Why: under the original rules Help was always weakly worse than Steal (same risk, half the reward), and getting caught cost nothing.

### Missing decisions: forfeit policy
- **No commitment by the deadline (ABSENT)** or **committed but never revealed (FORFEIT)**: the player's action is void. Their stake can still be stolen, and **whatever is left of it isn't banked** (it's tracked as `burned`).
- A reveal that matches its hash but encodes an illegal move (for example, targeting yourself) also counts as a forfeit.
- Why this can't be abused: holding back your reveal always banks 0, which is worse than any legal move, and it can't change anyone else's protection. The cost to others is small: a thief aimed at a non-revealer still succeeds, and helpers aimed at a non-revealer still get their bonus if that player is targeted. A disconnected player is just an easy target with an empty purse, which seems fitting. Known gap: a griefer can still slow the game down by running out every timer.
- Deadlines (35 s scheming including the intro, 40 s deciding, 15 s reveal, 50 s results) mean no one can freeze a match. A match takes roughly 3–6 minutes.

## Balancing notes

`npm run sim` (bots, including their pact behaviour; only a rough signal):
```
original rules: HELP 23.7 · STEAL 27.9 · GUARD 25.0
v2 rules:       HELP 26.0 · STEAL 25.6 · GUARD 26.4   (personality win rates 29–38%)
```
Still open: (1) Groups of humans may settle into two permanent pacts, which would be boring. If so, try lowering `pactBonus`, or allow only one pact per player. (2) A pact made in the last heist is more tempting to break, which is on purpose but worth watching. (3) If everyone guards, it's dull but cheap. Watch the dominance flag on `/dev`.

## Known limitations

- Rooms and profiles are JSON files. They survive a server restart but won't scale.
- Long-polling: updates usually arrive within milliseconds, and the connection is reset every 15 s.
- Players can't join a room after the match has started (the seats are fixed for the commitment lifecycle).
- A decision sealed on one device can only be revealed from that device (the salt lives in `localStorage`). Opening the game on another device means that envelope is forfeited.
- Bot chat now follows public memory (grudges, who helped them) and bots offer, accept and keep or break pacts according to their personality (Brick keeps 92% of pacts, Finch 35%). They can still lie.

## v3: built for the Bash feed
- **Play now** (`POST /api/quickplay`) puts you at the fullest public table that's still filling up, or opens a new one. A public table starts 20 s after it opens, or 3 s after it fills with humans, and bots take any empty seats. After a match, bots and absent players leave so newcomers can sit down.
- **Autopilot** (public tables only): a stranger who is disconnected when the deciding phase starts gets a bot decision for that heist. Their seat shows this.
- **Live tables and watching** (`GET /api/live`, `GET /api/rooms/:code/watch`): spectators see everything players can see publicly, plus crowd reactions (`/cheer`, rate-limited). Friends' private rooms are never listed or watchable. Deep links: `?watch=CODE`, `?play=1`.
- **Front page:** the lead headlines from public and practice matches (never private rooms) appear on the landing screen.
- **Final screen:** Bash `profile.update` (your character as your avatar, crowned if you won) and `emoji.create`.
- `public/thumbnail.png` (1200x675) for the space's feed card. Regenerate it from `thumb.html`.

## v6: "The dungeon was the easy part"
Same rules, same engine. Only the presentation changed: an adventuring party splits its loot after a dungeon crawl.
- Rounds are treasures (`HEISTS` in story.js keeps its name for compatibility). There are 8 loot cards (`public/loot/*.webp`, generated for this game). About one night in ten, the last treasure is the Everbloom Rose (`loot/rose.webp`), a painted loot card. The Blitmap rose itself appears only on the tavern wall, where it opens the letter.
- **The rose** is Blitmap #1 "Rose" by dom, an original Blitmap, CC0 public domain. `public/blitmap/rose-1.svg` is the unaltered SVG returned by `tokenSvgDataOf(1)` on the Blitmap contract `0x8d04a8c79cEB0889Bdd12acdF3Fa9D207eD3Ff63` (Ethereum mainnet). It hangs on the tavern wall on the landing page and opens the dedication letter. This is a personal tribute, not an official or endorsed project.
- Tavern backdrop: `public/art/tavern-1.webp` (generated; sources in `art-src/`).
- The end-of-night "Bag" is eight lines of text, one per slot, earned from what the player actually did.
