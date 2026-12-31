# Adding a character or a game

Genshin is the example to follow. Private files are in the project folder `logic-core/<game>/`, with the same three folders everywhere: `guides` (collected pages), `kits` (skill numbers, simulator versions) and `results` (raw fights).

## Who decides

Most new characters are a twist on something that exists: other numbers, a new mix. Those are added without anybody being asked. A person is needed only when there is a kind of ability no game had before.

- **The kit can be written with the words the calculator knows** (`core/KITS.md`): add it, let it fight, publish it.
- **It can't**: that is the new kind of ability. Say in one or two sentences what is new and ask. The word is then added to the calculator once and works for everybody after that.
- **Check on its own**: every number of the kit must be found in the ability text, and the results are laid next to known teams of the same role. Only a clear outlier is held back and shown to a person.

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
   node logic/tools/strengths.ts <results>
   node logic/tools/learn.ts <trials> <results>
   node logic/tools/steps.ts <gcsim> <results>
   node logic/tools/gear.ts <gcsim> <results> <weapons> <sets>
   ```
7. Check: `learn.ts <trials> check`, the comparison with guides, `npm test`. Then copy the raw results back to the private folder.

## A new game

1. Make the private folder with `guides`, `kits` and `results`, and collect the guides.
2. Teach `tools/collect.ts` how that game's pages write their facts and teams. It makes `characters.json` and `known.json`.
3. Choose what works out the damage. First look for an open program made for that game and read its licence. If there is none, write our own from the kits and the game's damage formula.
4. Write the game's `README.md`: team size, what decides its fights, what works out the damage, what isn't covered.
5. Write its playbook, then follow the steps for a character with everybody in it.
6. `core/` stays free of any game. If a game needs something new there, it must make sense for the others too.

## Before anything goes out

- `npm test` checks in every game that no team of the core's own is worse than the guides' teams (`tests/sense.test.ts`, rules 6 to 8 in `RULES.md`). Collect a new character's known teams first, because they are the floor for the core's own.
- Then read the top teams of every main fighter once, the way a player would.
