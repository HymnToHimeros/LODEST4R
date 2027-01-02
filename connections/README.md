# Connections

One folder for each place numbers can come from by themselves. Every connection is off until the person switches it on after reading its warning.

- **hoyolab:** live Resin, the daily check-in, characters, exploration, events and the endgame for the HoYoverse games. `site.ts` knows how HoYoLAB is asked. `genshin.ts`, `star-rail.ts` and `zenless.ts` know what the answers mean. `history.ts` reads the pull history by the link a game leaves on the PC, without a login; `../trails.json` says where each game leaves it.
- **screen:** the stamina, off the game's own screen, for all six games. No login and no website. `app/shell/src/look/top.rs` reads the words at the top right, and `app/core/panel.ts` decides which of them is the stamina.
- **enka:** the characters on display in the game, by UID, without a login.
- **good:** a file from another tool.
- **enka-zenless:** the same for Zenless.
- **zod:** a file from Zenless Optimizer or a scanner.
- **nanoka:** works out what a Zenless goal still costs, from tables a fan website publishes. No login, and only the live version of the game. It also says where Zenless' pictures are.
- **names:** not a connection. The words several of them share for the same game.
- **star-rail:** Star Rail without HoYoLAB: the characters on display, a file from Reliquary Archiver or HSR Scanner, and what goals still cost. `words.ts` holds the names HoYoLAB's part uses too.
- **traffic:** Genshin's listener, and in `shared` what every listener has in common. Star Rail's is in `star-rail/listener`, Zenless' in `zod/listener`. `ears` joins them, and they are built into LODEST4R's own program: to listen, it starts itself a second time without a window, and only that one ever gets administrator rights.
- **skport:** Endfield through SKPORT: Sanity, the daily sign-in, operators, areas, trials, the pull history and what was collected on the map. `site.ts` knows how SKPORT is asked, `index.ts` what the answers mean.
- **akedata:** Endfield's recipes, machines, gear, Essences, what goals need, the game's handbook and pictures, from tables a fan website publishes. No login.
- **talos:** looks for factory blueprints players share on Talos Pioneers, only when asked. No login. Not a switch of its own: the Blueprints tab uses it.
- **wuthering:** Wuthering Waves. `kuro.ts` and `waveplates.ts` read live Waveplates with a typed-in login, off by default. The rest needs no login: the pull history from the game's own log or a pasted link, Echoes, what goals need, banners, events and pictures, and files from wavescan or WuWa Inventory Kamera (`file.ts`).
- **silver-palace:** Silver Palace's pull history, from a file two other tools write. `lab.ts` reads its calendar, codes and safes from Silver Palace Lab.
- **enka-endfield:** the operators on display in Endfield, by UID, without a login.
- **codes:** gift codes for all six games. The LODEST4R server gathers them (`server/`). If it hasn't answered for a day, the public lists are read from here. It never uses one up by itself.
- **Notice boards:** `wuthering/notices.ts` and `skport/notices.ts` read the board the game itself shows when it starts. No login. Where an event ends "with the version", the day is worked out and marked as a guess.
- **practice:** pretend. It contacts nothing and makes up its numbers.

- **hoyolab-map, hoyolab-map-star-rail, skport-map, kurobbs-map:** pins and pictures for the exploration map of one game each, from its official map. No login, nothing to switch on.
- **zenless-map, silver-palace-map:** the same for games without such a map. They start empty and hold the person's own pins.

`makers.json` is not a connection: it lists the addresses of the games' own makers, the only ones an event's page is opened at.

`starts.json` is not a connection. It says for each game where it is usually installed, what starts it, where it keeps its pictures, and which address names its newest version.

`makers.json` is not a connection either. It holds the addresses of the makers' own websites: a link that came from the server is only opened if it leads to one of them.

Every id must be used once only, across all games: the app finds a connection by its id alone.

A connection never sees the login. It says what to ask, and the Windows side adds the login and refuses any website that isn't on the connection's own short list.

One sign-in can serve several games. A login whose website can say which game accounts belong to it has `whose`, and then every game with the same `login.id` shares one sign-in. `login.once` holds the two sentences the one press shows about it: what it does, and what could go wrong.

One kind of login has no website to sign in on (`login.typed`, used only by live Waveplates). There the app shows a form. The connection's code sees what is typed for that one moment, to write the question. It is sent once and saved nowhere. The Windows side locks away what comes back (`keep`) and takes it out of the answer before anything else sees it.
