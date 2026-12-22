# Guidelines for a bot building in this universe

**Read first:** `UNIVERSE_AUDIT.md` section 9, then `CHARACTERS.json`, then `ART_DIRECTION.md`.

## Rules
1. **Do not invent canon silently.** Label new facts `proposed` until the owner approves them.
2. **Do not settle a CON-xx conflict yourself.** Avoid the topic or ask.
3. **Keep IDs forever.** Use `char.finch`, `item.boots`, `loc.crooked-spoon`. Add, never rename.
4. **Newest wins:** current code, then the latest owner message, then brief 2, then brief 1. README text and old vector art rank below the code and the paintings.
5. **Never edit the original game** from another project.
6. **No** tokens, NFTs, wagering, or claims of being trustless or onchain.
7. Never copy player records or keys between projects.

## The tribute
- The Blitmap rose belongs to the original game's home screen. Do not reuse it as decoration, a prize or a logo.
- The Everbloom Rose is a separate treasure and may recur.
- Do not present anything as endorsed by Dom Hofmann, Blitmap, Loot or Vine.
- The dedication letter is personal. Do not quote or alter it elsewhere.

## Writing a character
Use the `speech` and `dialogue` fields. Quick test: hide the name; can you still tell who is talking?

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

**Tone:** warm, dry, brief. Mock the behavior, not the person. No gore, cruelty or modern slang. A joke about an event must match what happened.

## Making art
Always attach a master from `assets/masters/`. Never prompt a known character from words alone. Record the prompt, model, references and output of every new picture. Look at the result before using it.

## Building
- Phone portrait first, then desktop. Test at 362×550.
- Keep hidden information on the server until the reveal.
- Copy assets in; do not load them from the original game.
- Give characters abilities only if the owner agrees: they have none today, on purpose.

## Asset naming
`<character>-<expression>.png`, lowercase. Expressions: `neutral`, `smug`, `shocked`, `angry`. Add every new file to the manifest with origin and licence.

## Starter prompt for a new space
> Build a new game in the Honor Among Thieves universe. First read UNIVERSE_AUDIT.md, AGENT_GUIDELINES.md, ART_DIRECTION.md and CHARACTERS.json from the attached kit. Treat "established" facts as fixed, list any conflict that affects this game before building, and label new lore as proposed. The game is: [idea].
