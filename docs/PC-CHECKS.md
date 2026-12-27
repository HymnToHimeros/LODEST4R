# Checks that need a Windows PC

None of these can be checked in a browser or on a phone.

1. **It installs and opens.** Windows warns that it is unsigned. That is expected.
2. **The overlay shows over a game.** Add Lantern Reach in My games. In Settings, press "Open a stand-in game window". The bar and cards should appear over it, and vanish when you click another window.
3. **Clicks pass through.** With the overlay showing, clicking a card should click the window underneath.
4. **Shortcuts work.** Alt+1 opens the full-screen view, Alt+2 hides the overlay, Alt+3 lets you drag cards.
5. **It never steals focus.** The stand-in window should stay the active one when the overlay appears, and when you press Alt+2.
6. **It stays light.** With a real game running, compare the frame rate with LODEST4R open and closed. Real games aren't recognised yet, so this measures the app waiting in the background, not the overlay drawing.
7. **Closing keeps it running.** The window's X hides it to the tray by the clock. Quit from there.
8. **Your numbers survive.** Type a number, quit, open it again.

## Live Resin and daily check-in

These need a PC and your own HoYoLAB account. Until they are done, this part is untested for real.

9. **Signing in.** In My games, press "Turn on" next to Live Resin, read the warning and accept. HoYoLAB's own page should open. After you sign in, the window should close by itself. Signing in with email and password is the safest bet. Google may refuse to work in this window.
10. **The number is right.** Compare Resin with the game. Commissions and weekly bosses should be ticked if you did them.
11. **Your own number wins.** Type a different Resin number and press "Update now". The app should ask which one to keep.
12. **Check-in.** Turn on Daily check-in. It should not ask you to sign in again. HoYoLAB's website should then show today as collected.
13. **It forgets.** Turn both off, then turn one on again. It should ask you to sign in.
