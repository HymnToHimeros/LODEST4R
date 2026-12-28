# Checks that need a Windows PC

The build on GitHub runs the program on a real Windows desktop and checks numbers 2, 3, 4 and part of 9 by itself (`tests/windows`). The rest needs you.

**27 December 2026, version 0.2.0:** Himeros says what they wanted fixed now works (the overlay and the HoYoLAB sign-in with Resin). They didn't report on each number below. Number 5, 6 and 10 are next, with the real game open.

1. **It installs and opens.** Windows warns that it is unsigned. That is expected.
2. **The overlay is a real overlay.** In Settings, under "Over the game", switch on "Show it on the desktop too". The bar and cards should float over whatever is open, with no window frame around them and nothing in the taskbar.
3. **Clicks pass through.** With the overlay showing, clicking a card should click whatever is underneath.
4. **Shortcuts work.** Alt+1 opens the full-screen view, Alt+2 hides the overlay, Alt+3 lets you drag cards.
5. **It works over Genshin** and never takes the keyboard away from the game.
6. **It stays light.** With a real game running, compare the frame rate with LODEST4R open and closed.
7. **Closing keeps it running.** The window's X hides it to the tray by the clock. Quit from there.
8. **Your numbers survive.** Type a number, quit, open it again.

## Pictures

- **They appear.** Open Characters. The first time, each picture takes a moment to arrive and then stays on your PC. New ones need internet.
- **They can be switched off.** Settings, Look, "Pictures of characters and items". Every page must still make sense without them.

## Live Resin and daily check-in

These need a PC and your own HoYoLAB account.

9. **Signing in.** On the Today page, press "Turn on…" (or use the switch on the Connections page), read the warning and accept. A window opens with HoYoLAB's sign-in form already showing. Sign in any way you like. The window closes by itself and Resin appears. There is nothing to copy.
10. **The number is right.** Compare Resin with the game. Commissions and weekly bosses should be ticked if you did them.
11. **Your own number wins.** Type a different Resin number and press "Update now" on the Connections page. The app should ask which one to keep.
12. **HoYoLAB any time.** On the Connections page, "Open HoYoLAB" under Live Resin opens the same window again, on the page with the Real-Time Notes switch.
13. **Check-in.** Turn on Daily check-in. It should not ask you to sign in again. HoYoLAB's website should then show today as collected.
14. **Wish history.** Turn it on. The window may open for a moment and close by itself. Wishes, then History, should list your last 5-stars, and the counter should match the game's own history. If the window stays open and nothing happens, sign out of HoYoLAB in it and sign in again.
15. **Characters, exploration and events.** Turn it on and compare a character, an area's percent and an event with the game.
16. **Planner.** Turn on What to farm, set a goal on a character's page, and look at the Planner after a minute.
17. **Public profile.** Open the account menu under the game's name, choose "Name and server", type your UID, then turn on Public profile.
18. **Whole account from the game.** Close Genshin. Turn it on, press Listen, say yes to Windows, then start Genshin and enter the world. The Bag should fill and the listening should stop by itself. This is the least certain part.
19. **Other apps.** Checked by the build on GitHub.
20. **It forgets.** Turn everything off, then turn one on again. It should ask you to sign in.

## Star Rail

Add Star Rail in My games first. Its login is separate from Genshin's, so it asks once more.

- **Live Power.** Turn it on and compare Power, Reserve, Daily Training and Echo of War with the game.
- **Check-in.** Turn on Daily check-in. HoYoLAB's Star Rail page should show today as collected.
- **Warp history.** Turn it on. The last 5-stars and the counter should match the game's own history, for characters and for Light Cones.
- **Characters, events and endgame.** Turn it on. Compare one character's relics and traces, one event and your stars in Memory of Chaos.
- **What your goals need.** Set a goal on a character's page and look at the Planner after a minute. Compare one material with the game.
- **Over the game.** With Star Rail in front, the overlay should show Star Rail's numbers. The window title it looks for hasn't been checked.

## Exploration map

Have Genshin open in borderless window mode. The build on GitHub tries the shortcut, the mouse, following and marking over a picture that stands in for the game. The real game is up to you.

21. **Laying it over.** Open the game's map and press Alt+4. The first time takes a moment to fetch the pins. Drag, scroll, or pull a waypoint onto the same one on your map, then press "It fits". The other pins should sit in the right places.
22. **Marking.** Tap pins: found, check this later, and undo. Add a pin of your own. Explore, then Map, in the app shows the same marks.
23. **Areas at 100%.** Their waypoints, chests, oculi and puzzles count as found by themselves, with a dashed ring. Setting one to "Not found yet" keeps it open.
24. **Moving your map.** Press "Move my map", drag the game's map, then press Alt+4 to lay the pins again.
25. **Follow my map** (in Automatic, off at first). The pins should find your map and move with it. Watch whether the game stays smooth. Works on the main Teyvat map.
26. **Mark what I open** (in Automatic, off at first). Open a chest you haven't opened before, wait a few seconds, then look at the map. It needs the game in English and the round map facing north. This is the least certain part of the map.
