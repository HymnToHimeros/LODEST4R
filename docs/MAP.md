# The map

Design drawn 28 December 2026, waiting for Himeros to look at it. No feature code yet. Items are marked **Checked**, **Reported** (other people say so) or **Unchecked**.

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
- While the pins show, the layer takes the mouse. "Move my map" puts the pins away and lets the mouse through to the game. Afterwards the pins are lined up again.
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
- They live in their own folder, so the map works without them. "Follow" is built first, because "Mark what I open" also needs to know where the person is.
- No overlay is approved by HoYoverse, so no one can promise it is free of risk.

## Where the pins come from
- **Checked 27 December 2026:** the official HoYoLAB interactive map answers without a login. It sent 90,473 pins (about 22 MB), newest dated 25 December 2026, with Snezhnaya included. Among them: 3,600 chests in five types, 1,550 oculi, 822 waypoints, statues and domains.
- It lists separate maps for places such as Enkanomiya, the Chasm mines and the Ancient Sacred Mountain. Some pins on the main map also carry a level number, probably for underground floors.
- No terms allowing or forbidding this use were found, and the official fan-work page itself was not read. So: the app fetches the pins to the person's computer, keeps them, and asks again only once in a while. Nothing from the map goes into this repository.
- **Checked:** the same site has a list of the pins a person ticked on the official map. It asks for a login. **Unchecked:** whether it can be read with ours. If so, bringing those ticks in is an optional import.

## Percentages
- **Reported** by genshin.py's code: HoYoLAB gives a percentage per area, and for some areas per smaller part. Not yet seen with a real account.
- **Problem to solve:** the pins only say which nation they are in (eight of them), while percentages are for smaller areas such as Dragonspine. The app needs its own simple borders between areas. Until an area has a border, its nation is counted only when all its parts are at 100%.

## For the backlog
The map can count what is left per area and per kind, chests by type. The pin list holds no Primogem amounts, so pulls worked out from it would need a separate source.

## Where it lives
- `design/map`: the screens, the sums and the preview (`npm run map-page`)
- later `connections/hoyolab-map`: fetches the pins
- later `app/map`: joins the two and saves the marks
