# Adding a character or a game

Genshin is the example to follow. Private files are in the project folder `logic-core/<game>/`, with the same three folders everywhere: `guides` (collected pages), `kits` (skill numbers, simulator versions) and `results` (raw fights).

## Who decides

Most new characters are a twist on something that exists: other numbers, a new mix. Those are added without anybody being asked. A person is needed only when there is a kind of ability no game had before.

- **The kit can be written with the words the calculator knows** (`core/KITS.md`): add it, let it fight, publish it.
- **It can't**: that is the new kind of ability. Say in one or two sentences what is new and ask. The word is then added to the calculator once and works for everybody after that.
- **Check on its own**: every number of the kit must be found in the ability text, and the results are laid next to known teams of the same role. Only a clear outlier is held back and shown to a person.

## The weekly task, and the tools it uses

[TASK.md](TASK.md) is the whole way, step by step. The tools, all in `logic/tools`:

| Tool | What it does |
| --- | --- |
| `news.ts` | says who is new, who came out and whose abilities changed, and takes in newer data from the server |
| `kit.ts` | shows somebody's abilities with the numbers at the right level, and what changed since the version written down. For test versions it compares the Chinese text, because the English one is renewed later |
| `zenless-numbers.ts`, `waves-numbers.ts` | take the numbers of every attack from the game's own tables |
| `known.ts` | enters teams a guide names |
| `own.ts` (Genshin: `own-full.ts`) | measures what other weapons, sets and stats are worth, for people's own gear |
| `changed.ts` | compares with before and says what is hard to believe |
| `pack.ts` | writes `made.json`, and the files for the server. Needed after every change |

Four marks in `characters.json`: `out` is the day somebody comes out, `seen` the test version their abilities were read from, `waits` says that they can't be in a team yet because of a new kind of ability, and `until` names the running version whose abilities are written here while the next one changes them. When `seen` moves on, renew the attack numbers too, not only the abilities.

## A new character

**A game on our own calculator (Star Rail, Zenless, Wuthering Waves, Endfield, Silver Palace).** Write the kit in `<game>/kits.txt`, check its numbers against the ability text, add the line to `characters.json` and base values to `base.json`, then run the five commands in that game's `README.md`. That is all.

**Genshin**, which still uses an outside simulator:

1. Save the kit in the private `kits` folder, with the game version in the name. For a leaked one, use the test version and put it under `kits/leaked`.
2. Add a line to `<game>/characters.json`: name, element, weapon or role, rarity, whether they keep a team alive (`stays`: 2 fully, 1 partly, 0 not). A leaked one also gets `"unreleased": true`. Remove that on release.
3. Check whether the simulator knows them. If not, write them from the kit, following a similar character. For Genshin that is `kits/simulator`.
4. Write how they are played in `<game>/playbook.txt`: one line per way of playing, and an extra `with-somebody` line if a partner changes it.
5. Add new known teams to `<game>/known.json`, or run `tools/collect.ts` again for the other five games.
6. Let them fight: random teams with them, then the core's own ideas until nothing gets better, then full fights, then gear.

   ```
   node logic/tools/explore.ts <gcsim> <results> <trials> sweep 60 new-one
   node logic/tools/explore.ts <gcsim> <results> <trials> own 40        # until "a new best for 0"
   node logic/tools/finds.ts <trials> 8
   node logic/tools/run.ts <gcsim> <results>
   node logic/tools/run.ts <gcsim> <results> again                      # twice, see "With the search" below
   node logic/tools/strengths.ts <results>
   node logic/tools/learn.ts <trials> <results>
   node logic/tools/steps.ts <gcsim> <results>
   node logic/tools/gear.ts <gcsim> <results> <weapons> <sets>
   ```
7. Check: `learn.ts <trials> check`, the comparison with guides, `npm test`. Then copy the raw results back to the private folder.

## Reading a kit: what went wrong before

Every line here was a real mistake in one of the six games. Go through them for every new character.

**In the text**
- Read how guides play the character as well, not only the ability text. Limits of counters, gains "per hit", full resources at the start of a fight and energy that an ability gives directly often stand only there.
- "When somebody uses" and "when somebody deals damage" are different things. So are healing and shielding, "the active character" and "everybody", "self" and "all allies". When guides contradict each other about who gets a boost, the game's own Chinese or Japanese text usually settles it.
- A talent that says "when X causes this state" counts for every way the state comes about, not for one ability.
- Look for two versions of one ability, for enhanced attacks that stand in the list as an entry of their own, for talents that raise attributes, and for a free upgrade an older character got.
- One button press can be several "uses", and one of our moves several button presses.
- An ability that answers an enemy attack can't be used at will.

