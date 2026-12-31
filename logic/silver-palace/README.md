# Silver Palace

**State:** working, on our own calculator: 20 characters, 21 known teams and 45 of its own.

- **Team size:** 4
- **The fight:** 180 seconds in real time against one boss with 950 DEF. People keep swapping while attacks finish. Reactor Energy and Tactical Assaults, parries, stuns, Executions, Vulnerability and the seven Resonances are all played (`../core/live.ts`, "swaps"). Every team is played with each main damage dealer and several ways of sharing the time, and the best one counts.
- **Everybody has:** the highest level, the best Motive, gear set and Epiphany that were found for them, and pieces of the same quality. Nobody has extra copies of themselves. 4-star Motives have five copies, 5-star ones one. 5-star Motives made for one character are left out.
- **Not out yet:** Red Rose (announced for 4 January 2027), written from the announced abilities and marked `unreleased`. Take the mark off on release and check the numbers.
- **Sources:** formula, stun and energy: [hakugincalc.com](https://hakugincalc.com), [Icy Veins](https://www.icy-veins.com), [silverpalacemeta.com](https://silverpalacemeta.com), [silverpalace.life](https://silverpalace.life), [silverpalacetracker.com](https://silverpalacetracker.com). Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only. silver_palace_lab names no licence, so nothing of it is used.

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

About three minutes on four cores. Delete the trials file first when a kit or a rule has changed. Once there are too many characters to play every team, add `own <trials> 40` after `sweep`, as in the other games.

## How well it does

- All 5,814 combinations of a main damage dealer and three others were played, so nothing better is hidden from it.
- There are no real results we may use for this game. Compared with how guides rate the characters, 26 of 41 pairs come out in the same order: main damage dealers 10 of 14, stunners 4 of 5, healers 3 of 3, but amplifiers only 9 of 19, no better than chance. The guides were open while the estimates were set, so this isn't a blind test.

## What is estimated

- How long some attacks take, and that everything takes a fifth longer while the boss is awake.
- A boss attack to parry or dodge every 6 seconds.
- Main values and rolls on gear pieces, set so that finished characters look like those on hakugincalc.com.
- The energy of Cordelia's, Skink's and some of Tinsley's attacks, taken from similar characters.
- That "damage amplified" also counts for Resonances.
- The loss without healing or protection: a rule of thumb.

## Weak spots

- Amplifiers: Morgane and Skink come out too high, Susan and Grimm too low.
- Tinsley deals more of the damage than guides suggest, often half of it beside another main damage dealer. Lorin is a little high, Cordelia low.
- The gaps between healers are larger than guides suggest.
- Not played: Catalysts, groups of enemies, extra copies of a character (Psyches).
