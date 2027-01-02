# Tests

Checks that games slot in and out cleanly, the numbers are right, and the rules hold: connections start off, typed numbers are safe, leaks stay hidden, and connected apps see only what they were allowed.

`node tests/screens.mjs` opens the real screens in a browser, with today's pictures from the web and an account full of awkward things: banners without a name, banners with only a weapon, somebody no list knows, characters chosen by hand. The events and rewards are made up (`made-up.ts`), with one that has an awfully long name and one nobody knows the amount of. It tells of missing pictures, stray commas, empty words, round pictures on square tiles, artwork too small on its poster and names that don't line up. Run it before every installer. It isn't part of `npm test`, because it needs the web and a browser; how to start it stands at its top.