**In the numbers**
- A name the calculator doesn't know counts as nothing. `tests/words.test.ts` finds those.
- The same boost written in two places counts twice, or once, depending on how it is written. Compare single hits to find doubled or missing ones.
- Percentages need the right base: attack boosts in a fight often count from character and weapon only.
- When the game's own lists leave out a cost, don't fill in the usual one. Look it up in a guide. Pyrois' skill costs 40 energy instead of 60, and their ultimate needs two thirds of the usual charge.
- "Lasts N turns", counted from the start of a turn, is one turn short. A counter that is reset before the ability reads it is always 0.
- Stacks may run out one by one or all together. The text says so, or a guide does.
- A boost for using up stacks may already count for the blow that uses them up. Whoever weakens the enemy goes before whoever cashes in.

**In the fight**
- Only attacks that really happen take time. Nobody is struck while the enemy is stunned. Time that stands still stops resources, and sometimes cooldowns go on.
- Measure how long main fighters wait. More than a twentieth of the time means they are played wrongly.
- Helpers don't repeat a long ability while its boost is still running.
- But they come back for a short one. In Genshin nobody returned to use a skill a second time, so some bursts were ready in every other round only. Tartaglia's best-known team came out a fifth too weak because of it.
- Fights of different ways of playing must last equally long, or the one with the full energy bars at the start wins.
- Check that every way of playing exists. Somebody who is a helper here may be a main fighter in the guides.
- A partner can change how somebody else fights. Xianyun is there so that others jump and plunge, but sixteen Genshin characters kept fighting normally next to her. Her teams came out a quarter too weak, Freminet's with half the damage. Read the guides of helpers with that question in mind.

**With gear**
- Use real pieces and real main stats, and check the sum against pictures of finished characters.
- Look whether the character's own weapon is there. Own weapons were missing in three games.
- Everybody gets weapons of the same kind. Two Genshin characters carried 5-star ones while all others had 4-star ones, and two misspelled names in a list turned weapons people own once into fully refined ones.
- What suits depends on the partners: who wears the set that helps everybody, and whether somebody else already does.

**With the search**
- The calculator tries out what suits a team: gear, timing, who is in front for how long. Such a search can settle for something much worse than what is possible, and then a good team looks bad although every number is right.
- Genshin: two searches from different starts were more than a tenth apart in one team out of thirteen. So every team is searched twice and the better fight counts.
- Silver Palace: a fixed list of ways to share the time missed the good one by a tenth or more in one team out of eight. Now the best ways of the list are changed step by step for as long as that helps (`core/ways.ts`). In Endfield, Wuthering Waves and Zenless the same test found 1% or less on average.
- Star Rail: speeds that fit together are worth 2 to 19% of a team, and guides take them for granted. So in every team that is listed, everybody gets the speed that suits these partners. Real results agree with that better than with one speed for all teams.
- Offer everybody the obvious things, too. Genshin's main fighters never tried the weapon that gives energy. Once they did, one team in four of Ayato's, Itto's and Xiao's got 2 to 22% stronger.
- Compare only what was played with the same care. Ideas for an account were played without tuning their speeds and looked 7% weaker than they are. Genshin's other weapons were tried with the usual timing instead of the team's own, and everybody seemed to need energy: Itto was told to take an energy weapon instead of his own.
- Judge somebody in the role they usually have. Bennett deals the most damage in four of his five hundred teams, and weapons were suggested to him for those.
- To test it, take some fifty teams by chance, let a much wider search run on them, and look how much it finds. The same effort goes into the guides' teams and our own.

**Afterwards**
- Compare where a main fighter's damage comes from with the guides' own calculations, not only how much it is.
- Swap one helper for another in the same team, in ours and in the guides' order. That shows whose value is wrong.
- Our own ideas can beat the guides' teams after a correction, and then fewer guide teams count as good although nothing got worse. Compare with the guides' best team as well.

## A new game

1. Make the private folder with `guides`, `kits` and `results`, and collect the guides.
2. Teach `tools/collect.ts` how that game's pages write their facts and teams. It makes `characters.json` and `known.json`.
3. Choose what works out the damage. First look for an open program made for that game and read its licence. If there is none, write our own from the kits and the game's damage formula.
4. Write the game's `README.md`: team size, what decides its fights, what works out the damage, what isn't covered.
5. Write its playbook, then follow the steps for a character with everybody in it.
6. `core/` stays free of any game. If a game needs something new there, it must make sense for the others too.

## Before anything goes out

- `npm test` checks in every game that no team of the core's own is worse than the guides' teams (`tests/sense.test.ts`, rules 6 to 8 in `RULES.md`). Collect a new character's known teams first, because they are the floor for the core's own.
- Then read the top teams of every main fighter once, the way a player would, on the page itself. That also shows whether the page still works: once it didn't for two games after a new file was added, although every test passed (`tests/page.test.ts` checks that now).
