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

## Turn by turn

Star Rail needs a few words of its own (`fight.ts`):

- `tech:` is a Technique everybody can use before the fight, `tech1:` one that opens the fight or lays down a field: only one of those counts in a team, the main fighter's first. `skill!` in `use` is an ability they always use when its condition holds, however few Skill Points are left. `sp0` in an ability: it costs no Skill Point. `cost:` is an ultimate that needs another amount than the full bar, `over=80` energy that can be saved up beyond it.
- `energy 8 fix` doesn't grow with Energy Regeneration. `energy 4 who` and `charge+1 who` go to whoever set off the event.
- `adv 100 partner+` also moves the partner's summons, `adv 50 @numby` a clock of their own, `adv -10 @wing` slows it. `turn partner` is an extra turn right away, `again partner` the partner's last Skill once more without paying for it, `hold self ult` no turns but ultimates, `hold allies` sends the others off the field, `go` brings them back.
- `used skill` says that something counts as using a Skill. `shield` and `heal` are different things: `on healed` hears only healing, `on tended` both.
- Before an ability's hits: `on pre-ult`. About the main fighter: `on partner-skill -basic -ult -attack -turn`. Somebody else: `on ally-…`. Everybody: `on any-…`. A helper's ability that helped the main fighter: `on aid`. The end of a turn: `on end`, `on any-turnend`. Any moment in between: `on act`.
- Weakening an enemy: every ability counts once, whatever it does (`on debuff`, `who` did it, `ult` is 1 for an ultimate). `sap` is a weakening without a number, such as slowing down; `sap 0.5` while the enemy acts says how often.
- Damage over time: `on dot` tells `count`, how many pieces an enemy takes, and `reach`, on what part of the enemies. `burst 80 one` sets it off on one enemy, `ticked 1` adds a piece of their own.
- Elation: `joy 90 split` is joy damage, `aha` brings Aha's turn closer, `punch 5` adds Punchline, `bang+20` Certified Banger, `on elation` answers an Elation Skill, `on ally-banged` somebody else's new Certified Banger, `maxsp=3:elation` in a Light Cone gives up to three more Skill Points, one for each Elation character.
- Readable: `summoned`, `crowd` (everybody on the field, memosprites too), `shredded` (somebody lowers the enemy's defence), `spmax`, `who.same` (the same element), `who.paired` (somebody else has their path), `who.counter` (their ultimate needs no energy), `p.cr` and `who.hp` a stat of theirs.
- What abilities set off comes after the rest of a rule: in `on lord: do swing; stk=3` the swing would see 3. Write what belongs to the ability into the ability.
- "Lasts 2 turns" counts at the end of the turns of whoever has it. A boost given at the start of a turn loses one right away.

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
- `hold:` in a kit keeps the ultimate back as long as it is true. `shut 25` ends the stun and leaves a quarter of it. `ult=2000` in the first line: their ultimate needs less than the full bar.
- `copies` is how many copies somebody has (`standard` agents two, A-rank six, limited ones none), so `+dmg 20 self if copies>=2` belongs to the second copy.
- `got.sf` is what the team adds to a stat. Somebody who has none of their own can only use that.
- `==` in front of a gear effect's name: it counts once in a team, however many wear it. Sets that help everybody are worn by one person only (`dress.ts`).
- `each` after the stacks (`x3 each`): every stack runs out by itself, and a new one takes the place of the oldest. Without it a new stack gives all of them their full time again.
- Two lines of one piece of gear with the same text share their stacks. If they shouldn't, write the number a little differently (`1*19.2`).
- There is no "not": write `x==0`. `+` between two conditions is "or", `&` is "and".
- Nobody knows when exactly a fight ends, and an ultimate just before or after that moment changes a lot. So some games count the average over several lengths (`ends` in their `rules.ts`).

## Taking turns

Wuthering Waves uses a few more words (`live.ts`, "relay"):

- `intro` and `outro`. With 100 Concerto Energy somebody leaves, unless `hold` says they aren't done yet. They wait up to 1.5 seconds for an ability with a long cooldown that is nearly back. So filling up with basic attacks needs a condition (`basic if dec<99`), or they never leave. `dec` is how much Concerto Energy there is, `con 20` gives some, `con 0-80` costs some.
- `next 14s` is a boost for whoever comes in, until they leave. `partner 14s` reaches the same one but lasts its full time. `front` is whoever is on the field at that moment ("active character"). `each.hack` is everybody with that flag, `allies.hack` everybody else with it.
- `wait 25` is a cooldown, `sooner ult 4` takes 4 seconds off it. `t3.6` is how long the whole ability takes, otherwise it is added up from `seconds.json`. A string of attacks with its own time is broken off when an ability with a long cooldown comes back. Ultimates that stop the clock take `t0.05`. Every kit needs an ability called `basic`.
- `energy 10 self` is a gift and stays as it is. `energy 12 hit` is an attack's energy: it grows with Energy Regeneration, and the others get half.
- `mark frazzle 3` puts a lasting status on the enemy, `mark frazzle 0-1` takes one away and tells everybody `used`, `pop erosion 1` sets it off at once, `flick frazzle 0.5` hits like the status would without using it up. `foe.frazzle` counts them, `on frazzle` answers when somebody puts one there, `+early 3 all on=frazzle` makes room for three more.
- `on cast-skill` hears who uses a Skill, `on deals-skill` who deals damage with one. `tell cast-echo` says that something else counts as using an Echo. `on any-echo` hears everybody: `mine` if it was their own, `real` if it was an Echo itself.
- `passes: uni>0` lets somebody leave without Concerto Energy ("Unison"), `passed` is 1 for whoever came in that way, `stayed` how many seconds somebody has been in front.
- Every attack wears down the enemy's guard by the game's own value, `z480` for one that isn't on the list. `+wear 242 self now` is for an enhanced version that does more, `press 50` fills half the gauge, `+bu` makes it fill faster. A moment after it is full the guard breaks: `on tune`, and `tuned` is 1 for a while.
- Flags for who answers a break: `cnc` (Concord), `rup` (Rupture), `str` (Strain), `burst`, `hack`. Somebody who can answer in two ways picks one in `start`, depending on the partners. What answers does ignores defence.
- Flag `both`: usually a helper, but can be the main fighter too. They have gear for both.
- Kinds: `amp` damage amplified, `tbb` Tune Break Boost, `mult` the attack's own multiplier, `final` total damage, `vuln` what the enemy takes more. Two boosts of one kind add up, different kinds multiply. Statuses and breaks only take the amplification made for them.

Gear (`gear.txt`) uses the same words. The first line of the file explains what stands in front of each piece. `who.set-moonlit` asks what somebody else wears.

## Everybody on the field

In Endfield all four fight at once. One is controlled, the others attack by themselves. They share Skill Points, and combo skills answer what happens in the fight (`live.ts`, "squad"; the enemy's states are in `foe.ts`).

- `cost 100` is what a battle skill takes from the shared Skill Points, `sp+15` gives some, `back 30` gives some back without the energy that comes with spending. `wait 9` is a cooldown.
- `inflict heat` puts an Arts Infliction on the enemy: the same element again bursts, another one reacts. `take arts` removes them. `react cryo 2` forces a reaction at that level: it does no damage by itself, and can say how long it holds (`25`), how much further resistance falls (`x1.1`) and that physical damage counts more as well (`wide`). What is special about every reaction of somebody's, however it comes about, stands in `makes: nature 25 x1.1; electric wide`.
- `vulnerable` adds a stack, `lift knock` need one and add one, `crush breach` use them all up. `again` repeats an ability's hit, `link` gives the Link bonus to the next skill.
- `cue` offers the combo skill for 6 seconds. While it is cooling down the offer is lost. `lock` on a combo holds it back, `hold` does so for an ultimate, `hasten` shortens a cooldown.
- Time: `t3.2` is how long an ability takes, `still0.6` how much of it stops everybody (an ultimate's picture), `lands4.47` when the last blow of a string lands. What comes after that is recovery, which the next ability cuts short. In the first line `gives=19` is what this character's last blow gives in Skill Points, `fin=2.5` how long their finisher takes.
- Events: `on inflict burst react took vuln final sp node open struck finish soften amped`. `on state` hears every Vulnerable, Lift, Knock Down, Crush and Breach, `on status` only those that did more than open the enemy up, `on broken` only Crush and Breach. `mine` says this character caused it, `el.heat el.physical el.arts` what it was, `by.combo` the ability it came from, `n` how many.
- Readable: `foe.heat foe.vuln foe.shock` and the like, `soft.heat` whether anything makes the enemy take more of an element, `frail.heat` how much in percent, `sp`, `links`, `need` (how many stacks the team waits for before it uses them up: it tries one to four), `strike` (the enemy is about to hit), `ripe` (the open wound is about to close), `cool.combo` seconds until an ability is back, `spends.crushes` how many of those who spend Skill Points have that flag, and `int0 str0 agi0 wil0` for attributes.
- `+vuln` the enemy takes more of an element, `+amp` damage amplified, `+final` damage taken, `+mult` an ability's own multiplier.
- Damage counts as one kind only: what `as=` says, or else the ability it belongs to. `as=crush` grows with Arts Intensity like a Crush does.
- Lines: `idle:` while this is true they don't attack by themselves, `changed:` while this is true they can't do a finisher.
- Flags in the first line: `help` or `lead`, `blade` basic attacks are physical, `first` their skill goes first when it is ready, `selfish` only their own skills fill their ultimate, `breaks` and `crushes` for who builds up stacks and who uses them.
- Stacks of most weapons and sets run out one by one: `+atk 8 self 20s x3 each`.
- Each real piece of gear is a line of its own: `# id piece set=… slot=gloves p.heat=…`. `only=name` is for a piece nobody else may wear.

## Swapping all the time

In Silver Palace people swap so fast that attacks overlap (`live.ts`, "swaps"):

- `@skill` is an attack from the game's `moves.json`: multiplier, stun, energy, seconds and how much it fills the Resonance. `s0.6` is when somebody else can take over while the attack finishes.
- `use` lists what somebody does, best first. `ta` in it means: come in with the Tactical Assault when the one in front has full Reactor Energy. `counter` answers an attack that was parried, `exec` is the Execution while the enemy is stunned.
- An ordinary string of attacks is played in halves. `scale` is the part that was played, so what it gives is multiplied with it.
- `hold` says when the main fighter acts first and stays in front.
- `on ring` answers a Resonance, `on open` a stun, `on ally-ta` somebody else's Tactical Assault. `/24` is a cooldown.
- Kinds: `expl` Break Exploit, `be` Break DMG, `rpen` Resonance penetration, `rcr` and `rcd` its own CRIT Rate and CRIT DMG. `worn` is the Vulnerability the enemy has built up.
- A gear effect whose name starts with `==` counts once in a team, however many wear it.
- `p.ignis=30` on a piece of gear only helps somebody of that element.
- A Resonance takes what came first out of the gauge. Everybody who filled it counts by their part with the boosts they had at that moment, and what weakens the enemy counts when it strikes.
- Helpers don't repeat an ability whose boost for the team is still running: the calculator tries how many seconds may be left.
