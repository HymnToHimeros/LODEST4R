# The map

Built 28 December 2026 after Himeros approved the design. The first version was tried over the real game the same night: slow, Mondstadt wrongly counted as finished, the automatic extras did nothing and the handling was awkward. This is the second version. It has not been tried over the real game yet. Items are marked **Checked**, **Reported** (other people say so) or **Unchecked**.

Everything up to "The other games" is written for Genshin Impact, which came first. The other games share its rules, marks and handling.

## What it does
- **Alt+4** lays pins over your own in-game map: waypoints, chests, oculi, puzzles and, if you want, plants and other things that grow back.
- Click a pin to mark it found or "check this later". Click it with the other mouse button to mark it found at once. Add your own pins with a name. Every mark can be changed again, and the last change can be undone.
- When an area is at 100%, its waypoints, chests, oculi and puzzles count as found by themselves. These have a dashed ring, so you can tell them from what you marked. What you say yourself always wins, and "Go by the area" takes your own word back.
- The same map and the same marks are also a page inside the app.

## Rules for marks
- Only what the person says is saved. "Counted as found" is worked out each time, so it goes away by itself when the percentage drops or the switch is turned off.
- 100% is not proof that every pin was found. The game doesn't say what it counts, so the app says "counted as found", not "found".
- Things that grow back, enemies and quests are never counted from a percentage.
- The percentage comes from HoYoLAB or is typed in. An import never overwrites a typed one without asking.

## Handling
- The first time, the map asks how the pins should find your map: by themselves, or lined up by hand.
- The mouse belongs to the game, so you drag and zoom your own map as always. Only on a pin, a button or a card does LODEST4R take the mouse. Scrolling on top of a pin gives it back to the game.
- By hand: the website's map lies half see-through over yours. Drag it, scroll to change its size, or pull a waypoint onto the same one on your map. A second waypoint sets the size. Then "It fits". After moving your map, "Line up by hand".
- While following is on but no map is in sight, the pins hide and a line at the top says what it is waiting for.
- Shown at first: waypoints, chests and oculi that are still open. Puzzles, plants and found ones can be switched on under "Pins".
- The app never moves, reads or clicks the game's map.
- The pins are drawn as one picture instead of hundreds of buttons. **Checked** in a 1920 by 1080 window without a graphics card: a typical drag or zoom step takes one screen refresh (17 ms), the slowest 59 ms.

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

How following works: a picture of the screen, only while the map layer is open, is compared with the website's map picture. Once the map is found, only the middle of the screen is looked at (45% of its width and height), and while nothing moves only a piece of 260 by 180 dots. While you drag with the mouse button down, the pins go with the mouse at once and the pictures only correct them. For that the app reads where the mouse is and whether its button is down, from Windows and never from the game. Looking everywhere is heavy, so it happens only when the picture stands still, not again until the picture changes, and always after the game's own work. The map says whether it is following, looking or waiting.
- Why the first version did nothing: it only knew maps zoomed out to 0.0018 dots per map unit for each dot of screen height. **Checked** on a real picture of the game's map: 0.0022. It now goes up to 0.0034.
- **Checked** on a piece of the real map zoomed in as far as on that picture: the pins sit less than 2 screen dots off.
- **Checked** on real pictures: it finds the ones of the main map in 1 to 3 seconds, and never took any of 48 pictures of normal play for a map.

How marking works: a part of the screen is read with Windows' own text reader about once a second. When a chest's name appears, the round map in the corner tells where the person stands. When the name goes away while the person stands still, or the reward shows up, the nearest open chest of that type within 30 map units is marked. Walking on marks nothing. Two that are equally near are both left open. Each mark is announced in a few words, and "Automatic" shows what it did last, or why it left something open.
- **Checked** on three real screenshots: the round map always fits best at the same size, 0.000545 dots per map unit for each dot of screen height.
- **Checked** on 84 random photos that players attached to chest pins on the official map: 13 gave a place, and all 13 were within 54 map units of the chest in the photo, 9 of them within 20 (players often stand back for a photo). It was never sure of a wrong place. The other 71 were left open. Most of those show no round map at all; some come from phones, open sea, cities or underground, where it doesn't work.
- **Checked** on the same photos: beside a chest the game shows its name ("Exquisite Chest"), right of the middle, where the app reads.
- **Checked** on Windows with 21 of these pictures in five sizes: its text reader read the chest's name in all 21, in about 4 thousandths of a second each, once everything that isn't nearly white is taken out. Without that it was 19.
- **Checked** on one of them: after opening, a list headed "Obtained" appears at the left. It needs the game in English and the round map facing north. One 4K photo had a smaller round map, which the app would not recognise.
- Two finds of the same kind within a moment can be missed. If something else makes the name go away while you stand still for a second, such as a fight starting, a chest can be marked too early. "Take back" and Undo are there for that.

