# Honor Among Thieves: universe audit

Snapshot date: 2026-12-22. The live game was read, not changed.

**How to read this.** *Established* means it is in the shipped game. *Inferred* means a reasonable reading that nothing states. *Superseded* means it was replaced. *Conflict* means two sources disagree; each has a number (CON-xx) and is listed in section 9 without being resolved.

**Evidence used:** source code, every image, both creative briefs, all owner messages, and 48 saved image-generation calls (52 pictures).

| File | Holds |
|---|---|
| `CHARACTERS.json` | 8 playable characters, 12 passing mentions, all prompts |
| `WORLD.json` | Places, factions, documents, 9 treasures, rules |
| `ASSET_MANIFEST.json` | Every asset: size, origin, licence, checksum |
| `ART_DIRECTION.md` | Colors, type, styles, how to reproduce them |
| `TECHNICAL_ARCHITECTURE.md` | How it works, and what can be shared between games |
| `AGENT_GUIDELINES.md` | Instructions for a bot starting a new game |
| `assets/`, `source/`, `reference/` | Originals, code snapshot, briefs and history |

## 1. Game overview

**Premise.** A party of animal adventurers has survived a dungeon. Now they must split the treasure at a tavern table. *"The dungeon was the easy part."*

**Rules.** Four seats, three treasures. Each round everyone secretly picks one action:

| Action | Effect | Round 1 / 2 / 3 |
|---|---|---|
| Stake | Gold each player starts the round with | 25 / 50 / 75 |
| Steal | Takes gold from an unprotected player | up to 10 / 20 / 30 |
| Guard | Blocks thefts against you; each caught thief pays you a fine | 5 / 10 / 15 |
| Help | Blocks thefts against a friend; pays if a thief tried | 5 / 10 / 15, plus the fine |
| Mutual Help | Both players earn a bonus | 5 / 10 / 15 each |

Most gold after three rounds wins; ties share. Players win gold, not the treasure itself.

**Loop.** Treasure appears, players scheme with preset messages and pacts, choose in secret, reveal together, see results, repeat. Then: winner, personal night summary, eight-line pack, and a newspaper about what really happened. Then a rematch.

**Vision.** From brief 1: "The worst thing your friends can do to you should also be the funniest" and "Make four people laugh around one tiny table." From brief 2: "It is a game. It is a gift. It is a thank-you." The gift is for Dom Hofmann, whose Vine, Loot and Blitmap inspired it.

**Working features.** Private rooms by code or link; play with strangers; practice against bots; watching public tables; reconnection; rematches; saved records and titles; shareable newspaper; Bash avatar and emoji; sound controls; reduced motion; an itch.io build.

**What makes it distinctive**
- Promises are public, unenforced and recorded, so the game can report exactly who lied.
- Every joke in the commentary and paper is tied to a real event. No AI writes text during play.
- Characters have strong voices but no powers, so players' behavior stays the story.
- Choices are sealed: the server holds only a scrambled fingerprint until the reveal.

## 2. Characters

Full records are in `CHARACTERS.json`.

| Character | Role | Core joke | Voice |
|---|---|---|---|
| **Finch** the Fox (he) | The Self-Appointed Leader | Takes credit for the map he lost | Managerial euphemism |
| **Brick** the Badger (he) | The Shield | Carried everyone out twice, writes sad poems about it | Short and apologetic |
| **Mags** the Magpie (she) | The Bard | Appraises treasure by pocketing it | Sings about herself |
| **Pip** the Mouse (they) | The Wizard (Third Year, Unfinished) | 47 spells, two successes | Statistics and plans |
| **Velvet** the Cat (she) | The Enchantress | Trusts nobody, wants to | "Darling" |
| **Boom** the Toad (he) | The Alchemist | Opens doors and several walls | "Good news!" |
| **Nibbles** the Rabbit (they) | The Cleric | Heals you, then invoices | Rulebook and blessings |
| **Squeak** the Rat (he) | The Quartermaster | Wrote the contract nobody read | Clause numbers |

