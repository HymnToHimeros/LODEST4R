# Arknights: Endfield

**State:** working, on our own calculator: 36 characters, 79 known teams and 25 of its own.

- **Team size:** 4
- **The fight:** in real time against one level 90 boss without resistances. All four fight at once, one of them controlled. Skill Points are shared, combo skills answer what happens, and Arts Inflictions, reactions, Vulnerability, Stagger and finishers are all played (`../core/live.ts`, "squad", and `../core/foe.ts`). A team's result is the average over fights of 90, 105, 120, 135 and 150 seconds, so that nobody profits from an ultimate that happens to be ready in the last second.
- **How a team plays** is tried out: who is controlled, who gets the Skill Points and how many are saved up, whether combo skills wait for the right moment, and who begins. The best way counts. For the teams on the final list, the two best ways are improved step by step as well (`../core/ways.ts`).
- **Everybody has:** level 90, skills at rank 12, the best weapon and the best three-piece set that were found for them, and gold gear pieces that really exist, in the same quality for all. 6-star characters have no potentials, the others all of them. 6-star weapons count with one copy, 5-star ones with all of them. A weapon made for one character is only given to that character.
- **Sources:**
  - the formula, staggering and finishers: [Talos Wiki, damage](https://endfield.wiki.gg/wiki/Damage_calculation), [Talos Wiki, Stagger](https://endfield.wiki.gg/wiki/Stagger), [endfieldhub.org](https://endfieldhub.org/guides/stagger-system), [endfield.pages.dev](https://endfield.pages.dev/guides/damage-formula)
  - how strong Breach, Electrification and Corrosion are and how long they last: [yuanaruru.com](https://yuanaruru.com/endfield-wiki/systems/combat/)
  - how long attacks take, when their blows land, what weapons, sets and gear pieces give, and measured rules such as which boost already counts for the blow that sets it off: [Andre's Bench](https://andresbench.moe) (code MIT, data CC BY-SA 4.0 from the [Talos Wiki](https://endfield.wiki.gg)). Only single facts are used. Its texts and files aren't copied here. Our whole fights are compared with its open simulator, whose results aren't stored here.
  - how teammates and finishers behave, and teams (names and links only): [Prydwen Institute](https://www.prydwen.gg/arknights-endfield/guides/combat-basics)

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`, "Everybody on the field") |
| `base.json` | attributes and base attack |
| `gear.txt`, `gear-names.json` | 30 gear sets, 87 weapons and the gear pieces |
| `rules.ts` | how damage comes together, reactions, and our estimates |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts endfield gear                 # or only for some: gear argent-flow,last-rite
node logic/tools/turns.ts endfield sweep <trials> 500
node logic/tools/turns.ts endfield own <trials> 40      # until "a new best for 0" or nearly
node logic/tools/turns.ts endfield check <trials>
node logic/tools/turns.ts endfield finish <trials>
```

About 15 minutes on four cores, most of it for the gear. Delete the trials file first when a kit or a rule has changed.

## How well it does

There are no real results we may use for this game. So it is checked against the teams the guides list and how they rate the characters. Ten main fighters were set aside first and only looked at in the end, so they say how good it is with somebody new.

| | before (31 December) | now |
| --- | --- | --- |
| guides' teams that come out good, main fighters used for tuning | 26 of 42 | 30 of 42 |
| the same, main fighters set aside | 18 of 38 | 20 of 38 |
| the first team of a guide's list comes out good, used for tuning | 7 of 11 | 7 of 11 |
| the same, set aside | 6 of 10 | 6 of 10 |
| main damage dealers in the order of their rating, used for tuning | 3 of 4 | 4 of 4 |
| the same, set aside | 6 of 12 | 10 of 12 |
| all characters in the order of their rating, used for tuning | 78% | 81% |
| the same, set aside | 58% | 82% |

- "Good" means: at least 80% of the damage of the best guide team with the same main fighter.
- The test isn't perfectly blind: the first estimates were set with the guides open, and the abilities of set-aside characters were corrected from the game's texts and from measured numbers.
- The better of two teams it has never seen is named right 96.8% of the time (19,867 teams tried, a tenth held back). That only says it knows its own calculator well.

## What is estimated

- A boss is staggered after 300 Stagger, 130 more every time, and lies there for 11 seconds. Half of the bosses listed in the Talos Wiki have 300 or less. It strikes somebody every 7 seconds, and not while it is staggered.
- A few attack times nobody measured: Argent Flow's battle skill (1.5 seconds), Mi Fu's moves (about 1), Typhoeus' battle skill, combo skill and ultimate (3.5, 4.5 and 5), Yvonne's ultimate (9.1), Laevatain's battle skill outside her ultimate (1.6), Purrchena's battle skill (1.6), Rossi's combo skill (1.2), and the weapons Twilight and Storm.
- Whose own weapon some new ones are: our reading for Pogranichnik, Ember, Liino, Camille, Gilberta and Ardelia.
- Not played: the small staggers on the way (2.5 seconds), less Stagger right after a quick one, extra Stagger for interrupting a charge, Skill Points for perfect dodges, and cancelling attacks by dodging.

## Weak spots

- **Older guide lists come out low.** Most of the teams that miss (`../MISSES.md`) were put together before Kay, Liino, Camille, Si, Arcane and Argent Flow came out. With one of them the same main fighter does at least a quarter more here. The guides rate those six high too, but still list the older teams as good.
- Yvonne and Da Pan come out higher than the guides rate them, Rossi, Laevatain and the Endministrator lower.
- A few teams more or less are chance: small changes that help nobody in particular move the count by four.
- Not played: groups of enemies, potentials of 6-star characters.
