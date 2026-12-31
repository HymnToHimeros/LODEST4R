# Adding a character or a game

Genshin is the example to follow. Private files are in the project folder `logic-core/<game>/`, with the same three folders everywhere: `guides` (collected pages), `kits` (skill numbers, simulator versions) and `results` (raw fights).

## A new character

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
