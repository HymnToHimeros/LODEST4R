# LODEST4R

A companion app and overlay for games. It shows stamina, reset timers, checklists and pull odds, either in a normal window or as a thin bar and small cards over the game.

**Where it stands:** the skeleton is built, with two made-up games to try things with. The first three games are designed. Genshin Impact works with everything typed in by hand. Live Resin and the daily check-in through HoYoLAB are built, and version 0.2.0 has been tried on a real PC. Version 0.3.0 adds wish history, characters, exploration, events and the endgame. Genshin Impact comes first, then Honkai: Star Rail, Zenless Zone Zero, Wuthering Waves, Arknights: Endfield and Silver Palace.

## What is where

| Folder | What it holds |
|---|---|
| [app](app) | The base: the window, the overlay and everything shared. It knows no game by name. |
| [design](design) | How it looks: the screens, and one skin per game. No working code. |
| [games](games) | One folder per game. Each one slots in and can be taken out. |
| [connections](connections) | Ways to fetch numbers automatically. All off until switched on. |
| [docs](docs) | The [plan](docs/PLAN.md), the [detailed specification](docs/SPEC.md) and the [checks to do on a PC](docs/PC-CHECKS.md). |
| [art](art) | The icon. |
| [tests](tests) | Checks that the rules still hold. |

## Promises

- It never touches a running game. It reads only the front window's title and position.
- Everything can be typed in by hand, and an import never replaces something typed without asking.
- Nothing is reported anywhere. Everything stays on your computer.

## Trying it on Windows

Each change is built into an installer automatically. Open the [builds page](../../actions/workflows/build.yml), pick the newest one with a green tick, and download **LODEST4R-installer** at the bottom. Windows will warn that the installer is unsigned.

## For developers

Needs Node 22 and Rust. `npm ci`, then `npm test`, `npm run tauri dev`, or `npm run preview-page` for the skeleton as a web page and `npm run design-page` for the design. Tauri's config is in `app/shell`.

## Credits

Inspired by [Astral Relay](https://github.com/Mehdi-n-China/AstralRelay). No code or art is taken from it.

Free, non-commercial and unofficial. The games' names, characters and images belong to their owners: Genshin Impact, Honkai: Star Rail and Zenless Zone Zero to HoYoverse, Wuthering Waves to Kuro Games, Arknights: Endfield to Hypergryph (published worldwide by Gryphline), and Silver Palace to Elementa.
