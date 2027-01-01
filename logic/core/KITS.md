# How abilities are written down

Every character is a short list of facts. `notation.ts` reads them, `fight.ts` plays them turn by turn, `live.ts` in real time. Nothing in a list can run as a program, so a list may come from anywhere. If an ability can't be written with these words, it is a new kind of ability: see `ADDING.md`.

```
# name number lead atk crit e=120
start: energy 30
basic: atk 100 b10
skill: atk 160/60 b20/10; +cd 30 self 3t
ult: atk 300 all b20; burning=2; e5
always: +dmg 20 all if burning>0
on turn: burning-1 if burning>0
use: skill
```

**First line.** Name, number in the game's data, what they are in a team (`lead` does the damage, `help`, `stay` and `stay2` keep the team alive), what they grow with (`atk hp def crit break dot joy spd ehr cd be`), and `e=` the energy their ultimate costs. `e=dream:9:12` means a counter of their own: 9 needed, 12 at most.

**Lines.** `basic skill ult` and any other name are abilities. `start` happens once, `always` holds all fight, `on something` answers an event, `use` is what they do on their turn (the first that fits), `lock` says when the ultimate can't be used.

**Damage.** `atk 160/60` is 160% of attack on the target and 60% on its neighbours. `all` everybody, `split` shared out, `x5` five hits on whoever is there. `b20/10` how much of the enemy's Toughness it takes. `as=fua` counts as a follow-up attack. `hp`, `def`, `joy` (Elation), `breakdmg`, `superbreak`, `flat` instead of `atk`. `lendx name atk 300` is an attack somebody else joins with. `joy 20 of who` counts with that person's numbers.

**Boosts.** `+cd 30 partner 2t`: what, how much, for whom (`self partner all allies foes who`, or a name), how long. `t` turns of whoever has it, `c` turns of whoever gave it, `f` enemy turns, `now` this ability only. `x3` stacks, `on=ult` only for ultimates. The same boost written in two abilities is one boost that starts again. It only adds up with `x2` and more.
Kinds: `atk hp def spd cr cd dmg res pen vuln be el eff err true final sb`, and `atkf hpf spdf` for fixed amounts.

**Everything else.** `count+1`, `count=0` own counters. `sp+1` Skill Points. `energy 20 partner`, `adv 100 partner` acts sooner, `delay 15` the enemy acts later, `dot atk 290 2f shock` damage over time, `burst 75` sets it off early, `do other` another of their abilities, `clock name 130` something with its own turns, `heal`, `lose 10 self`, `punch 5`.

**Conditions.** `if` at the end, with `& > < >= <= ==` and `min max floor`. Useful names: `sp foes turns en atk hp spd cr cd be ehr`, `team.nihility` how many, `has.name`, `p.elation` about the partner, `who.archer` about whoever set off the event, `aha.faces` a counter of somebody else.

**Factors in front**, such as `0.5*36`, are ours: how often something is there on average. They are estimates, the other numbers are the game's.

## In real time

- `@ex` is an attack from the game's own list (`moves.json`): damage, stun, energy, charge and build-up. `@basic/1-3` only those hits, `x0.5` half of it, `as=after el=ice` how it counts.
- Boosts last seconds: `12s`. `cost 60` is the energy an ability uses, `t2` the seconds it takes.
- `z100` stun and `u50` build-up for a hit that isn't on the list. `bloom 300` is an extra anomaly hit, `polar 15 32` a Disorder that leaves the anomaly there.
- `quick` lets the next one in, `veil` and `shield` say it happened, `extend 2` a longer stun, `shut 0` ends it, `dec 300` ultimate charge.
- Events: `on tick/2` every 2 seconds, `on ally-act/5` when a teammate attacks, at most every 5 seconds, `on anomaly`, `on disorder`, `on open` when the boss is stunned, `on dodge`, `on enter`.
- Kinds: `imp` Impact, `ap am` anomaly, `daze bu` faster stun and build-up, `ano dis` stronger anomalies and Disorder, `stun` damage while stunned, `shred` defence, `sf sheer` Sheer Force, `lac` the second crit of Sharp agents.
- Conditions: `open left opened anomalies is.fire wind extra front mine`.
- Only attacks that really happen take time, and several hits of one attack take it once. Somebody who is struck parries, unless their first line says `noparry` or `evades`. Those with `parries` block themselves. Nobody is struck while the enemy is stunned.
- Anomalies follow what players measured (sources in `zenless/README.md`). Whoever fills the gauge leaves their strength in it, in proportion. Boosts can be meant for one kind only: `on=ano-electric` the whole anomaly, `on=new-physical` its first hit, `on=dis-ether` a Disorder. `+amf` is anomaly mastery as a fixed amount, `+stirs` what direct hits gain while wind blows. `el=partner` means the partner's element, and `pale` a hit that fills the gauge but doesn't count for how strong the anomaly gets.
- `bloom 300` takes its strength from whoever made the anomaly. `polar 15 32 light` leaves it there, and neither stuns nor gives Decibels.
- `capture 3` keeps the newest anomalies, three at most. `flash 320` sets the kept ones off again, `drop` lets them go, `kept` counts them. `on vortex` answers a Vortex.
- `hold:` in a kit keeps the ultimate back as long as it is true. `shut 25` ends the stun and leaves a quarter of it.
- `copies` is how many copies somebody has (`standard` agents two, A-rank six, limited ones none), so `+dmg 20 self if copies>=2` belongs to the second copy.
- `got.sf` is what the team adds to a stat. Somebody who has none of their own can only use that.
- `==` in front of a gear effect's name: it counts once in a team, however many wear it. Sets that help everybody are worn by one person only (`dress.ts`).

