# Design

How LODEST4R looks. Nothing here does any work: there are no timers, no saving and no game rules.

The idea behind it, a stage and an orbit, is described in [PAGES.md](../docs/PAGES.md).

- **look:** colours, lettering and the pieces every screen is made of
- **screens:** the menu (`Frame`), the shape of each page and what floats over the game, the same for every game. See [PAGES.md](../docs/PAGES.md)
- **skins:** one folder per game with its light, metal, dial, mark and scene
- **samples:** made-up numbers to look at while designing
- **map:** the exploration map, with its own sample and preview
- **preview:** the frame that puts it all on one page for a phone

Where to look when something is wrong:

- One game looks wrong: its folder in `skins`.
- A page is laid out wrong in every game: `screens`. `frame.css` holds the menu, Today and Characters, `pages.css` the other pages, `over.css` what floats over the game, `settings.css` the first start, Settings and Connections.
- A number is wrong in the real app: never here. That is in `app` or `games`.

`npm run design-page` builds the preview. A check in `tests` fails if these parts start reaching into each other or into the code.

The scenes, marks and dials are drawn for this project. The program and this repository carry no game images. The app can show pictures of characters and items, which it fetches to the person's own computer. The games' names belong to their owners: Genshin Impact, Honkai: Star Rail and Zenless Zone Zero to HoYoverse, Wuthering Waves to Kuro Games, Arknights: Endfield to Hypergryph and Gryphline, Silver Palace to Elementa. What is made here for Silver Palace is an Unofficial Work. LODEST4R is free, non-commercial and not connected to them.
