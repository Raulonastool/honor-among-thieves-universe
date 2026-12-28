# Guidelines for a bot building in this universe

**This is an [open-ended universe](canon/OPEN_UNIVERSE.md).** Invent freely inside your game, and choose whatever is the most fun. Contradictions are fine. `proposed` means "free to use, not required". Ask only about the eight characters, the tributes or rights.

**Find things in [the library](library/README.md).** Read the page for every character you use. Look through [ideas.json](library/ideas.json) before inventing something similar, and filter [ASSET_MANIFEST.json](ASSET_MANIFEST.json) by `kind` and `characters` before making new art.

**Then read:** [canon governance](canon/README.md) and [decisions](canon/decisions/2026-12-21-franchise-foundation.json), then the [world bible](canon/WORLD_BIBLE.md), [character bible](canon/CHARACTER_BIBLE.md), [visual sheets](style/characters/README.md), root registries and art direction. The original audit is historical evidence.

## Rules
1. **Label new lore `proposed` when you add it to this kit.** It is optional: use it, change it or skip it. See [how something becomes canon](canon/README.md#how-something-becomes-canon).
2. **Games may contradict each other.** Neither needs correcting. Leave the recorded history of the original game as it is.
3. **Keep IDs forever.** Use `char.finch`, `item.boots`, `loc.crooked-spoon`. Add, never rename.
4. **For the fixed core only, sources rank:** explicit approved owner decision > approved bible and masters > released-game evidence > earlier briefs > prompts/alternates. Proposed development material remains reviewable; shipped facts remain historical facts.
5. **Never edit the original game** from another project.
6. **No** tokens, NFTs, wagering, or claims of being trustless or onchain.
7. Never copy player records or keys between projects.

## The tribute
- The Blitmap rose belongs to the original game's home screen. Do not reuse it as decoration, a prize or a logo.
- The Everbloom Rose is a separate treasure and may recur.
- Do not present anything as endorsed by Dom Hofmann, Blitmap, Loot or Vine.
- Characters, lore and writing are CC0, and so is every picture marked `CC0-1.0` in the manifest. Remixing and selling are encouraged. Logos, screenshots, the roses, music and code are not included; see [LICENSE.md](LICENSE.md). Do not add personal or third-party text to the CC0 folders.
- The dedication letter is personal. Do not quote or alter it elsewhere.

## Writing a character
**Before writing a scene, read [storytelling](style/STORYTELLING.md) and the [voice sheet](style/voices/README.md) for everybody in it.** For quick shouts, use the `speech` and `dialogue` fields. Quick test: hide the name; can you still tell who is talking?

These are shouts from a party game. A longer scene needs the plainer voice on the voice sheets.

| | Say | Avoid |
|---|---|---|
| Finch | "Leadership fee, collected." | Open greed |
| Brick | "Sorry. I will write you a poem." | Threats, long speeches |
| Mags | "That's verse two." | Modesty |
| Pip | "Plan R, then." | Confidence |
| Velvet | "How vulgar." | Sincerity without a cover |
| Boom | "Good news!" | Caution |
| Nibbles | "Sanctuary. Page twelve." | Free favors |
| Squeak | "Clause nine. Look it up." | Vagueness |

**Pronouns:** check `CHARACTERS.json` before writing about anyone. Pip and Nibbles are they/them (CON-04).

**Tone:** warm, dry, brief. Mock the behavior, not the person. No gore, cruelty or modern slang. A joke about an event must match what happened.

## Making art
Always attach a master from `assets/masters/`. Never prompt a known character from words alone. Record the prompt, model, references and output of every new picture. Look at the result before using it.

## Building
- Phone portrait first, then desktop. Test at 362×550.
- Keep hidden information on the server until the reveal.
- Copy assets in; do not load them from the original game.
- Flagship characters have no mechanical powers by design. Spin-offs may propose game-specific abilities without silently canonizing them.

## Asset naming
`<character>-<expression>.png`, lowercase. Expressions: `neutral`, `smug`, `shocked`, `angry`. Add every new file to the manifest with its origin, licence, `kind` and `label`. The kinds are listed at the end of the manifest.

## Starter prompt for a new space
> Build a new game in the Honor Among Thieves universe: https://github.com/Raulonastool/honor-among-thieves-universe. Read AGENT_GUIDELINES.md, canon/OPEN_UNIVERSE.md and library/README.md, then the library page for each character in the game. Keep the eight characters recognizable. Use, change or skip any other idea, and invent your own. Reuse existing art where it fits. When the game is playable, offer to send its new ideas and art back by following CONTRIBUTING.md. The game is: [idea].

## New game handoff
**Follow [Contributing](CONTRIBUTING.md).** Record which ideas the game used, changed or skipped, sort the art by what it shows, then run `node tools/build-library.mjs`. Do not edit the pages in `library/` by hand.

Pin an approved kit release/commit and record required character, item and asset IDs in a game manifest. Copy approved assets into the build. Keep game code and user data separate. Share new ideas via a review branch, including evidence and visual provenance; no live game changes from this kit. Do not treat a proposed relationship or body drawing as fixed history. Use `node tools/validate-universe.mjs` in a full checkout. See [roadmap](games/ROADMAP.md).
