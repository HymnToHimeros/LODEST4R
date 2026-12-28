# The logic core

Works out which teams are strong, by how much, why, and what a character you don't own would add to your account. It is theory: every team plays the same fight under the same conditions, and nobody tested it in the game. Every score is an **estimate**.

The app doesn't use it yet, and nothing in here uses the app.

- `core/` ranks teams and finds the best pair. It knows no game.
- `genshin/` holds the rules of Genshin Impact.
  - `kits/` is one file per character: what each move does, how it is played, and one or more builds. A build can be made for one partner. `unsure` lists what the reading leaves open.
  - `fight.ts` plays the round second by second: elements on the enemy, reactions, bonuses, energy.
  - `score.ts` turns that into damage and hands out artifact rolls the same way for everybody.
- `tools/` makes the local numbers, checks against gcsim and builds the trial page in `page/`.

## The game's numbers aren't in here
This repository is public, so kit files only point to numbers ("second line of the skill"). The numbers go into `logic/.data`, which stays on the computer. Get `data.min.json` from [genshin-db](https://github.com/theBowja/genshin-db) and run `npm run logic-data -- <path>`. Without it, the Genshin checks are skipped.

## Conditions
One enemy that stands still, level 100, 10% resistance. Characters at level 90, talents at 9. 4-star characters have all constellations, 5-star ones none. Weapons are 4-star. Rounds 3 to 5 count. Healing and shields are shown beside the score, not inside it.

## How it is checked
`node logic/tools/compare.ts <gcsim>` runs the same teams through [gcsim](https://github.com/genshinsim/gcsim) and prints both answers. With the first 16 characters and 128 teams (2026-12-28): order agreement 0.907, half of the teams within 10%, 98 within 15%, 120 within 25%. The worst was 47% too high. Mixes of Dendro with Pyro or Fischl are the least certain. Later characters were each tried in one or a few teams. Mualani and Kinich couldn't be compared properly yet.

[Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) (MIT) writes the same kits down as formulas and may be used freely as a second answer key.

gcsim 2.47.2 (MIT) was used for this comparison and as the reference for how long moves take. None of its code is in here.

Free, non-commercial and unofficial. Genshin Impact and its characters belong to HoYoverse.
