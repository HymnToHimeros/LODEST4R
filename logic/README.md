# The logic core

It finds the best teams for the characters one account owns, its own as well as known ones, says why, and says who would help that account most, leaked characters included.

## How it thinks

1. **It plays.** Every ability is written down as a short list of facts, and a calculator plays whole fights with them under the same conditions for everybody. Five games use [our own calculator](core/KITS.md), which is quick enough to try an account's best ideas while someone waits. Genshin uses [gcsim](https://gcsim.app), a separate program.
2. **It learns.** It tries thousands of teams, most of them put together at random and in no guide. From those it learns who makes whom stronger: how much each partner adds to each main fighter, which pairs lift each other, and which mixes work.
3. **It thinks up teams.** With what it learned it puts together the teams that should be best, plays them, learns from the result and thinks again, until nothing gets better any more.
4. **It checks itself against the guides.** Known teams are the floor. A team of its own only stays when it is at least as strong, just as safe, and built like teams the guides know ([RULES.md](RULES.md), 6 to 8).
5. **Then the account.** For exactly the characters someone owns it adds fresh ideas on the spot (`ideas` in `core/teams.ts`). Healing and shields count. How many guides list a team is shown, but doesn't change its place.

| Number | What it is |
| --- | --- |
| Strength of a team marked `played` | Estimated, fought out in full |
| Strength of a team marked `thought` | Estimated from what it learned, not fought out in full |
| Strength of a team marked `guess` | A guess: the middle of similar teams |
| Percent of the best team | Estimated. Real results lie closer together than damage; how much closer comes from real runs in Star Rail and Zenless and is a rule of thumb in the other games |
| The loss without healing or shields (`ALIVE`) | Rules of thumb, ours |

## The games

| Game | State |
| --- | --- |
| [Genshin Impact](genshin/README.md) | Working with gcsim: 133 characters, 2,104 known teams and 17 of its own |
| [Star Rail](star-rail/README.md) | Working with our own calculator: 96 characters, 1,110 known teams and 7 of its own |
| [Zenless Zone Zero](zenless/README.md) | Working with our own calculator: 67 characters, 568 known teams and 8 of its own |
| [Wuthering Waves](wuthering-waves/README.md) | Working with our own calculator: 63 characters, 364 known teams and 11 of its own |
| [Arknights: Endfield](endfield/README.md) | Working with our own calculator: 36 characters, 79 known teams and 25 of its own |
| [Silver Palace](silver-palace/README.md) | Working with our own calculator: 20 characters, 39 known teams and 11 of its own |

How well it does, and how that was tested, stands in every game's own README. [MISSES.md](MISSES.md) lists the known teams that still come out too low, each with the reason.

## What is where

- [RULES.md](RULES.md) says how the core reasons, in every game.
- [ADDING.md](ADDING.md) says how to add a character or a game, and lists the mistakes that were made before.
- [core/KITS.md](core/KITS.md) explains how abilities are written down.
- `core/` belongs to every game and knows none of them. `rank.ts` ranks, finds two teams that share nobody, and works out what a character adds. `learned.ts` judges teams nobody has listed. `teams.ts` says what an account can play and why. `dress.ts` decides who wears what in a team. `notation.ts`, `fight.ts` (turn by turn) and `live.ts` (real time, with `foe.ts` for Endfield's enemy) are our own calculator. `ways.ts` looks for the best way to play a team, step by step.
- Every game has a folder of its own with the same files.
- `core/own.ts` judges somebody's real gear with tables measured beforehand (`own.json`), and `core/advise.ts` puts together what the app shows. `games.ts` lists the games, `made.json` says when each was last worked out.
- [TASK.md](TASK.md) is what the weekly task does: it finds who is new, adds them, checks them and hands the result to the server.
- `tools/` makes the numbers and the trial page. `page/` is the trial page: `node logic/tools/page.ts <where to put it>`.
- `npm test` checks the rules, every game, and that every name in a kit means something.

## Credit

Known teams come from [KeqingMains](https://keqingmains.com) and [Prydwen Institute](https://www.prydwen.gg). Only who is in a team and the link are kept, none of their writing or numbers. Where the numbers for the games come from stands in every game's README. The games and their characters belong to HoYoverse (Genshin Impact, Honkai: Star Rail, Zenless Zone Zero), Kuro Games (Wuthering Waves), Hypergryph (Arknights: Endfield) and Elementa (Silver Palace). This is free, non-commercial and unofficial.
