# Connections

One folder for each place numbers can come from by themselves. Every connection is off until the person switches it on after reading its warning.

- **hoyolab:** live Resin, the daily check-in, wish history, characters, exploration, events and the endgame for the HoYoverse games. `site.ts` knows how HoYoLAB is asked. `genshin.ts`, `star-rail.ts` and `zenless.ts` know what the answers mean.
- **enka:** the characters on display in the game, by UID, without a login.
- **good:** a file from another tool.
- **enka-zenless:** the same for Zenless.
- **zod:** a file from Zenless Optimizer or a scanner.
- **nanoka:** works out what a Zenless goal still costs, from tables a fan website publishes. No login, and only the live version of the game. It also says where Zenless' pictures are.
- **names:** not a connection. The words several of them share for the same game.
- **star-rail:** Star Rail without HoYoLAB: the characters on display, a file from Reliquary Archiver or HSR Scanner, and what goals still cost. `words.ts` holds the names HoYoLAB's part uses too.
- **traffic:** listens while the game logs in. `listener` is its own small program, the only part that ever asks for administrator rights.
- **practice:** pretend. It contacts nothing and makes up its numbers.

Every id must be used once only, across all games: the app finds a connection by its id alone.

A connection never sees the login. It says what to ask, and the Windows side adds the login and refuses any website that isn't on the connection's own short list.
