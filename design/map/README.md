# Map

The map screens: pins laid over the person's own in-game map, and the same map inside the app.

- **types.ts:** what the screens need to be told, and what a person can do on them
- **sheet.ts:** the sums behind laying a see-through sheet of pins onto another map
- **marks.ts:** when a pin counts as found, planned or still open
- **pins.ts:** draws the pins as one picture and finds the one under the mouse
- **chunks.ts:** keeps the drawn pins in pieces, so moving the map only pushes pieces around
- **live.ts:** where the sheet lies right now, kept outside the screens because it changes many times a second
- **MapView.tsx, map.css:** the screens
- **sample.ts:** made-up places to look at while designing
- **preview:** a pretend in-game map to try it on

The pretend map and every place on it are invented. No game pictures or real locations are in this folder. `npm run map-page` builds the preview.
