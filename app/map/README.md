# The map

Joins the map screens in `design/map` to real pins and saved marks. Taking this folder out leaves the rest of the app working.

- **source.ts:** what a website with pins has to offer. The real ones are in `connections/<name>/map.ts`
- **fetch.ts:** asks the Windows side for something from the web, which keeps it on the PC
- **useMap.ts:** pins, percentages and marks put together
- **loaded.ts:** keeps the pins in memory, so the map opens at once
- **ground.ts:** the map picture, drawn from small squares
- **MapOver.tsx:** the layer over the game
- **look.ts, Collect.tsx:** the two extras that look at the screen, off until switched on. The looking itself is in `app/shell/src/look`
- **MapPage.tsx:** the page inside the app

The marks are saved with the account. Their rules are in `app/core/map.ts`.
