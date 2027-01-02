# Star Rail

**State:** working, on our own calculator (turn based): 96 characters, 1,110 known teams and 7 of its own. Nine characters are only announced and missing: Berta III, Firefly Afterflare, Hearthlorn, Kafka SP, Obsidian, Terminus, Tifa, Trailblazer Finality, Xuan Quan.

- **The fight:** every turn until action value 550, once against a boss alone and once with two more enemies beside it. Skill Points, energy, speed, follow-ups, Weakness Break, memosprites, Elation and damage over time are all played (`../core/fight.ts`).
- **Everybody has:** level 80, their own Light Cone once, or a free one five times, and 24 good rolls. Limited 5-star characters have no Eidolons. The standard ones (Bronya, Welt, Himeko, Bailu, Clara, Gepard, Yanqing) have two, which is our assumption. 4-star ones and the Trailblazer have all six.
- **Speeds are tuned to the team:** in every team that is listed, everybody gets the speed that suits these partners, up to 20 faster or slower at a time, for as long as a step makes the team at least half a percent stronger. What speed takes, other stats lose. The speed a team ends up with stands next to everybody's gear (`speed` in `strengths.json`) and is an estimate. Trying out teams works with one speed for everybody, because tuning takes ten times as long.
- **Free extra Eidolons count:** Acheron, Imbibitor Lunae and Jing Yuan get an additional one in version 4.7 ([Game8](https://game8.co/games/Honkai-Star-Rail/archives/636257), [Gamer Guides](https://gamerguidebooks.com/blog/honkai-star-rail-affinitive-eidolons/)).
- **Techniques count:** one that opens the fight, and every one that only helps.
- **Sources:** formulas, base values and many Light Cone values come from [hsr-optimizer](https://github.com/fribbels/hsr-optimizer) by fribbels (MIT licence), which we also used to check every ability. Newer abilities, Light Cones and relics are read from Nanoka. Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only. Thank you!

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`) |
| `gear.txt`, `gear-names.json` | all relic sets and ornaments, and 121 Light Cones, in the same notation |
| `base.json`, `cones.json` | level 80 values |
| `rules.ts` | the game's damage formulas and the enemies |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts star-rail gear
node logic/tools/turns.ts star-rail sweep <trials> 200
node logic/tools/turns.ts star-rail own <trials> 40      # until "a new best for 0"
node logic/tools/turns.ts star-rail check <trials>
node logic/tools/turns.ts star-rail finish <trials>
```

About half an hour on four cores. Delete the trials file first when a kit or a formula has changed.

## How well it does

Checked against how real teams did in the four endgame modes. A third of the main fighters were set aside first and only looked at in the end, so they say how good it is with somebody new.

| | before (31 December) | now |
| --- | --- | --- |
| the better of two real teams named right, main fighters used for tuning | 67% of 396 | 89% |
| the same, main fighters set aside | 87% of 39 | 100% |
| good real teams that come out good, used for tuning | 34 of 54 | 36 of 54 |
| the same, set aside | 13 of 19 | 15 of 19 |
| all teams in order, in the four modes (used for tuning) | 42, 70, 70, 63% | 56, 84, 79, 76% |
| all teams in order, in the four modes (set aside) | 22, 79, 72, 64% | 22, 85, 80, 71% |

- "Good" means: within a fifth of the best result that main fighter reaches in real runs. The count of good teams hardly grew because the old version saw hardly any difference between teams, so nearly everything looked good to it. The new one puts them in the right order and sees the real gaps, and some of them still too large.
- **When to stop:** the results of the other game modes predict those of one mode in 84 to 85% of the comparisons, ours in 86 to 89%. More tuning would only learn chance.
- **Damage isn't a result.** Real results grow much more slowly than damage, roughly with its power of 0.4 (estimated from the modes). Half the damage is about a quarter less result.
- The test isn't perfectly blind: the estimates were first chosen with all real results.

## Weak spots

- Too low: the Remembrance Trailblazer, and teams with a healer or shielder (Dan Heng Permansor Terrae, Aventurine). Too high: Cipher and Silver Wolf LV.999, a little.
- Saber's other teams look too weak beside her best one, and so do Ashveil's and Acheron's with Hyacine.
- Enemies are weak to everything the team deals, and don't die.
- How often enemies hit, and a few averages in `kits.txt` (factors in front of a number), are our estimates.

## Old and new main fighters

- **Speeds are matched.** Whoever sends the main fighter to the front of the line (Sunday, Bronya) has to go right after them, so those teams try several speeds. Without that, older fighters lost up to a quarter of their turns.
