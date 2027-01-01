# Genshin Impact

**State:** working: 133 characters, 2,084 known teams and 14 of its own. Pingmo and Qingping come from the test version 7.3.52 and can still change.

- **Team size:** 4
- **The fight:** every team is fought out in full by [gcsim](https://gcsim.app), a separate program that plays Genshin's fights frame by frame: about 80 seconds against one enemy of level 100 that stands still, with 10% resistance. Nothing of gcsim is in here, only the numbers that come out.
- **Everybody has:** level 90, talents 9, 5-star characters without constellations, 4-star ones with all of them, 4-star weapons refined five times or a battle pass weapon refined once, and the same number of artifact rolls.
- **Every team picks for itself** (`../tools/suit.ts`) what suits it: the order, how long the main fighter stays in front, the artifact sets, who wears the set that helps everybody, weapons, and whether somebody needs more Energy Recharge. A change only stays when the whole team deals at least 1.5% more with it. Then the artifact rolls are shared out.
- **How they are played** stands in `playbook.txt`, the ordinary way, not the way a speedrunner would. Somebody can have several lines: as a main fighter, as a helper, or with one special partner.

| File | What is in it |
| --- | --- |
| `playbook.txt` | how every character is played, what they wear, and what else is worth trying |
| `characters.json`, `known.json` | who there is, and the teams guides list |
| `finds.json` | the core's own ideas that are fought out in full |
| `strengths.json` | results: every team with its gear |
| `learned.json` | who makes whom stronger, from quick fights |
| `better.json` | other weapons and sets, tried one at a time |
| `steps.json` | what constellations add |
| `gear.json` | names of weapons and sets |
| `reasons.json` | why something surprising is right, with the guide page that backs it |
| `index.ts`, `data.ts` | hand it to the shared part |

## Making it again

gcsim has its own licence and has to be built first. It has no version of Anastasya, Danica, Kachina, Lohen, Mitya, Nefer, Valeriy, Vesna, Pingmo and Qingping. We wrote those from their kits. They build on gcsim's code, so they are kept outside this repository.

```
node logic/tools/run.ts <gcsim> <results file>                        # every team, can be stopped and continued
node logic/tools/explore.ts <gcsim> <results> <trials> sweep 450      # random teams to learn from
node logic/tools/explore.ts <gcsim> <results> <trials> own 40         # its own ideas; repeat until nothing gets better
node logic/tools/finds.ts <trials> 8                                  # picks the best ideas; then run.ts again
node logic/tools/learn.ts <trials> <results>                          # learned.json ("check" instead of results tests it)
node logic/tools/gear.ts <gcsim> <results> <weapons> <sets>           # better.json, other weapons and sets
node logic/tools/strengths.ts <results file>                          # strengths.json
node logic/tools/steps.ts <gcsim> <results file>                      # steps.json, constellations
```

All teams in full take about an hour and a half on four cores. After a change in `playbook.txt`, only the teams it touches are played again.

## How well it does

Guides compare teams with each other in groups: the same main character with different partners. These comparisons are the test. A third of the main characters was set aside first and only looked at in the end.

| | Used for corrections | Set aside |
| --- | --- | --- |
| Teams the guides rate good that come out good | 96 of 104 | 57 of 63 |
| The best team of a group comes out good | 54 of 56 | 27 of 30 |
| The better of two teams named right | 91 of 96 | 25 of 37 |
| Distance to the guides' numbers, in the middle | 5% | 7% |

- "Good" means: the guide puts the team within 15% of the best one of its group, and here it does at least 80% of the best one's damage.
- The test isn't perfectly blind: the playbook was first written with the guides open, and the playbook lines of set-aside characters who wasted time waiting were corrected, too.
- The better of two teams it has never seen is named right 97% of the time.

## What is estimated

- The timings of the ten characters we wrote ourselves.
- The loss without healing or shields: a rule of thumb.
- What constellations add to a team, from its strongest teams. Constellations of Anastasya, Danica, Lohen, Mitya, Nefer and Vesna aren't worked out and count as nothing.

## Weak spots

- Overload teams with Chevreuse, Fischl and Nicole: too strong for Arlecchino, too weak for Klee.
- Compared with the guides, Nicole and Alyosha are about 5% too strong in every team, Nahida 7%. Lauma is about 7% too weak, Qiqi 6%, Bennett and Mona 4%.
- Good guide teams that still come out too low are listed in [MISSES.md](../MISSES.md).
- With 37 comparisons, the order among the set-aside teams can move by three either way by chance.
- One enemy that stands still. Groups of enemies favour other teams.
- Your own weapons and artifacts aren't counted yet.
