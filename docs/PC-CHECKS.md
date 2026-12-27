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
