# Games

One folder per game. A game piece is a single file of facts: its stamina, resets, checklist, banners and which connections it can use. It also says which features it supports, and the app shows only those.

To start a new game, copy `_template`, rename it and fill in the file. `_test` holds two made-up games, an update for one of them, and made-up leaks. Leaks always live in their own file, never inside the game's own.

Apps can get a newer piece from the server without a new installer. So before changing a file here, look whether the server has a newer one (`node server/tools/hand-in.mjs look genshin pieces`) and take over what is in it. Otherwise the next installer would bring back the older facts.
