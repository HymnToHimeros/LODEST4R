# Wuthering Waves

**State:** working, on our own calculator: 63 characters, 363 known teams and 160 of its own. April, Cairn, Gordia, Iya and Simulsys are missing, because nothing is known about their abilities. Lucielle isn't out yet and can still change.

- **Team size:** 3
- **The fight:** 120 seconds in real time against one level 90 boss with 10% resistance. The three take turns: whoever's Concerto Energy is full leaves with their Outro, and the next one comes in with their Intro. The main damage dealer comes last. Energy, cooldowns, negative statuses, coordinated attacks from behind and Tune Break are all played (`../core/live.ts`, "relay").
- **Everybody has:** level 90, skills at 10, the best fully refined 4-star weapon that was found for them, a set of Echoes and 16 average good rolls. 5-star characters have no copies, 4-star ones and Rover all six.
- **Sources:** damage, energy, Concerto Energy and off-tune value of every attack are the game's own numbers, read from Nanoka. Negative statuses and Tune Break: the [fan wiki](https://wutheringwaves.fandom.com). Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only.

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`) |
| `moves.json`, `base.json` | the game's numbers, made by `../tools/waves-numbers.ts` |
| `gear.txt`, `gear-names.json` | 39 Echo sets and 42 four-star weapons |
| `rules.ts` | how damage comes together, negative statuses, and our estimates |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts wuthering-waves gear
node logic/tools/turns.ts wuthering-waves sweep <trials> 300
node logic/tools/turns.ts wuthering-waves own <trials> 40      # until "a new best for 0"
node logic/tools/turns.ts wuthering-waves check <trials>
node logic/tools/turns.ts wuthering-waves finish <trials>
```

About one minute on four cores. Delete the trials file first when a kit or a rule has changed.

## How well it does

- The better of two teams it has never seen is named right about 99% of the time, once it has learned. That only says it knows its own calculator well.
- There are no real results we may use for this game. Compared with how guides rate the characters: helpers come out in the same order 85% of the time, main damage dealers 66%. The estimates below were adjusted while looking at the same guides, so this isn't a blind test.
- Teams that guides list beat 73% of random teams with the same main damage dealer, on average.

## What is estimated

- How long an attack takes: worked out from its off-tune value.
- A boss is thrown off balance after 2,200 off-tune, with a pause of 10 seconds, and what Tune Break attacks are worth.
- How strong Fusion Burst, Glacio Chafe and Electro Flare are. Spectro Frazzle, Aero Erosion and Havoc Bane follow the wiki.
- How fast a character's own gauges fill with ordinary attacks. Those are the counters in `kits.txt`.
- How often the effects of sets and weapons are there: the factors in front in `gear.txt`.

## Weak spots

- 4-star weapons for everybody hold back the newest main damage dealers, who are made for their own weapon: Hsin, Hiyuki, Jinhsi, Qingxiao, Cartethyia. Counting the weapons somebody owns is the next step.
- Probably too high: Danjin, Changli, Chixia, and Phrolova as a second damage dealer.
- Nobody plays for the short animation cancels of experts.
