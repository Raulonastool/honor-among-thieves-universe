# Technical architecture and portability

## The game
Plain JavaScript, no libraries, no build step. Node 20+ on port 3000. Run `npm start`; test with `npm test`.

| File | Job | Reuse in another game |
|---|---|---|
| `shared/engine.js` | Pure rules: whole numbers, no clock, no randomness | High for hidden-choice games |
| `shared/story.js` | Cast, treasures, commentary, newspaper, titles | High; the best source of voice |
| `shared/bots.js` | Seeded bot personalities | Medium; tied to these three actions |
| `server.js` | Rooms, timers, records, watching | Medium; one large file |
| `public/app.js` | Screens and flow | Low as is; copy ideas |
| `public/art.js` | Portrait lookup, icons, vector cast | High |
| `public/sound.js` | Music and synthesized effects | High; nearly standalone |
| `public/paper.js` | Newspaper page and image | High |
| `public/style.css` | About 120 KB, layered by version | Take the color and font variables, not the whole file |

**States:** `LOBBY → NEGOTIATION → COMMIT → REVEAL → SETTLEMENT → RESULTS → next round or COMPLETE`.

**Multiplayer:** ordinary web requests held open until something changes (long-polling). No WebSockets.

**Sealed choices:** the browser sends `sha256("HAT1|gameId|round|seat|action|target|salt")`, then the real choice at the reveal. This stops early peeking. The server is still trusted to pass messages and keep time, so it is **not** trustless or onchain.

**Saved data:** JSON files on this space's machine: rooms, player records, front page, analytics. Records are keyed by a Bash user ID checked by the server, or a guest key on itch.io. They are **not** in this kit.

**Assets:** loaded by relative path; key images preload behind the title screen.

**Limits:** one server process; no joining mid-match; a sealed choice can only be opened on the device that made it. If this space stops, the itch.io build loses multiplayer.

## Moving things between Bash games

### Verified on 2026-12-22
| Question | Result |
|---|---|
| Can a bot copy a public GitHub repository? | **Yes.** Reading a public repository from here worked. |
| Is GitHub writing set up here? | **Yes**, for the repository `Raulonastool/honor-among-thieves-universe`. The key expires 2027-01-21 and could not create repositories when tried. |
| Do generated pictures have reusable addresses? | **Yes.** They load publicly and allow use from other sites. Addresses are in the manifest as `cdn_url`. How long they are kept is not documented, so keep copies. |
| Can another site show this game's images directly? | **Partly.** The file loads, but this server sends no cross-site permission for static files. Plain `<img>` display should work; reading it from code or drawing it to an exportable canvas will not. |
| Can another site call this game's API? | **Yes.** `/api/` allows it. The itch.io build depends on this. |
| Can this game be placed in a frame on another site? | **No.** Only Bash may frame it. |
| Does `bash.tv/<user>/<space>/-/file` give the raw file? | **No.** It returned a web page. Use it to link people to pages in a game. |
| Can files be exported? | **Yes.** This kit is the proof. |

### Documented by Bash, not tested here
- `bash.space.publicUrl` gives a game's public link. Add `/-/path` to open a page inside it.
- `getUser()` gives a signed identity that a game's server can check. This game uses it.
- An app cannot ask Bash for another space's data.
- Spaces can be copied: Bash's own files mention "a copy of the space". What a copy includes is not described there.
- Game and app starter kits exist, offered when a new space begins.

### Unknown
- Whether Bash has a built-in shared asset library or cross-game save. None was found in the documentation available here.
- Whether one person's Bash user ID is identical in every space. It looks like an account ID, but confirm from a second space before depending on it.
- Whether a private GitHub repository works once a key is added. Bash's notes say so; it has not been tried.

### Recommended setup
1. **One GitHub repository** for the universe, holding this kit. It is the single source of truth.
2. **Each game copies a tagged version** into its own project. Do not load art live from this game: it would break if this space stopped.
3. **Link games** with public URLs.
4. **Shared player records**, only when needed: one small service with its own address. Each game's server checks the player with Bash, then calls the service with a server-side key. Never trust a player ID sent by a browser.

### Repository visibility
The owner chose to make the repository public on 2026-12-22, with CON-15 and CON-16 still open. Settle both before any commercial use.