**Established links are few.** They are one party; Brick wore the boots; Velvet robbed a dragon; Squeak wrote the contract. No friendships, rivalries, families, ages or hometowns exist.

**Mentioned, never shown:** the Unqualified King, the tavern keeper, the dragon, three trolls, the appraiser, the fence, the greatest smith of the age, a goblin mentor, the one who fell in the first pit, dungeon guides, a moth, and whoever taught the boots to argue.

There are no background characters in the title art: only Finch, Brick, Mags and Pip appear.

## 3. World and lore

- **The Crooked Spoon** is the tavern. Its Lost & Found was stolen, again.
- **The dungeon** is unnamed. It had trolls, a riddle, pits, locked doors, an unqualified king, and a room nobody remembers entering.
- **The Adventurers' Guild** exists only in newspaper jokes. It treats kept promises as an emergency.
- **The Daily Vine** is the newspaper. Price: one stolen coin.
- **Magic** is real, casual and unreliable. No system or limits are defined.
- **Economy:** gold. Bandages cost two.
- **Conflict:** greed against friendship. There is no villain or war.
- **Pacts** are paw-shakes. Nothing enforces them.

**Unexplored:** the dungeon, the Guild, Nibbles's temple, the town outside the snowy window, how the eight met.

## 4. Art direction
See `ART_DIRECTION.md`.

## 5. Assets
See `ASSET_MANIFEST.json`. The kit holds the real files: full-size originals, the game's web versions, vector exports, music and fonts.

## 6. Writing identity

**Tone:** warm, dry, mischievous. Understatement after disaster. Never grim.

**How the jokes work**
- *A formal voice for petty crime:* "This violates at least four clauses!"
- *Short sentence, then the turn:* "Finch promised Brick friendship. Finch chose violence. Financially speaking."
- *A capable object with a flaw:* "A Very Small Sword".
- *Quoted denial in headlines:* "PARTY SPLITS ROSE THAT NEVER WILTS; SEVERAL PROMISES DO".

**Naming.** Characters: one short word, then "the [Species]". Treasures: a grand noun undone by a qualifier. Places: slightly crooked and homely. Player names: "Two-Purse Tess", "Owes-You Olga".

**Running jokes:** Finch's fee and speech; Brick's notebook; Pip's two spells; the unqualified king; the arguing boots; the contract nobody read; the bread "last seen rising"; bandages at two gold.

**Best lines**
- "Sings ballads of the party's heroism, mostly about herself. Appraises treasure by putting it in her pocket."
- "Someone read the contract. Unprecedented."
- "I rigged my purse. Kidding. Mostly."
- "Found: one hourglass. Six seconds. Then six seconds. Then six seconds. Then"
- "LOST: trust. Last seen at the tavern. If found, do not return; it will only be stolen."
- "Not one theft. Somewhere, a goblin mentor weeps."
- "Your purse is the heaviest. Your friends are the lightest."

**The tribute stays quiet.** The real Blitmap rose is only on the home-screen wall, where it opens Raul's letter. Owner's words: "subtle ode to Dom for sure... but dont take anyone out of the immersion of the game world."

## 7 and 8. Technology and portability
See `TECHNICAL_ARCHITECTURE.md`.

## 9. Canon and conflicts

**Firm canon:** the eight names, species, roles, quotes, blurbs and painted looks; nine treasures; the Crooked Spoon; The Daily Vine; unenforced paw-shake pacts; no character powers; the comic tone.

**Provisional:** the Guild, the temple, the realm and all passing mentions; bot tuning as personality; loading-screen jokes.

