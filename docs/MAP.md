# The map

Built 28 December 2026 after Himeros approved the design. Not tried over the real game yet. Items are marked **Checked**, **Reported** (other people say so) or **Unchecked**.

## What it does
- **Alt+4** lays pins over your own in-game map: waypoints, chests, oculi, puzzles and, if you want, plants and other things that grow back.
- Tap a pin to mark it found or "check this later". Add your own pins with a name. Every mark can be changed again, and the last change can be undone.
- When an area is at 100%, its waypoints, chests, oculi and puzzles count as found by themselves. These have a dashed ring, so you can tell them from what you marked. What you say yourself always wins, and "Go by the area" takes your own word back.
- The same map and the same marks are also a page inside the app.

## Rules for marks
- Only what the person says is saved. "Counted as found" is worked out each time, so it goes away by itself when the percentage drops or the switch is turned off.
- 100% is not proof that every pin was found. The game doesn't say what it counts, so the app says "counted as found", not "found".
- Things that grow back, enemies and quests are never counted from a percentage.
- The percentage comes from HoYoLAB or is typed in. An import never overwrites a typed one without asking.

## Lining up
- The pins lie on a see-through sheet. Pull one waypoint onto the same one on your map. If the zoom changed too, pull a second one: that sets the size. Tested on the preview: two waypoints make every pin fit.
- While the pins show, the layer takes the mouse. "Move my map" puts the pins away and gives the mouse to the game. **Alt+4** takes it back, and the pins are lined up again. While the mouse belongs to the game, nothing on the layer can be clicked.
- The app never moves, reads or clicks the game's map.

## Automatic extras
**Decided by Himeros, 28 December 2026.** Lining up by hand is the base and always works. On top come two extras, each with its own switch, off until switched on, with a warning first:
- **Follow my map:** the pins move along when the map is dragged or zoomed. Genshin-helper, GenshinMapOverlay and Velshin follow a map by comparing pictures of the screen with a map picture.
- **Mark what I open:** marks pins while playing. **Reported:** teyvat-chest-tracker reads the chest's name off the screen and marks the nearest unmarked chest of that type on HoYoLAB's map. Its page gives no accuracy numbers and shows no licence, so ideas only, no code. It covers the five chest types. Nothing found yet that does this for oculi or puzzles.

Rules for both:
- They only look at the game's part of the screen. Pictures stay on the PC and are not kept. They never touch the game or press anything.
- This goes past the project rule "only the window's position and title". Himeros's yes covers these two switches.
- Marks made by the app are kept apart from the person's own, never overwrite them, and can all be taken back at once.
- When unsure, the app leaves the pin open.
- They live in their own folders (`app/map/look.ts`, `app/map/Collect.tsx`, `app/shell/src/look`), so the map works without them. They work on the main Teyvat map only.
- While one of them is on, Windows leaves our overlay out of pictures of the screen, so that the app never mistakes its own pins for the game. Side effect: the overlay is also missing from recordings and streams.
- No overlay is approved by HoYoverse, so no one can promise it is free of risk.

How following works: a picture of the screen, only while the map layer is open, is compared with the website's map picture. One step takes about 45 ms on our machine, a first search 0.2 to 4 seconds. **Checked** on two real screenshots from other projects (found on both, and correctly unsure on a picture of normal play). If it can't find the map, it says so and the pins can still be laid by hand.

How marking works: a part of the screen is read with Windows' own text reader about once a second. When a chest's name appears, the round map in the corner tells where the person stands. When the reward shows up, the nearest open chest of that type within 30 map units is marked. Two that are equally near are both left open.
- **Checked** on three real screenshots: the round map always fits best at the same size, 0.000545 dots per map unit for each dot of screen height, and one place stands out clearly (0.54 to 0.77 against 0.33 to 0.40 for the next best).
- **Checked** on 84 random photos that players attached to chest pins on the official map: 13 gave a place, and all 13 were within 54 map units of the chest in the photo, 9 of them within 20 (players often stand back for a photo). It was never sure of a wrong place. The other 71 were left open. Most of those show no round map at all; some come from phones, open sea, cities or underground, where it doesn't work.
- **Checked** on the same photos: beside a chest the game shows its name ("Exquisite Chest"), right of the middle, where the app reads.
- **Unchecked:** which words show the reward afterwards. It needs the game in English and the round map facing north. One 4K photo had a smaller round map, which the app would not recognise.
- Two finds of the same kind within a moment, or a chest that gives neither Adventure EXP nor Primogems, can be missed.

## Where the pins come from
- **Checked 27 December 2026:** the official HoYoLAB interactive map answers without a login. It sent 90,473 pins (about 22 MB), newest dated 25 December 2026, with Snezhnaya included. Among them: 3,600 chests in five types, 1,550 oculi, 822 waypoints, statues and domains.
- It lists separate maps for places such as Enkanomiya, the Chasm mines and the Ancient Sacred Mountain. Some pins on the main map also carry a level number, probably for underground floors.
- No terms allowing or forbidding this use were found, and the official fan-work page itself was not read. So: the app fetches the pins to the person's computer, keeps them, and asks again only once in a while. Nothing from the map goes into this repository.
- **Checked:** the same site has a list of the pins a person ticked on the official map. It asks for a login. **Unchecked:** whether it can be read with ours. If so, bringing those ticks in is an optional import.

## Percentages
- **Reported** by genshin.py's code: HoYoLAB gives a percentage per area, and for some areas per smaller part. Not yet seen with a real account.
- **Problem to solve:** the pins only say which nation they are in (eight of them), while percentages are for smaller areas such as Dragonspine. So `connections/hoyolab-map/borders.ts` has borders for Dragonspine, the Chasm and Chenyu Vale, drawn by eye. A pin close to a border counts only when both sides are at 100%.

## For the backlog
The map saves what is left per area and per kind, chests by type, beside the marks (`map.left`). It is filled in the first time the map is opened. The pin list holds no Primogem amounts, so pulls worked out from it would need a separate source.

## Where it lives
- `design/map`: the screens, the sums and the preview (`npm run map-page`)
- `connections/hoyolab-map`: fetches the pins
- `app/map`: joins the two
- `app/core/map.ts`: the rules for saved marks
- `app/shell/src/kept.rs`: fetches from the web and keeps it on the PC; `app/shell/src/look`: the extras
- `tests/windows/map.mjs`: tries all of it on a real Windows desktop with a stand-in game
