# Zenless Zone Zero

**State:** working, on our own calculator: 67 agents, 540 known teams and 164 of its own. The Storyteller is missing, because nothing is known about their abilities. Cecilia, Hugie and Kafka come from the test version and can still change.

- **Team size:** 3. Bangboo aren't covered yet.
- **The fight:** 180 seconds in real time against one boss without a weakness. Who stands in front, stuns, anomalies, Disorder, parries, chain attacks, energy and ultimates are all played (`../core/live.ts`).
- **Everybody has:** level 60, the best A-rank W-Engine at full rank that was found for them, a 4+2 set of discs and 24 good rolls. S-rank agents have no Mindscapes, A-rank agents all six.
- **Sources:** formulas checked against [zzz_calculator](https://github.com/ZztIsolation/zzz_calculator) (MIT). Damage, stun, energy and build-up of every attack are the game's own numbers. Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only.

| File | What is in it |
| --- | --- |
| `kits.txt` | what every agent does, as short facts (`../core/KITS.md`) |
| `moves.json`, `base.json`, `numbers.json` | the game's numbers, made by `../tools/zenless-numbers.ts` |
| `gear.txt`, `gear-names.json` | disc sets and A-rank W-Engines |
| `rules.ts` | how damage comes together, and our estimates |
| `team.ts`, `index.ts`, `data.ts` | dress a team, let it fight, hand it to the shared part |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `builds.json`, `better.json`, `strengths.json`, `learned.json` | results |

## Making it again

```
node logic/tools/turns.ts zenless gear
node logic/tools/turns.ts zenless sweep <trials> 250
node logic/tools/turns.ts zenless own <trials> 40      # until "a new best for 0"
node logic/tools/turns.ts zenless check <trials>
node logic/tools/turns.ts zenless finish <trials>
```

About four minutes on four cores. Delete the trials file first when a kit or a rule has changed.

## How well it does

- The better of two teams it has never seen is named right about 97% of the time, once it has learned.
- Against how real teams did in the two endgame modes: about 66% (68% and 64%). The two modes agree with each other 78% of the time. The estimates below were chosen to fit these same results, so this isn't a blind test.

## What is estimated

- Stunning a boss takes 13,000 daze and lasts 12 seconds. An anomaly needs 2,500 build-up and 2% more every time. Teammates get a quarter of the ultimate charge. The boss strikes every 6 seconds.
- How long an attack takes is worked out from the energy and charge it gives.
- The potentials of older agents count as complete.
- Guessed effects: Boisterous Echoes, Candlelit Scheme, how fast gashes build up, how strong Remielle's reaction is, details of the three leaked agents.

## Weak spots

- Too high: Ye Shunguang, Miyabi, Jane Doe, Vivian, Zhao. Too low: Roxy, Rina, Velina, Koleda.
- Real results depend on what the current bosses are weak to. Here nobody has that advantage.