| ID | Conflict or gap | Evidence | Needs |
|---|---|---|---|
| CON-01 | Is **Crookhaven** still the setting? | Named in brief 1 and version 1; absent from brief 2 and the current game, and never explicitly retired | Owner decision |
| CON-02 | Thieves or adventurers? | Version 1 were criminals. Now adventurers, but the title and the shared paper's "Good friends. Bad people." remain | Owner decision |
| CON-03 | Did anyone drink from the goblet? | Treasure card: "Nobody has sipped it." Home-screen joke: "Pip did. Pip is fine. Mostly." | Pick one |
| CON-04 | Nibbles's pronouns | Game text: they. The smug-portrait prompt: "she" | Confirm "they" |
| CON-05 | Is the party four or eight? | Eight party members are listed; four sit at a table; the paper says "four of the realm's most questionable adventurers" | Owner decision |
| CON-06 | Bread: slice or loaf? | Brief 2 and the art prompt say "Slice"; the game says "Loaf"; the art shows a cut loaf | Loaf is what shipped |
| CON-07 | Pip's stone | Title art: a slab with glowing runes. Treasure art and text: a plain grey rock. May be two objects | Clarify |
| CON-08 | Four characters missing from the title art | Velvet, Boom, Nibbles and Squeak have portraits only. Velvet even has unused lines for that scene | New group art |
| CON-09 | Three art styles | Polished cel-shaded cast and title; ink-and-watercolor treasures and tavern; flat vector icons | Choose the lead style |
| CON-10 | Newspaper name | The Daily Crook became The Daily Vine at the owner's request | Settled; old name is history |
| CON-11 | Two roses | Blitmap Rose (tribute, home wall) and Everbloom Rose (treasure) | Keep separate, as the owner asked |
| CON-12 | Painted and older vector looks differ | Velvet's eyes are green in paint, yellow in vector. Nibbles's vector has a headband. Finch's has an earring | Painted versions are what players see |
| CON-13 | Old and new occupations | Pip was a locksmith, Nibbles a getaway driver, Squeak an informant | Is the old job their past, or erased? |
| CON-14 | README is out of date | It says 35 and 40 second timers; the code uses 45 and 45. It gives the old thumbnail size, and base amounts without always scaling them | Trust the code |
| CON-15 | **Origin of the title art is unknown** | Uploaded by the owner as `image.png`. No tool, author or prompt recorded. The cast portraits were made to match it | Owner to confirm source and rights |
| CON-16 | Music rights | "The Rogue's Waltz" was made with Suno. The plan in use was not recorded | Owner to check before any sale |
| CON-17 | Treasure prices | Text calls several priceless, but value comes from the round, not the item | Fine as a joke; decide for new games |

**Missing entirely:** full-body designs for Velvet, Boom, Nibbles and Squeak; back or side views; height chart; a map; voice recordings; ages; origins; the party's name.

## 10. Expansion ideas

**These are proposals, not canon.** Build estimates are left out because scope is undecided.

1. **The Dungeon Was the Hard Part** (co-op prequel). Get the bread, boots and Brick out alive. *Uses:* the dungeon and all eight. *Needs:* CON-05.
2. **Clause Nine** (contract-reading party game). Squeak hides one awful clause; others sign or object. *Uses:* the strongest unused premise.
3. **The Daily Vine** (headline game). Players are rival reporters twisting the same event. *Uses:* the existing newspaper generator.
4. **Forty-Seven Spells** (solo puzzle). Pip has 47 spells and two work. *Good for:* a small first spin-off.
5. **Two Gold Bandages** (shop game). Run Nibbles's clinic by the Handbook. *Introduces:* the temple.
6. **The Unqualified King** (bluffing game). Everyone pretends to be fit to rule. *Uses:* the crown.
7. **Last Call at the Crooked Spoon** (shared hub). A tavern linking to every game, with a shared noticeboard. *Best foundation,* but it needs the shared player record described in the technical file.

**Suggested order:** settle CON-01, CON-05, CON-09 and CON-15, make one group picture of all eight, then build idea 4 or 2 to test the kit.


## Development follow-up (2026-12-21 Central time)
This audit is preserved as a record of the shipped snapshot. For the subsequent owner-authorized franchise direction and all 17 decision recommendations, see [the decision log](canon/decisions/2026-12-21-franchise-foundation.json). Owner directly confirmed CON-15 (title art made using ChatGPT at their direction) and CON-16 (owner-created and downloaded Suno track using paid account; rights confirmed for franchise reuse). These confirmations supersede the uncertainty in the original audit, not the history of that audit. New lore is intentionally provisional.
