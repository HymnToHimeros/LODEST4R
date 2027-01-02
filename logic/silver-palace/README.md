# Silver Palace

**State:** working, on our own calculator: 20 characters, 39 known teams and 11 of its own.

- **Team size:** 4
- **The fight:** real time against one boss with 950 DEF and 10% resistance. Players film their wins with fights of half a minute to a minute and a half, so what counts is the average over 40, 55, 70, 85 and 100 seconds. People keep swapping while attacks finish. Reactor Energy and Tactical Assaults, parries, stuns, Executions, Vulnerability and the seven Resonances are all played (`../core/live.ts`, "swaps"). Every team is played with each main damage dealer and 112 ways of sharing the time. The best one is then changed step by step for as long as that helps (`../core/ways.ts`), for the teams on the final list the eight best ones. Every step is played at four slightly different speeds and the average counts, so that nobody wins by a lucky tenth of a second.
- **Everybody has:** the highest level, skills at level 10, the best Motive, gear set and Epiphany that were found for them, fully perfected, and four Ending Effects with three dots each. Nobody has extra copies of themselves. 4-star Motives have five copies, 5-star ones one, and a 5-star Motive made for one character is only worn by that character.
- **The start:** characters whose own counters begin full begin full here too.
- **Not out yet:** Red Rose (announced for 4 January 2027), written from the announced abilities and marked `unreleased`. Take the mark off on release and check the numbers. Nobody knows their own Motive yet.

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`, "Swapping all the time") |
| `moves.json` | every attack: multiplier, stun, energy, seconds, Resonance |
| `base.json` | element and base values |
| `gear.txt`, `gear-names.json` | Motives, gear sets and Epiphanies |
| `rules.ts` | how damage comes together, the Resonances, and our estimates |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts silver-palace gear          # twice, so that everybody is dressed for the others' new gear
node logic/tools/turns.ts silver-palace sweep <trials> 1000    # with 20 characters that is every team there is
node logic/tools/turns.ts silver-palace check <trials>
node logic/tools/turns.ts silver-palace finish <trials>
```

About 20 minutes on four cores. Delete the trials file first when a kit or a rule has changed. Once there are too many characters to play every team, add `own <trials> 40` after `sweep`, as in the other games.

## Where the numbers come from

- **Damage, stun, attack values:** [hakugincalc.com](https://hakugincalc.com) and [Icy Veins](https://www.icy-veins.com), compared line by line with the players' study "Silver Palace Data Mechanics" by 666bj ([sp.csxylic.com](https://sp.csxylic.com/guides/mechanics/combat-guide/)). Attack boosts in a fight count from the character's and the Motive's attack only. Break DMG adds to CRIT DMG and counts only while the enemy isn't stunned. Only Executions gain from Vulnerability, for damage and for filling gauges. A stunned enemy takes no more than usual.
- **Resonance:** every blow of it is halved, and half of somebody's Resonance penetration comes on top: 35% turn 0.50 into 0.675. Measured in a video by [ヨミチ](https://www.youtube.com/watch?v=lWUVaYKGJKk). hakugincalc.com counts with 0.75, which doesn't fit that measurement. Who filled the gauge counts by their part, and Resonance Efficiency piles up on itself (1.015 for every 1.5%); both from the study.
- **Reactor Energy and parries:** the same study for abilities that give energy directly, hakugincalc.com where it measured single attacks. A parry gives 13 (3 and 10 on top), and teammates behind get half the Ultimate charge without their own charge efficiency.
- **Gear:** [silverpalacegame.wiki](https://silverpalacegame.wiki/equipment/implements/), [hakosilverpalace.com](https://hakosilverpalace.com/gear-guide), [silvernia.dev](https://silvernia.dev/en/guides/epiphany-endings/), [silverpalacetracker.com](https://silverpalacetracker.com/en/wiki/epiphanies/addenda) and [gameta.gg](https://gameta.gg/silver-palace/implements/). Motives made for one character: [silverpalace.life](https://silverpalace.life/database/motives/), [silverpalace.hanthienhai.com](https://silverpalace.hanthienhai.com/motives/) and [yuanaruru.com](https://yuanaruru.com/silver-palace-wiki/systems/motives/).
- **Who a boost is for:** the game's own Chinese and Japanese texts on [yuanaruru.com](https://yuanaruru.com/silver-palace-wiki/community/). Grimm's 40% more Fulmen damage, for example, is for Grimm alone, although guides count it for the team.
- **Teams:** [Prydwen Institute](https://www.prydwen.gg), names and links only. silver_palace_lab names no licence, so nothing of it is used.

## How well it does

There are no real results we may use for this game, and with six main damage dealers there are too few to set some aside as an honest test. So nothing was tuned to fit the guides: only misread abilities and wrong numbers were corrected, each from a source.

| Compared with the guides | Before | Now |
| --- | --- | --- |
| Guides' teams with at least 80% of the best team's damage | 10 of 22 | 12 of 22 |
| A main character's best guide team with at least 90% | 4 of 6 | 3 of 6 |
| The guides' best team stronger than their others | 15 of 16 | 14 of 16 |
| Characters in the order of their rating | 30 of 41 (73%) | 31 of 41 (76%) |

Main damage dealers come out in the right order in 12 of 14 pairs (before: 10), stunners in 4 of 5, healers in 3 of 3, amplifiers only in 12 of 19 (before: 13). The numbers behind it are real ones now, but the agreement is hardly better than before. It is the weakest of the six games.

Why the other guide teams stay lower:

- **Firtho or Feys instead of Gratia** costs a team about a seventh of its damage here. The guides rate them lower too, as the versions for who doesn't have Gratia.
- **Susan** helps one element, and the healer and the stunner mostly have another one. Cynthia II helps everybody and deals a lot of damage too. Grimm has the same problem, but those teams are close by now (88% of the best one).
- **Captain Kaboom and Cordelia** deal less than Tinsley while they stun.

All 5,844 combinations of a main damage dealer and three others were played, so nothing better is hidden from it. Playing a few percent faster or slower already moves a team by 3 to 6%, so smaller differences mean nothing.

## What is estimated

- How long some attacks take, and that everything takes a fifth longer while the boss is awake.
- A boss attack to parry or dodge every 6 seconds.
- Which Ending Effects everybody has: four kinds with three dots each.
- The energy of some of Cordelia's, Skink's and Tinsley's attacks, taken from similar characters.
- Red Rose's attack times and how fast they fill a Resonance.
- The loss without healing or protection: a rule of thumb.

## Weak spots

- "Phase Transition", a bonus for three different attributes: sources contradict each other, so it isn't counted.
- Bloodline Feud raises either the chance or the strength of a Resonance's critical hits. Sources differ; here it is the chance.
- Not played: Catalysts, groups of enemies, extra copies of a character (Psyches), the small Ultimate energy of Farewell's Kite Shield.
