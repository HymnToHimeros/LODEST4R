# Star Rail

Works, with our own calculator. All 96 characters with known abilities can be played.

- **Characters:** 105 pages, 96 with abilities. Nine are only announced: Berta III, Firefly Afterflare, Hearthlorn, Kafka SP, Obsidian, Terminus, Tifa, Trailblazer Finality, Xuan Quan.
- **Known teams:** 1,110 from [Prydwen Institute](https://www.prydwen.gg)'s guides, only who is in them and the page. Thank you!
- **Damage:** `core/fight.ts` plays every team turn by turn from the facts in `kits.txt`. The formulas, base values and Light Cone values come from [hsr-optimizer](https://github.com/fribbels/hsr-optimizer) by fribbels (MIT licence), which we also used to check ours.

| File | What it is |
| --- | --- |
| `kits.txt` | what every character does, written as `core/KITS.md` explains |
| `gear.txt` | Relic sets, ornaments and 4-star Light Cones in the same notation |
| `base.json`, `cones.json`, `gear-names.json` | level 80 values and names |
| `rules.ts` | the game's damage formulas and the enemies |
| `team.ts` | dresses a team and lets it fight |
| `index.ts`, `data.ts` | hands everything to the shared part, `core/teams.ts` |
| `builds.json`, `better.json` | the best gear that was found, and what comes closest |
| `strengths.json`, `learned.json` | how strong every team came out, and what was learned from it |

## Making it again

```
node logic/tools/turns.ts star-rail gear
node logic/tools/turns.ts star-rail sweep <trials> 200
node logic/tools/turns.ts star-rail own <trials> 40      # until "a new best for 0"
node logic/tools/turns.ts star-rail check <trials>
node logic/tools/turns.ts star-rail finish <trials>
```

About five minutes on four cores. Delete the trials file first when a kit or a formula has changed.

## How well it does

- The better of two teams it has never seen is named right about 96% of the time, once it has learned.
- Against how real teams did in the four endgame modes: about 70%. The modes agree with each other 78% of the time, so more than that isn't possible.
- Every ability was compared with hsr-optimizer.

## Weak spots

- Teams around Archer, Kafka and Weakness Break come out too high, Evernight's too low.
- Enemies are weak to everything the team deals, and don't die.
- No Eidolons and no 5-star Light Cones yet, so 4-star characters come out lower than they are at E6.
- How often enemies hit, and a few averages in `kits.txt` (factors in front of a number), are our estimates.

## Old and new main fighters

- **Speeds are matched.** Whoever sends the main fighter to the front of the line (Sunday, Bronya) has to go right after them, so those teams try several speeds. Without that, older fighters lost up to a quarter of their turns.
- **Damage isn't clear time.** Against real clears the newest fighters don't come out too high in every mode: a little in two, not in the other two. But half the damage only takes about a fifth to a half longer in a real clear. That is why the page says so.
