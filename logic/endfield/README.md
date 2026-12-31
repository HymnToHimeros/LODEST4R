# Arknights: Endfield

**State:** working, on our own calculator: 36 characters, 79 known teams and 21 of its own.

- **Team size:** 4
- **The fight:** 120 seconds in real time against one level 90 boss without resistances. All four fight at once, one of them controlled. Skill Points are shared, combo skills answer what happens, and Arts Inflictions, reactions, Vulnerability, Stagger and finishers are all played (`../core/live.ts`, "squad", and `../core/foe.ts`). Every team is played with each main damage dealer in control and several ways of sharing the Skill Points, and the best one counts.
- **Everybody has:** level 90, skills at rank 12, the best weapon and gear set that was found for them, and pieces of the same quality. 6-star characters have no potentials, the others all of them. 5-star weapons have all copies, 6-star ones none. 6-star weapons made for one character are left out.
- **Sources:** the formula and base values: [endfield.pages.dev](https://endfield.pages.dev). Gear: [Icy Veins](https://www.icy-veins.com). Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only.

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`, "Everybody on the field") |
| `base.json` | attributes and base attack |
| `gear.txt`, `gear-names.json` | 15 gear sets and the weapons |
| `rules.ts` | how damage comes together, reactions, and our estimates |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts endfield gear
node logic/tools/turns.ts endfield sweep <trials> 500
node logic/tools/turns.ts endfield own <trials> 40      # until "a new best for 0" or nearly
node logic/tools/turns.ts endfield check <trials>
node logic/tools/turns.ts endfield finish <trials>
```

About five minutes on four cores. Delete the trials file first when a kit or a rule has changed.

## How well it does

- The better of two teams it has never seen is named right 96.2% of the time, once it has learned (17,347 teams tried, a tenth held back). That only says it knows its own calculator well.
- There are no real results we may use for this game. Compared with how guides rate the characters, 71% of 464 pairs come out in the same order. The estimates below were set with the same guides open, so this isn't a blind test.

## What is estimated

- How long attacks take, and how much the three others attack by themselves.
- A boss is staggered after 400 Stagger, for 8 seconds, and strikes somebody every 7 seconds.
- A last blow gives back 25 Skill Points.
- How much more damage Electrification, Corrosion and Breach make the enemy take, and how long states last: from memory, not looked up.
- The base attack of some characters: the usual value of their rarity.
- How many shots Yvonne fires during her ultimate (100).
- How often the effects of sets and weapons are there: the factors in front in `gear.txt`.

## Weak spots

- Too low as main damage dealers: Mi Fu (her Crush is hardly used), Argent Flow, Arcane. The calculator doesn't find the best use of their own skills.
- Yvonne and Last Rite get fewer ultimates together than they should.
- Skills that work differently while a character is controlled aren't used for Lifeng and the Endministrator.