## Where the pins come from
- **Checked 27 December 2026:** the official HoYoLAB interactive map answers without a login. It sent 90,473 pins (about 22 MB), newest dated 25 December 2026, with Snezhnaya included. Among them: 3,600 chests in five types, 1,550 oculi, 822 waypoints, statues and domains.
- It lists separate maps for places such as Enkanomiya, the Chasm mines and the Ancient Sacred Mountain. Some pins on the main map also carry a level number, probably for underground floors.
- No terms allowing or forbidding this use were found, and the official fan-work page itself was not read. So: the app fetches the pins to the person's computer, keeps them, and asks again only once in a while. Nothing from the map goes into this repository.
- **Checked:** the same site has a list of the pins a person ticked on the official map. It asks for a login. **Unchecked:** whether it can be read with ours. If so, bringing those ticks in is an optional import.

## Percentages
- **Reported** by genshin.py's code: HoYoLAB gives a percentage per area, and for some areas per smaller part. Not yet seen with a real account.
- **Every area is its own thing** (decided by the person, 2026-12-28), and still counts towards its region. The website's own list of names (`map_anchor/list`, no login) has three steps: region, area, named place. Teyvat has 65 areas with 236 places. Enkanomiya, the Chasm's mines, the Sea of Bygone Eras, the Ancient Sacred Mountain, the Temple of Space and the Frost Moon are maps of their own.
- **Which percentage counts:** an area's own one first, from the account or typed in. Only without one, a region at 100% speaks for its areas, and never for areas listed apart or added later (Windrest Peak with Dornman Port, Dragonspine, the Chasm, Chenyu Vale, Mt. Laixin, Easybreeze Holiday Resort, Dunanna Pit, Ashveil Peak, Wavechaser Plain, Voidsea Outlook, Novokitezhgrad, Wingspan Peak, and anything newer). Which areas stand alone was sorted by hand in `borders.ts`. The game has no percentage for named places, so those show only pins left.
- **Which area a pin is in:** the website only gives a box around each area, and boxes overlap. A named place decides first, then the area whose middle is nearer. A pin that could be in two areas counts by itself only when both are at 100%. Checked 2026-12-28 with all 96,645 pins of the seven maps: every one has a region, and 122 that should count lie outside every named area. Those stay open.
- **Not there:** maps of past limited-time events (such as the Golden Apple islands). The website has taken their pictures down and the game no longer has them.
- **Unchecked:** how HoYoLAB names the areas in a real account's percentages.
- Two safety nets for the future: pins outside the land known on 28 December 2026 never count by themselves, and if the account reports an unfinished part that this map can't place, nothing in that nation counts.

## The other games
Built 28 December 2026, asked for by Himeros the same day: every game with exploration gets a map. **None of these has been tried over a real game or with a real account.** All websites below answered without a login on that day. No terms allowing or forbidding this use were found on them, so the same rule holds as for Genshin: the app fetches pins and pictures to the person's PC, and nothing of it goes into this repository.

