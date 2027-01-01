# Arknights: Endfield

The numbers and names the app needs, as plain data. No code and no images. Looked up on 28 December 2026, during version 1.7.

| What | Value | How sure |
|---|---|---|
| Sanity | 1 every 7 minutes 12 seconds. The maximum grows with the account, from 125 to 360 | From the game's own files. SKPORT gives each account's own maximum, and it can be typed in |
| Daily and weekly reset | 04:00 on the server's clock, weekly on Monday | Several guides agree |
| Server clocks | Americas / Europe UTC-5, Asia UTC+8 | Several guides agree |
| 6-star operator | 0.8%, certain at 80, better odds from pull 66 by 5 points each | From the game's own files |
| Featured operator | Certain at 120, once on each banner | From the game's own files and official notes |
| Featured operator half of the time (50%), featured weapon a quarter of the time (25%) | Exact | Shown in the game's own rules, read through guides and a wiki that quote them. For RE-Factor banners only guides say it, so that one stays estimated |
| What carries over | Chartered: the 80 does, the 120 doesn't. RE-Factor: both wait for the same banner to return. Special and weapons: neither | Official notes and the game's files |
| Free ten-pulls | Count toward nothing | Official |
| Raising gear: certain on try 7, 13 and 21, or 13, 25 and 41 | Estimated | The limits 6, 12 and 20, or 12, 24 and 40, are in the game's files. The game says that reaching the limit makes the **next** try certain, so it is one more. **Sources disagree:** one guide says the 6th is already certain |
| Daily activity 200 Oroberyl, Monthly Pass 200 a day | | Guides agree |
| Coming versions | 1.7 from 25 November 2026, second half from 16 December. 2.0 on 7 January 2027 | [Announced](https://gematsu.com/2026/12/arknights-endfield-version-2-0-update-the-pallids-end-launches-january-7-2027) on 29 December 2026. When its second half begins isn't known yet. After that every 42 days, a rule of thumb |
| Oroberyl in crates | Estimated | Storage Crate I 15, II 30, III 60, IV 150, Sealed Crate 100. The amounts are from GameWith and another map. Which crate is which was worked out from how many of each there are |
| Last sign-in | Exact | SKPORT says when the account last signed in |

## What is asked, and of whom

**SKPORT and Gryphline** (`connections/skport`), all with one sign-in, all off until switched on. The shapes of the answers come from [akef](https://github.com/ShresthVaibhav/akef) (MIT, Copyright (c) 2026 Vaibhav Shresth).

- Nobody has tried this with a real account. Without one, each address was asked on 28 December 2026 and refused a wrong login in the expected way.
- The login itself only ever goes to `as.gryphline.com`. What comes back is a pass that is kept while the app runs and never saved.
- The history needs a key that can do more than read SKPORT. That is why its warning says "high".
- In March 2026 Gryphline [warned](https://endfield.gryphline.com/en-us/news/7026) against signing in through unofficial tools. The warning before the switch says so.
- Who a banner was for is only told while it runs. A 6-star from an older banner is therefore left open, neither won nor lost.
- Echoes of War: three stars for each stage is worked out from nine for three stages in the game's files.

**AKEData** (`connections/akedata`), a fan website with the game's own numbers, for recipes, gear, Essences, what goals need and pictures. No login. Its lists were read for real: 306 recipes, 291 pieces of gear and 83 weapons. Nothing of it is in this repository.

The same connection also reads what each machine draws and how big it is (77 machines), and the game's own handbook (124 texts) for the Guide's search. Read on the person's computer, never stored here.

**Talos Pioneers** (`connections/talos`), a fan website where players share blueprints. Asked only when somebody presses Look, one page of 25 at a time. Its [terms](https://talospioneers.com/en/api-terms) allow personal, non-commercial tools that name and link the source, and forbid copying the collection. Every blueprint found there shows its maker and a link. It says which machines a layout uses, but not dependably how many, so counts are left open until typed in.

## Blueprints and the guide

- Codes of the worldwide game begin with `EFO01`, those of mainland China with `EF01`. They only work on the same group of servers. Players' guides agree.
- A blueprint is at most 50 by 50 tiles and can't hold the PAC. 100 of your own and 100 shared ones fit. Players' guides agree.
- No public way was found to read a code into its contents.
- The guide's short notes are our own words. Each says how sure it is and where it comes from. Longer guides by others are only linked, never copied.

## Worked out here

- **Factory lines** follow the recipes back to what comes out of the ground, with every machine at full speed. Where there are several ways, the plainest one is taken. Event recipes and machines that turn something into gas and back come last.
- **What goals need** leaves out the steps that let an operator wear better gear. Somebody standing right at a level limit is counted as not promoted yet.
- **Where to get an Essence** is every place where all three wanted things can come up.

`time` says how many minutes things usually take, for "I have 20 minutes". These are our own guesses, a rule of thumb, until the app has seen how long the person takes. No monthly record of the game's own was found, so the savings log is worked out or typed in.

Arknights: Endfield belongs to Hypergryph and is published worldwide by Gryphline. This is free, non-commercial and unofficial.

## What things pay

For savings that keep count (`rewards`). Daily activity 200, Monthly Pass 200, Weekly Routine 500 and 100 Arsenal Tickets. From [endfieldtools.dev](https://endfieldtools.dev/free-pulls/) and [talos2codex](https://talos2codex.com/guides/resource-planner/), looked up on 28 December 2026. For the endgame it is what a full clear pays, a rule of thumb.

## Redeeming codes

Gryphline takes them only inside the game (Settings, Platform & Account), so they can't be redeemed for you.
