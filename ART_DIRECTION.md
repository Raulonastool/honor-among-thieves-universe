# Art direction

## Identity
An illustrated storybook tavern: warm firelight, crooked wood, expressive animals, funny treasures. Owner's rules: handcrafted, never generic AI fantasy, no neon, no glass effects, no crypto look, few boxes and outlines, words worked into the art.

## Three styles exist (CON-09)
| Style | Where | Traits |
|---|---|---|
| **A. Candlelit animation** | Title art, 32 portraits | Clean ink outline, cel shading with soft painted texture, gold rim light, blurred fire behind. Most prominent |
| **B. Ink and watercolor** | Treasures, tavern, emblems | Black linework, visible washes, parchment ground, slight wobble |
| **C. Flat vector** | Interface icons; older cast drawings | 2.2-unit dark outline, flat fills, slight ink wobble filter |

A plus B works today because portraits and objects rarely mix in one picture. For new games, use A for characters and scenes, B for objects, C for small icons, unless the owner chooses otherwise.

## Colors (exact, from code)
| Name | Hex | Use |
|---|---|---|
| Parchment | `#f3e7cc` `#ead9b3` `#d9c290` | Panels, paper |
| Ink | `#2b2420` `#5a4c40` | Text, outlines |
| Burgundy | `#7d2a2e` `#5e1d21` | Main action, danger |
| Evergreen | `#2b5a46` `#1f4436` `#24483a` | Second action, Help |
| Candle gold | `#e0b44a` `#c99a2e` | Treasure, highlights |
| Dusty rose | `#c9868a` | Accents |
| Midnight | `#1f2a44` `#151d31` | Guard, night |
| Tavern dark | `#120d0a` | Page background |
| Title cream | `#fbefd2` | Title lettering |
| Treasure ground | `#f1e4c6` | Asked for in prompts; finished art varies slightly |

`style.css` first sets evergreen to `#2f5a3e` / `#23452f`, then overrides it with the values above. `art.js` still uses `#2f5a3e` and a separate gold set: `#d9a93a`, `#f0cf6b`, `#a87b22`.

## Typography (all SIL Open Font License)
| Face | Use |
|---|---|
| IM Fell English SC | Titles, buttons, headings |
| IM Fell English | Quotes, newspaper |
| Alegreya | Body text, 17px base |
| Caveat | Handwriting, "among" in the title |
| UnifrakturMaguntia | Newspaper masthead only |

## Light and texture
Fire from the left in portraits; gold rim light; darker edges. Cool blue snow outside gives the only cold note. Paper is a faint procedural noise, not an image.

## Interface
- Portrait phone first, one thumb, large buttons. Test at 362×550, 390×844 and 1280×720.
- One clear step at a time. Short button labels.
- Help is a green shield with clasped paws; Steal a burgundy shield with a grabbing paw; Guard a blue shield with a padlocked chest. Each also carries its word, so color is never the only signal.
- Newspaper, letter, envelope and pack behave like real objects.

## Motion
42 named CSS animations, mostly 0.2 to 0.6 seconds; idle bobbing about 3.2 seconds; some gentle loops last six seconds as a Vine nod. Reveals can be skipped, and reduced motion is supported. No character animation rigs or sprite sheets exist.

## Sound
"The Rogue's Waltz", an instrumental of 2:24, loops and drops to 40% during reveals. Coins, paper, seals, stings and chimes are synthesized in code. No recorded effects or voices exist.

## How the art was made
- **Treasures, tavern, logo and emblems:** `gemini-3-pro-image`, except the rose.
- **Portraits and rose:** the model was not recorded; those calls used the tool's default.
- **Seeds or strength settings:** none were available or recorded.
- **Title art:** supplied by the owner, origin unknown (CON-15).
- Every prompt is in `reference/image-prompts.json`, linked from each character and treasure.
- Two temporary reference crops used for early portraits (`art/title-ref.png`, `art/ref-a.jpg`, `art/ref-b.jpg` in the prompts) no longer exist. They were taken from the title art, so use `assets/masters/environments/title.png`.

## Reproducing the look
**Consistency comes from references, not words.** Always attach a finished picture.

1. **New character:** attach `assets/masters/portraits/finch-neutral.png` and use:
   > Character portrait in exactly the same art style, framing, lighting and background treatment as the reference image: animated-feature storybook look, clean ink outlines, cel-shading with soft painterly texture, simplified expressive cartoon animal face, warm candlelight rim light, soft blurred tavern fireplace background. Subject: [name, species, fur, clothing, one prop, temperament]. Head-and-shoulders bust, slight three-quarter view, centered with space around the head. Expression: neutral. No text, no border, square.
2. **New expression:** attach that character's neutral portrait:
   > Keep this exact character, outfit, art style, framing, pose, lighting and background identical. Change only the facial expression: [description].
3. **New treasure:** attach `assets/masters/treasures/crown.png`:
   > A single fantasy treasure item illustration for a board game card: "[name]", [description]. Centered, isolated object on a plain flat warm parchment cream background (#f1e4c6), soft small shadow beneath. Hand-inked confident black linework, gouache and watercolor texture, whimsical storybook illustration, palette of candle gold, burgundy, deep evergreen, dusty rose, midnight. No text, no border, no frame.
4. Check hands, accessories and ear shape against the original. Regenerate if any drift.
5. Portraits ship at 360×360 WebP; treasures at 420×420.

**Known failure:** the first Mags portrait came out as a circle on white. The fix was to ask for a "full-bleed background" and "absolutely no white background, no circle". It is kept in `assets/masters/alternates/`.