## Taking turns

Wuthering Waves uses a few more words:

- `intro`, `outro`, and `next 14s` for the one who comes in: it ends when they leave. `con 20` gives Concerto Energy.
- `wait 25` is a cooldown. `hold` says when somebody won't leave yet.
- `mark frazzle 3` puts a lasting status on the enemy, `mark frazzle 0-1` takes one away, `pop erosion 1` sets it off at once. `foe.frazzle` counts them, `on frazzle` answers when somebody puts one there.
- Kinds: `amp` damage amplified, `tbb` Tune Break Boost, `bu` off-tune build-up. `tuned` is 1 while the enemy is off balance, `on tune` when it happens.

## Everybody on the field

In Endfield all four fight at once. One is controlled, the others attack by themselves. They share Skill Points, and combo skills answer what happens in the fight (`live.ts`, "squad"; the enemy's states are in `foe.ts`).

- `cost 100` is what a battle skill takes from the shared Skill Points, `sp+15` gives some, `back 30` gives some back without the energy that comes with spending. `wait 9` is a cooldown.
- `inflict heat` puts an Arts Infliction on the enemy: the same element again bursts, another one reacts. `take arts` removes them, `react cryo 2` sets off a reaction at that level.
- `vulnerable` adds a stack, `lift knock` need one and add one, `crush breach` use them all up. `again` repeats an ability's hit, `link` gives the Link bonus to the next skill.
- `cue` offers the combo skill for 6 seconds. `lock` on a combo holds it back, `hold` does so for an ultimate, `hasten` shortens a cooldown.
- Events: `on inflict burst react took vuln status broken final sp node open struck`, `mine` if this character caused it, `el.heat` for the element or kind, `n` for how many.
- Readable: `foe.heat foe.vuln foe.shock` and the like, `sp`, `links`, and `int0 str0 agi0 wil0` for attributes.
- `+vuln` the enemy takes more of an element, `+amp` damage amplified, `+final` damage taken.
- Flags in the first line: `help` or `lead`, `blade` basic attacks are physical, `first` their skill goes first when it is ready, `selfish` only their own skills fill their ultimate.

## Swapping all the time

In Silver Palace people swap so fast that attacks overlap (`live.ts`, "swaps"):

- `@skill` is an attack from the game's `moves.json`: multiplier, stun, energy, seconds and how much it fills the Resonance. `s0.6` is when somebody else can take over while the attack finishes.
- `use` lists what somebody does, best first. `ta` in it means: come in with the Tactical Assault when the one in front has full Reactor Energy. `counter` answers an attack that was parried, `exec` is the Execution while the enemy is stunned.
- An ordinary string of attacks is played in halves. `scale` is the part that was played, so what it gives is multiplied with it.
- `hold` says when the main fighter acts first and stays in front.
- `on ring` answers a Resonance, `on open` a stun, `on ally-ta` somebody else's Tactical Assault. `/24` is a cooldown.
- Kinds: `expl` Break Exploit, `be` Break DMG, `rpen` Resonance penetration, `rcr` and `rcd` its own CRIT Rate and CRIT DMG. `worn` is the Vulnerability the enemy has built up.
- A gear effect whose name starts with `==` counts once in a team, however many wear it.
