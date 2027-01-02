# Zenless Zone Zero

The numbers and names the app needs, as plain data. No code and no images. Looked up on 28 December 2026, during version 3.4.

| What | Value | How sure |
|---|---|---|
| Version 3.5 on 13 January 2027, second half on 3 February | | [Announced](https://www.gematsu.com/2026/12/zenless-zone-zero-version-3-5-update-in-our-times-launches-january-13-2027) on 30 December 2026. The day of the second half is from [one site](https://allthings.how/zzz-hugie/) that quotes the banner's own times. After that every 42 days, a **rule of thumb** |
| Battery Charge | 240 at most, 1 every 6 minutes | Several current guides agree |
| Daily and weekly reset | 04:00 on the server's clock, weekly on Monday | Several guides agree. A few give other hours |
| Server clocks | America UTC-5, Europe UTC+1, Asia and TW/HK/MO UTC+8 | Matches HoYoverse's other games and open projects |
| Shiyu Defense | New every 14 days, counted from 25 December 2026 | From HoYoLAB answers other projects published. The rule is every second Friday, but new versions bend it: the phase before took 16 days |
| Deadly Assault | New every 14 days, counted from 18 December 2026 | Same |
| Exclusive | 0.6%, certain at 90, featured 50% | Guides quoting the publisher |
| W-Engine | 1%, certain at 80, featured 75% | Same |
| Stable, Bangboo | 0.6% and certain at 90; 1% and certain at 80 | Same |
| Better odds from search 74 (Agents) and 65 (W-Engines, Bangboo) | Estimated | Tracked by players. For W-Engines sources disagree whether each step is 6 or 7 points. A test checks that ours add up to the published averages of 1.6% and 2% |
| Exclusive Rescreening, W-Engine Reverberation | Counters of their own. The first S-rank of each period is the chosen one, and that doesn't carry over. The first ten searches of a period cost 8 tapes, once | Official, zenless.hoyoverse.com news 162207 and 165737. After the first S-rank the usual 50% and 75% apply, says every guide |
| W-Engine Reverberation is certain at 80 | | Most guides. **One says 90** |
| A lost chance on Exclusive | Grace, Koleda, Lycaon, Nekomata, Rina, Soldier 11 | Guides agree. Since 3.1 Caesar, Yanagi and Zhu Yuan can be one too, but they have also been featured, so the name alone doesn't tell. They are listed under `either` |
| Signal Shop restocks on the 1st | | Guides agree |
| Daily errands 60 Polychromes, Inter-Knot Membership 90 | | Guides agree |
| Size of one Drive Disc roll | | From Zenless Optimizer (MIT) |
| Where materials drop | Told from the game's own item numbers | Fits every material of the Agents looked at |
| HoYoLAB check-in at midnight UTC+8 | | Confirmed by HoYoLAB's own rules, as two sites quote them |

The app counts S, A and B as 5, 4 and 3, so that they stand where other games have stars. `rarities` holds the letters to show.

## What HoYoLAB is asked

Nobody has tried any of this with a real account yet. Every address answered without a login on 28 December 2026 by asking for one, so they exist. The shapes of the answers come from genshin.py 1.7.32 (MIT), notes in Asyce/Nyx-Launcher, published answers in Zenless-Inflation-Watcher, and an open Discord bot that uses the same search history. Tests use made-up answers in those shapes.

- **Search history** comes with the ordinary sign-in. No stronger account cookie is needed, unlike Genshin.
- **Explored areas** are the least certain part: only projects for the Chinese site describe them.
- **The time of a search** is read as the server's own clock. One project reads it as UTC+8, so on other servers it could be some hours off. Counters don't depend on it.

## Decided here

- **Listening to the game's traffic** (connection "Whole account from the game", off by default, highest risk): `connections/zod/listener`. Reading is the work of Hollow Archive (MIT or Apache-2.0). The lists of messages come from zzz_packet_capture and the names from Nanoka, both fetched each time, so an update of the game doesn't need one of LODEST4R. It says so when those lists are still for an older version. Never tried on the real game by us.
- HoYoLAB's own upgrade calculator needs a second sign-in the app can't keep. So costs come from Nanoka's tables, live version only. They show the full amount until a file with materials or listening to the game says what is in the bag.
- A goal's skill level counts for the core skill too: its six steps are spread over the twelve levels.
- Somebody standing right at a level limit, such as 50, is counted as not promoted yet.

## Worked out here

- **Coming versions:** 3.4 from 2 December 2026 and its second half from 1 January 2027 are announced. After that the usual 42 days, 21 to the second half and about 12 from the preview, a rule of thumb.
- **Battery for one material**, a rule of thumb from the Zenless Zone Zero Wiki, 28 December 2026. One enemy card (20 Battery) at level 50 gives, counted in the lowest kind with three making one of the next: 16.5 chips, 13.5 seals or 19.5 components. Or 12,600 Agent EXP, 16,200 W-Engine EXP or 25,000 Dennies. Expert Challenge: about 5 for 40 Battery. Notorious Hunt isn't counted, because the first three each week are free.
- **Extra stats** are guessed from the main stats worn, with our own list `leads`.

Not in here yet: Annihilation Simulacrum and Threshold Simulation (no fixed dates, and no known highest score), Backup Battery.

`time` says how many minutes things usually take, for "I have 20 minutes". These are our own guesses, a rule of thumb, until the app has seen how long the person takes. "Monthly savings record" reads the game's own monthly page. Its address and fields come from genshin.py 1.7.32 and were never tried with a real login.

Zenless Zone Zero belongs to HoYoverse. This is free, non-commercial and unofficial.

## What things pay

For savings that keep count (`rewards`). Errands 60, Membership 90, bounties 160, Ridu Weekly 60, Shiyu Defense 780 (720 before it went from seven stages to five in version 2.5; checked again on 28 December 2026 with [GachaFans](https://gachafans.com/zzz/guides/shiyu-defense-guide)), Deadly Assault 300. From [GachaCalculator](https://gachacalculator.com/games/zenless-zone-zero/guides/polychrome-per-version) and [TimeSaver](https://timesaver.gg/blog/zzz-polychrome-farming), looked up on 28 December 2026. For the endgame it is what a full clear pays, a rule of thumb.

## What a piece of gear is worth

For "Gear at a glance" (`collection.panel`). The sizes and the main stats from [the Japanese wiki](https://wikiwiki.jp/zenless/) and [GachaCalculator](https://gachacalculator.com/games/zenless-zone-zero). **Assumed, nobody has published it:** every sub stat is equally likely, and one disc in five starts with four of them. Looked up on 30 December 2026. What comes out of it is shown as a rule of thumb.

## Redeeming codes

Through HoYoverse's own gift website, with the HoYoLAB sign-in (`connections/hoyolab/redeem.ts`). Learned from genshin.py 1.7.32. Never tried with a real login.