- **Arknights: Endfield** (SKPORT's official map, in English): 6 maps with 8,149 pins. Valley IV 2,434, Wuling 5,617, Marker Stone Interiors 29, Suiming 49, Main Pillar Office 3, OMV Dijiang 17. Pins say which area they are in (exact). The named place inside an area is the nearest one (**estimated**), because the website only gives its middle.
  - Counted as left to find: what the website puts under "Core Gatherables". That this is also what SKPORT's own numbers count is our reading, **unchecked**.
  - The website redraws a map now and then under a new address. Those addresses stand in its program, not in its answers, so they are copied by hand (`REDRAWN`). If a map shows pins but old or no land, look there first.
- **Honkai: Star Rail** (HoYoLAB's official map, in English): 674 maps. 174 are the storeys of the places in the menu and 500 are hidden rooms. Each is counted by itself and adds up under its world. Doors lead to the map behind them. The app counts all of them in the background, slowly, and keeps the result.
- **Wuthering Waves** (Kuro's official map, **in Chinese only**): the main map with 22,126 pins, and Tethys' Deep 415, Vault Underground 238, Avinoleum 462, Fabricatorium of the Deep 236, Lahai-Roi 2,536, Dimmr Plains 706, Chronorift Metropolis 52 and Simulacrum Nexus of Mengzhou 473.
  - English names are matched from Nanoka (items and enemies) and the Wuthering Waves Wiki (places, CC BY-SA). On 28 December 2026 7 areas, 36 of the 153 named places and 414 pins of the main map had none and keep their Chinese name.
  - The website has no borders, so a pin belongs to the nearest named place (**estimated**). Where two areas are almost equally near, the pin counts by itself only when both are at 100%.
- **Zenless Zone Zero:** Waifei Peninsula has enough to find (Game8 lists 21 Mini Cargo Trucks in one area alone). There is no official map, and the fan maps found don't say that their pins may be used. So its six areas, and one sheet for everywhere else, start empty and take the person's own pins. **Reported** by Game8: the names of the six areas.
- **Silver Palace:** the same, for the same reason. It starts with one empty sheet.

On an empty map the person can add as many maps of their own as they like. Pins of one's own work as landmarks there: over the game, pull one onto its spot to line up the rest.

**Automatic help**
- "Follow my map" and "Mark what I open" stay with Genshin. They need real pictures of each game's own map to be tried on, and without those they would be a guess.
- Endfield has **"Mark what I collected"** instead (Connections, off by default, with a warning). It asks SKPORT once an hour which pins the account has collected. Its marks are kept apart like those of "Mark what I open": they never touch what the person said and can all be taken back at once. SKPORT's program shows that its pins carry such a note. **Unchecked:** what SKPORT really fills in, because that needs an account.
- "At 100%, count everything as found" works in every game with areas.

## For the backlog
The map saves what is left per area and per kind, chests by type, beside the marks (`map.left`). It is filled in the first time the map is opened. The pin list holds no Primogem amounts, so pulls worked out from it would need a separate source.

## Where it lives
- `design/map`: the screens, the sums and the preview (`npm run map-page`)
- `connections/hoyolab-map`, `hoyolab-map-star-rail`, `skport-map`, `kurobbs-map`: fetch the pins of one game each; `zenless-map` and `silver-palace-map` start empty
- `app/map`: joins the two
- `app/core/map.ts`: the rules for saved marks
- `app/shell/src/kept.rs`: fetches from the web and keeps it on the PC; `app/shell/src/look`: the extras
- `tests/windows/map.mjs`: tries all of it on a real Windows desktop with a stand-in game

## What failed in the test of 1.0.0, and why

Tested by Himeros over the real games on 28 December 2026. Three things failed; two of them had been reported before.

- **Stutter.** Two causes. The app drew every pin on the whole screen again on each step; the check before had used a smaller screen and fewer pins. Now the drawn map lies in pieces that are only pushed around. **Measured** in a browser without a graphics card, 3840 by 2160, about 80,000 pins, work per step before and after: dragging in the app 101 and 6 ms, zooming 88 and 12 ms, lining up over the game 58 and 3 ms, following 22 and 7 ms. Second, following compared pictures 50 to 100 ms after the fact, so pins trailed behind. Now they move with the mouse (see above). Not measured: a real graphics card with a real game running.
- **Mondstadt at 100% without Dornman Port.** HoYoLAB's number for a region leaves out some land that came later, and the pages repeated it. The rule now, for every game (`app/core/explored.ts`): a region is finished only when its own number is 100% **and** every part of it is. A part without a number stays open and is named as such, until a number comes, one is typed in, or every pin in it is marked. Which parts a region's number leaves out stands in the game's file (`collection.regions`), which also gives the order. **Not found:** under which name HoYoLAB reports Dornman Port, so both that name and Windrest Peak are understood.
- **Marks from before.** The app never saved "found" for a pin because of a region's 100%. It worked that out each time, so it is gone by itself. Only counts were saved, and those are counted again. Marks set by hand are not touched.
- **Star Rail's maps couldn't be changed.** The choice was a drop-down list inside "Pins". Such a list needs a window with the keyboard, and the layer over the game never has it. Nothing said which map was open either. Now the open map's name is on the map, and pressing it opens a list by world, with a search in the app window. It opens by itself until a map was chosen once.
