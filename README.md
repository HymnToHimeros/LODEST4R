# LODEST4R

A companion app and overlay for games. It shows stamina, reset timers, checklists and pull odds, either in a normal window or as a thin bar and small cards over the game.

**Where it stands:** version 1.0.0 covers Genshin Impact, Honkai: Star Rail, Zenless Zone Zero, Wuthering Waves, Arknights: Endfield and Silver Palace, in a new design. Everything can be typed in by hand, and each game has optional connections that fill it in. Most connections haven't met a real account yet; [PC-CHECKS.md](docs/PC-CHECKS.md) lists what is still to be tried.

## What is where

| Folder | What it holds |
|---|---|
| [app](app) | The base: the window, the overlay and everything shared. It knows no game by name. |
| [design](design) | How it looks: the screens, and one skin per game. No working code. |
| [games](games) | One folder per game. Each one slots in and can be taken out. |
| [connections](connections) | Ways to fetch numbers automatically. All off until switched on. |
| [server](server) | What gathers leaks, gift codes and news for everybody, also while the PC is off. |
| [docs](docs) | The [plan](docs/PLAN.md), the [detailed specification](docs/SPEC.md) the [checks to do on a PC](docs/PC-CHECKS.md) and [how other apps connect](docs/LINK.md). |
| [art](art) | The icon. |
| [tests](tests) | Checks that the rules still hold. |

## Promises

- It never touches a running game. It reads only the front window's title and position.
- Everything can be typed in by hand, and an import never replaces something typed without asking.
- Nothing is reported anywhere. The app fetches leaks, codes and news from its own server and tells it nothing about you. One switch turns that off.
- An account is optional. It puts your data on your other devices, locked on your own one first, so that the server can't read it. The one thing it can read is a game login you leave there yourself for the daily check-in.

## Trying it on Windows

Each change is built into an installer automatically. Open the [builds page](../../actions/workflows/build.yml), pick the newest one with a green tick, and download **LODEST4R-installer** at the bottom. Windows will warn that the installer is unsigned.

## For developers

Needs Node 22 and Rust. `npm ci`, then `npm test`, `npm run tauri dev`, or `npm run preview-page` for the skeleton as a web page and `npm run design-page` for the design. What listens to the games' traffic is built in from `connections/ears`. Tauri's config is in `app/shell`.

## Credits

Inspired by [Astral Relay](https://github.com/Mehdi-n-China/AstralRelay). No code or art is taken from it.

How the UID is found in Genshin's sign-in follows Teyvat.me Capture (MIT, Copyright (c) 2026 tawan475) and the notes of GGScanner. The traffic import was learned from [Irminsul](https://github.com/konkers/irminsul) (MIT, Copyright (c) 2025 Erik Gilling) and uses the same MIT-licensed parts and its published keys. Public profiles and pictures of characters and items come from [Enka.Network](https://enka.network), names of materials from [Project Amber](https://gi.yatta.moe). Map pins are fetched from the games' official interactive maps: HoYoLAB (Genshin Impact, Honkai: Star Rail), SKPORT (Arknights: Endfield) and Kuro's (Wuthering Waves, with English place names from the [Wuthering Waves Wiki](https://wutheringwaves.fandom.com), CC BY-SA). HoYoLAB request rules follow [genshin.py](https://github.com/thesadru/genshin.py) (MIT). Star Rail's and Zenless' listeners build on [reliquary](https://github.com/IceDynamix/reliquary), Hollow Archive and zzz_packet_capture. How a game's link to its own pull history is found and asked follows [Starward](https://github.com/Scighost/Starward) (MIT, Copyright (c) 2022 Scighost) and [wishtory](https://github.com/pylxyr/wishtory) (MIT); the shared history format is [UIGF](https://uigf.org). Where Wuthering Waves may be installed was learned from wuwatracker. Leaks come from the public Telegram channel [Seele Leaks](https://t.me/Seele_Leaks) and the channels it names, characters and weapons of test versions from [Nanoka](https://nanoka.cc). Gift codes come from [Ennead's list](https://api.ennead.cc), Silver Palace's calendar, codes and safes from [silver-palace-launch-data](https://github.com/ken-zy/silver-palace-launch-data) (MIT). The file forms of wavescan and WuWa Inventory Kamera were learned, none of their code is here. The pattern a phone's camera reads is drawn with [uqr](https://github.com/unjs/uqr) (MIT). The shared file format is GOOD, from [Genshin Optimizer](https://github.com/frzyc/genshin-optimizer) (MIT).

Free, non-commercial and unofficial. The games' names, characters and images belong to their owners: Genshin Impact, Honkai: Star Rail and Zenless Zone Zero to HoYoverse, Wuthering Waves to Kuro Games, Arknights: Endfield to Hypergryph (published worldwide by Gryphline), and Silver Palace to Elementa.
