# Tests

Checks that games slot in and out cleanly, the numbers are right, and the rules hold: connections start off, typed numbers are safe, leaks stay hidden, and connected apps see only what they were allowed.

`node tests/screens.mjs` opens the real screens in a browser, with today's pictures from the web and an account full of awkward things: banners without a name, banners with only a weapon, somebody no list knows, characters chosen by hand. The events and rewards are made up (`made-up.ts`), with one that has an awfully long name and one nobody knows the amount of. It tells of missing pictures, stray commas, empty words, round pictures on square tiles, artwork too small on its poster and names that don't line up. Run it before every installer. It isn't part of `npm test`, because it needs the web and a browser; how to start it stands at its top.

`node tests/web.mjs` opens the page a phone gets from the internet in a browser the size of a phone, with a made-up PC and a made-up server on the other side: coming in with a code, typing, being offline, a second tab, two answers, teams, signing out. `node tests/web.mjs maps` opens all six maps there with the real websites.

`node tests/windows/update.mjs` is run by the build: it updates a real Windows from the same program under a lower number to the installer that was just made, by way of the real server, and tries a spoilt one first.

Nobody real is ever asked about in the tests. `account-server.ts` is a made-up LODEST4R server, `hoyoverse.ts` a made-up HoYoverse with a made-up Windows beside it, and `maps-function.ts` runs the server's own program for the maps. The trial on Windows (`windows/`) does go to the real LODEST4R server: it makes an account whose name begins with "check-", and erases it at the end.
