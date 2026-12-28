# Connections

One folder for each place numbers can come from by themselves. Every connection is off until the person switches it on after reading its warning.

- **hoyolab:** live Resin, the daily check-in, wish history, characters, exploration, events and the endgame for Genshin. `site.ts` knows how HoYoLAB is asked. `genshin.ts` knows what the answers mean. `zenless.ts` does the same for Zenless: Battery, check-in, Agents, events, the endgame, search history and savings.
- **enka:** the characters on display in the game, by UID, without a login.
- **good:** a file from another tool.
- **enka-zenless:** the same for Zenless.
- **zod:** a file from Zenless Optimizer or a scanner.
- **nanoka:** works out what a Zenless goal still costs, from tables a fan website publishes. No login, and only the live version of the game. It also says where Zenless' pictures are.
- **names:** not a connection. The words several of them share for the same game.
- **traffic:** listens while the game logs in. `listener` is its own small program, the only part that ever asks for administrator rights.
- **practice:** pretend. It contacts nothing and makes up its numbers.

Every id must be used once only, across all games: the app finds a connection by its id alone.

A connection never sees the login. It says what to ask, and the Windows side adds the login and refuses any website that isn't on the connection's own short list.
