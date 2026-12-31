# The logic core

It finds the best teams for the characters one account owns, its own as well as known ones, says why, and says who would help that account most, leaked characters included.

## How it thinks

This is how Genshin works. Star Rail thinks the same way, but its teams are played by [our own calculator](core/KITS.md), which is quick enough to try an account's best ideas while someone waits. The plan is one calculator for all the games.

1. **It learns.** It tried about 71,000 teams in quick fights, most of them put together at random and in no guide (`tools/explore.ts`). From those it learned who makes whom stronger: how much each partner adds to each main fighter, which pairs lift each other, and which mixes of elements work (`tools/learn.ts`, `genshin/learned.json`).
2. **It thinks up teams.** With what it learned it puts together the teams that should be best, plays them, learns from the result and thinks again, until no main fighter gets a better team any more.
3. **It works them out.** Its best ideas (`genshin/finds.json`) and every known team from guides (`genshin/known.json`, with links) are fought out in full by [gcsim](https://gcsim.app) under the same conditions: the ordinary order of play in `genshin/playbook.txt`, level 90, talents 9, 4-star weapons, 5-star characters without constellations, and the same number of artifact rolls for everybody.
4. **Then the account.** For exactly the characters someone owns it adds fresh ideas on the spot (`ideas` in `core/teams.ts`). Constellations, healing and shields count. How many guides list a team is shown, but doesn't change its place.

| Number | What it is |
| --- | --- |
| Strength of a team marked `played` | Estimated |
| Strength of a team marked `thought` | Estimated from what it learned, not fought out in full |
| Strength of a team marked `guess` | A guess: the middle of similar teams |
| What constellations add | Estimated. Not worked out for the 5-star characters we wrote ourselves |
| Better weapons and sets (`genshin/better.json`) | Estimated, tried one at a time |
| The loss without healing or shields (`ALIVE`) | Rules of thumb, ours |

Three checks:

- **What it learned:** of 71,189 teams a tenth was held back. It named the better of two teams 96.7% of the time.
- **Its ideas:** for 48 made-up accounts its best idea was fought out in full. It came to 85% of what was expected (the middle one), and that is taken off every idea (`FRESH`). Against the best known team of the same account it won 8 of 10 times with seven 5-star characters, and 5 of 12 times both with fourteen and with twenty-five.
- **Against public guides:** 114 of 133 pairs of teams came out in the same order, and half of the teams landed within 11 points. The playbook was written with those guides open, so this one is not a blind test.

## The games

| Game | State |
| --- | --- |
| Genshin Impact | Working: 133 characters, 2,084 known teams and 34 of its own |
| [Star Rail](star-rail/README.md) | Working with our own calculator: 96 characters, 1,110 known teams and 11 of its own |
| [Zenless Zone Zero](zenless/README.md) | Working with our own calculator: 67 characters, 540 known teams and 31 of its own |
| [Wuthering Waves](wuthering-waves/README.md) | Working with our own calculator: 63 characters, 363 known teams and 16 of its own |
| [Arknights: Endfield](endfield/README.md) | Working with our own calculator: 36 characters, 79 known teams and 21 of its own |
| [Silver Palace](silver-palace/README.md) | Working with our own calculator: 20 characters, 21 known teams and 9 of its own |

## What is where

- [RULES.md](RULES.md) says how the core reasons, in every game.
- [ADDING.md](ADDING.md) says how to add a character or a game.
- `core/` belongs to every game and knows none of them. `rank.ts` ranks, finds two teams that share nobody, and works out what a character adds. `learned.ts` judges teams nobody has listed. `teams.ts` says what an account can play and why. `notation.ts`, `fight.ts` (turn by turn) and `live.ts` (real time, with `foe.ts` for Endfield's enemy) are our own calculator, and `KITS.md` explains how abilities are written down.
- `genshin/` is everything about one game, and the example for the others. Every game has a folder of its own with the same files.
- `tools/` makes the numbers and the trial page. `page/` is the trial page.

## Making the numbers again

For Star Rail see [its own page](star-rail/README.md). For Genshin:

gcsim is a separate program with its own licence. Nothing of it is in here, only the numbers that come out. Build it first, then:

```
node logic/tools/run.ts <gcsim> <results file>                        # every team, can be stopped and continued
node logic/tools/explore.ts <gcsim> <results> <trials> sweep 450      # random teams to learn from
node logic/tools/explore.ts <gcsim> <results> <trials> own 40         # its own ideas; repeat until nothing gets better
node logic/tools/finds.ts <trials> 8                                  # picks the best ideas; then run.ts again
node logic/tools/learn.ts <trials> <results>                          # genshin/learned.json ("check" instead of results tests it)
node logic/tools/gear.ts <gcsim> <results> <weapons> <sets>           # genshin/better.json, other weapons and sets
node logic/tools/strengths.ts <results file>         # genshin/strengths.json
node logic/tools/steps.ts <gcsim> <results file>     # genshin/steps.json, constellations
node logic/tools/page.ts <where to put the page>
npm test
```

gcsim has no version of Anastasya, Danica, Kachina, Lohen, Mitya, Nefer, Valeriy, Vesna, Pingmo and Qingping. We wrote those from their kits. They build on gcsim's code, so they are kept outside this repository.

After a change in `playbook.txt`, only the teams it touches are played again.

## Credit

Known teams come from [KeqingMains](https://keqingmains.com) and [Prydwen Institute](https://www.prydwen.gg). Only who is in a team and the link are kept, none of their writing or numbers. Genshin Impact and its characters belong to HoYoverse. This is free, non-commercial and unofficial.
