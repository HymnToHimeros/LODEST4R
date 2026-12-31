# The logic core

It ranks teams for the characters one account owns, says why, and says who would help that account most.

## How it thinks

1. **Known teams first.** `genshin/known.json` holds the teams that guides list, each with links to the pages that list it. The core only suggests those. The one exception: an account with fewer than eight of them also gets known teams with one stand-in, marked as such.
2. **Then our own numbers.** Every known team is played out by [gcsim](https://gcsim.app) under the same conditions: the ordinary order of play in `genshin/playbook.txt`, level 90, talents 9, 4-star weapons, 5-star characters without constellations, and the same number of artifact rolls for everybody.
3. **Then the account.** Only teams it can play, with its constellations. Healing, shields and how well known a team is count too.

| Number | What it is |
| --- | --- |
| Strength of a team marked `played` | Estimated |
| Strength of a team marked `guess` | A guess: the middle of similar teams, because the simulator has no version of somebody in it |
| What constellations add | Estimated |
| The loss without healing, or when few guides list a team (`ALIVE`, `KNOWN`) | Rules of thumb, ours |

Checked against the comparisons in public guides: 81 of 94 pairs of teams came out in the same order, and half of the teams landed within 9 points. The playbook was written with those guides open, so this is not a blind test. Nothing was tested in the game.

## What is where

- `core/rank.ts` ranks, finds two teams that share nobody, and works out what a character adds. It knows nothing about any game.
- `genshin/` is everything about one game. Another game gets a folder of its own with the same files.
- `tools/` makes the numbers and the trial page. `page/` is the trial page.

## Making the numbers again

gcsim is a separate program with its own licence. Nothing of it is in here, only the numbers that come out. Build it first, then:

```
node logic/tools/run.ts <gcsim> <results file>       # every team, about 40 minutes, can be stopped and continued
node logic/tools/strengths.ts <results file>         # genshin/strengths.json
node logic/tools/steps.ts <gcsim> <results file>     # genshin/steps.json, constellations
node logic/tools/page.ts <where to put the page>
npm test
```

After a change in `playbook.txt`, only the teams it touches are played again.

## Credit

Known teams come from [KeqingMains](https://keqingmains.com) and [Prydwen Institute](https://www.prydwen.gg). Only who is in a team and the link are kept, none of their writing or numbers. Genshin Impact and its characters belong to HoYoverse. This is free, non-commercial and unofficial.
