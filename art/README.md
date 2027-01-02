# Art

Everything here is our own drawing: the star that travels along its orbit, as in the program itself. No game art belongs in this folder.

- `icon.svg` is the icon. `icon-small.svg` is the same picture with fewer, bolder shapes for sizes under 64.
- `installer/` holds the two pictures the installer shows.
- `make.mjs` draws the sizes Windows needs into `app/shell/icons`, and the installer's pictures. Run `node art/make.mjs` after changing a drawing.
