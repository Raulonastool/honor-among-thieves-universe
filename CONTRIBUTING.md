# Adding to the universe

Anyone can add an idea, a character, a place, some writing or some art. You don't have to finish a game first, and small additions are welcome.

**Not comfortable with GitHub files?** [Share an idea with a form](https://github.com/Raulonastool/honor-among-thieves-universe/issues/new/choose).

## Keep the eight recognizable
Finch, Brick, Mags, Pip, Velvet, Boom, Nibbles and Squeak keep their names, species, pronouns, looks and voices. Read [their pages](library/README.md#characters) before writing or drawing them. New sides to them are welcome.

Changing one of those basics, the tributes or the license needs Raul's agreement. Nothing else does.

## Say what you did with an idea
Look through [the ideas](library/ideas.md). For each one you considered:

| Choice | What it means |
|---|---|
| **Use it** | It is true in your game too. |
| **Change it** | You kept part of it. Say what is different. |
| **Skip it** | It didn't suit your game. Say why, so the next person can decide for themselves. |

Skipping an idea does not remove it for anyone else. Ideas become part of the world by being used.

Record your choices in your game's file in `games/`:

```json
"ideas": {
  "used": [{"id": "BT-03"}],
  "changed": [{"id": "LF-07", "note": "Gerald is faster here."}],
  "skipped": [{"id": "CC-07", "note": "Our game takes place in one night."}]
}
```

This also works for older pieces, such as `item.boots` or `rel.finch-brick`.

## Add your own idea
1. Copy the layout of [a page in canon/proposals](canon/proposals/light-fingers.md), starting with `# Proposals from` and your game's name.
2. Give each idea a short ID, such as `XY-01`. Never reuse or rename one.
3. Put anything that gives away your story under a heading containing the word "spoilers". The library will list its number but not its text.

To improve someone else's idea, add yours as a new row and name theirs under "Builds on". Their version stays available.

## Add art
1. Start from a picture in this kit. Never draw one of the eight from words alone.
2. Put the files in `assets/web/your-game/`, and large originals in `assets/masters/your-game/`.
3. List each file in [ASSET_MANIFEST.json](ASSET_MANIFEST.json) with a `kind`, a `label`, who is in it and where it came from.
4. Save the prompts, models and references. See [this example](style/barrel-of-trouble/generation.json).

New art starts as `draft`. Raul marks it `approved` when it matches the series.

## Before you send it
Run both of these, then open a pull request:

```
node tools/build-library.mjs
node tools/validate-universe.mjs
```

The first rebuilds the pages in `library/`. Please don't edit those by hand.

## Rights
- **Only add work that is yours to give.** Words added to `canon/`, `games/` and `style/` become free for anyone to use, and that cannot be undone.
- **Pictures are free too, once you mark them.** Set `"license": "CC0-1.0"` and `"rights_status": "cc0"` on art you are happy to give away. That also cannot be undone. Check the terms of any tool you used first.
- You can sell what you make with this kit. [See what is covered](LICENSE.md).
- Leave out player names, scores, private messages and keys.
