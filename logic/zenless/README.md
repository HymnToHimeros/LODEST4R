# Zenless Zone Zero

**State:** working, on our own calculator: 67 agents, 540 known teams and 20 of its own. The Storyteller is missing, because nothing is known about their abilities. Cecilia, Hugie and Kafka come from the test version and can still change.

- **Team size:** 3. Bangboo aren't covered yet.
- **The fight:** real time against one boss without a weakness. Nobody knows when a fight ends, and an ultimate just before or after that moment changes a lot, so what counts is the average over 100, 120, 140, 160 and 180 seconds. Who stands in front, stuns, anomalies, Disorder, Vortex, parries, chain attacks, energy and ultimates are all played (`../core/live.ts`).
- **Everybody has:** level 60, their own W-Engine once, a 4+2 set of discs and 24 good rolls. Limited S-rank agents have one copy. The six standard ones have two (our assumption: after a year of pulls most players have more than one), A-rank agents all six. A set that helps the whole team is worn by one person only.
- **Sources:** formulas checked against [zzz_calculator](https://github.com/ZztIsolation/zzz_calculator) (MIT). Damage, stun, energy and build-up of every attack are the game's own numbers. Teams come from [Prydwen Institute](https://www.prydwen.gg), names and links only. Whole fights are compared with the free calculator [zsim.cc](https://zsim.cc), whose numbers aren't stored here.
- **Measured by players**, and used instead of guesses:
  - attack times, energy and charge for many agents, wind and Vortex, Disorder, Decibels: 波波獭 and 新都快讯 ([collection](https://www.miyoushe.com/zzz/collection/2996079), [wind](https://www.miyoushe.com/zzz/article/76887210), [Disorder](https://www.miyoushe.com/zzz/article/60910355), [Decibels](https://www.miyoushe.com/zzz/article/61443155))
  - how anomalies take their strength: [17173](https://news.17173.com/content/11052024/114808835.shtml) and 666bj on [NGA](https://bbs.nga.cn/read.php?tid=44468012)
  - single agents: [Promeia](https://www.miyoushe.com/zzz/article/75396175), [Alice](https://www.miyoushe.com/zzz/article/67856296), [Banyue](https://www.miyoushe.com/zzz/article/71564608), [Ye Shunguang](https://www.miyoushe.com/zzz/article/72178543), [Velina](https://www.miyoushe.com/zzz/article/76887283), [Burnice](https://www.miyoushe.com/zzz/article/58606631), [Norma](https://www.miyoushe.com/zzz/article/76413135), [Cissia](https://www.miyoushe.com/zzz/article/74630572), [Severian](https://www.miyoushe.com/bh3/article/79488222), [Roxy](https://www.hoyolab.com/article/46982088), [Claret](https://mobalytics.gg/zzz/builds/claret-build), [Yuzuha](https://mobalytics.gg/zzz/builds/yuzuha), [Soldier 0 Anby](https://www.taptap.cn/moment/648548417978502405)

| File | What is in it |
| --- | --- |
| `kits.txt` | what every agent does, as short facts (`../core/KITS.md`) |
| `moves.json`, `base.json`, `numbers.json` | the game's numbers, made by `../tools/zenless-numbers.ts` |
| `gear.txt`, `gear-names.json` | disc sets, A-rank W-Engines and everybody's own one |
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

Checked against how real teams did in the two endgame modes. A third of the main fighters were set aside first and only looked at in the end, so they say how good it is with somebody new.

| | before (31 December) | now |
| --- | --- | --- |
| good real teams that come out good, main fighters used for tuning | 23 of 45 | 37 of 45 |
| the same, main fighters set aside | 10 of 14 | 10 of 14 |
| the better of two real teams named right, used for tuning | 66% | 86% |
| the same, set aside | 55% | 78% |

- "Good" means: within 7% of the best score that main fighter reaches in real runs. Real scores grow much more slowly than damage, roughly with its cube root (estimated), so 20% less damage is 7% less score.
- The test isn't perfectly blind: the estimates below were first chosen with all real results, and the abilities of five set-aside agents (Hugo, Banyue, Velina, Ye Shunguang, Burnice) were corrected from the game's texts and players' measurements.
- The two modes agree with each other about 78% of the time, so a few teams more or less are chance.

## What is estimated

- Stunning a boss takes 13,000 daze, and 150 more every time. It lasts 12 seconds and a second more for every chain attack. The boss strikes every 5 seconds, and not while it is stunned.
- Where nobody measured it, the time an attack takes is worked out from the energy and charge it gives. Teammates' attacks keep the one in front waiting for 60% of their time.
- The potentials of older agents count as complete.
- Norma's turrets: the text can be read as one or two hits. One fits what players measured.
- Guessed effects: Boisterous Echoes, Candlelit Scheme, details of the three leaked agents.

## Weak spots

- Too high: Miyabi, Promeia, Alice, Yixuan. Too low: Severian, Pyrois, Nekomata, Nicole, Burnice a little.
- Good real teams that still come out lower than they should mostly have cheap A-rank partners: their real results are close to the best, in damage they are well behind.
- Real results depend on what the current bosses are weak to. Here nobody has that advantage.
