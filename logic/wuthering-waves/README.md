# Wuthering Waves

**State:** working, on our own calculator: 63 characters, 364 known teams and 11 of its own. April, Cairn, Gordia, Iya and Simulsys are missing, because nothing is known about their abilities. Lucielle isn't out yet and can still change.

- **Team size:** 3
- **The fight:** 120 seconds in real time against one level 100 boss with 20% resistance, like in the newest endgame. The three take turns: whoever's Concerto Energy is full leaves with their Outro, and the next one comes in with their Intro. Energy, cooldowns, negative statuses, coordinated attacks from behind and Tune Break are all played (`../core/live.ts`, "relay").
- **Everybody has:** level 90, skills at 10, their own weapon once (or the best other one that was found), a set of Echoes that suits the partners, and 16 average good rolls. 5-star characters have no copies, the five you get from the standard banner two, 4-star ones and Rover all six.
- **Who the main fighter is:** the one the others help. Nobody is, while somebody else in the team deals more than twice as much. Iuno and Suoming can be both, and have gear for both.

## Sources

- Damage, energy, Concerto Energy and what each attack does to the enemy's guard: the game's own numbers, read from Nanoka.
- How long attacks take: measured frame by frame by the players behind [I.R.I.S.](https://iriscalcs.moe). Only these seconds are in here (`seconds.json`), none of its results. Thank you.
- Negative statuses and Tune Break: the [Wuthering Waves Wiki](https://wutheringwaves.wiki.gg), pages "Negative Status" and "Tune Break".
- Teams: [Prydwen Institute](https://www.prydwen.gg), names and links only.

| File | What is in it |
| --- | --- |
| `kits.txt` | what every character does, as short facts (`../core/KITS.md`) |
| `moves.json`, `base.json` | the game's numbers, made by `../tools/waves-numbers.ts` |
| `seconds.json` | how long each attack takes, and when it can be broken off |
| `gear.txt`, `gear-names.json` | 39 Echo sets, 43 weapons that belong to somebody, and 52 others |
| `rules.ts` | how damage comes together, negative statuses, Tune Break |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts wuthering-waves gear                 # twice, because everybody's gear depends on the partners'
node logic/tools/turns.ts wuthering-waves sweep <trials> 300
node logic/tools/turns.ts wuthering-waves own <trials> 40      # until "a new best for 0"
node logic/tools/turns.ts wuthering-waves check <trials>
node logic/tools/turns.ts wuthering-waves finish <trials>
```

About twelve minutes on four cores. Delete the trials file first when a kit or a rule has changed.

## How well it does

Nine of the 33 main fighters that guides write about were set aside before anything was corrected: Carlotta, Cartethyia, Danjin, Encore, Hiyuki, Sigrika, Xiangli Yao, Yangyang: Xuanling and Zani. Their teams were only compared once, at the very end.

| | before | now | set aside, before | set aside, now |
| --- | --- | --- | --- | --- |
| A guide's best team comes out at 80% of our best or more | 19 of 24 | 23 of 24 | 5 of 9 | 9 of 9 |
| The better of two teams in one guide named right | 73% | 79% | 65% | 84% |
| The better of two main fighters named right | 58% | 95% | 59% | 97% |

- A second check that has nothing to do with the guides: 871 teams that I.R.I.S. played out move by move. Of two teams with the same main fighter the better one is named right in 89% of all pairs, and in 92% for the fighters set aside. Where the two differ by more than 5% it is 94% and 96%.
- 54 of those fights were compared blow by blow while correcting. Ours land 2% higher on average, and usually within 7%. These comparisons included some fights of the fighters set aside (only how single attacks hit, not which of their teams is better).
- There are no real clears we may use for this game.

## What is estimated

- How fast a character's own gauges fill with ordinary attacks. Those are the counters in `kits.txt`.
- Six weapons and sets with a factor in front in `gear.txt`, for effects that are only there some of the time.
- That every main Echo is ready again after 20 seconds. Some need 25.

## Weak spots

- Teams with Jiyan, Jinhsi, Phoebe and Camellya come out 14 to 21% stronger than in the second check, Hsin's a little weaker.
- Changli as a helper is too weak by about a seventh.
- Guide teams that still come out under 80% are mostly the cheap versions (without limited 5-star helpers), and two "best" ones: Jiyan with Iuno and The Shorekeeper, and Hsin with Rover: Electro and Suisui. In both the second check agrees with us.
- Nobody plays for the short animation cancels of experts.
