# Connections

One folder for each place numbers can come from by themselves. Every connection is off until the person switches it on after reading its warning.

- **hoyolab:** live Resin, the daily check-in, wish history, characters, exploration, events and the endgame for Genshin. `site.ts` knows how HoYoLAB is asked. `genshin.ts` and `star-rail.ts` know what the answers mean. The next games get a file each.
- **enka:** the characters on display in the game, by UID, without a login.
- **good:** a file from another tool.
- **star-rail:** Star Rail without HoYoLAB: the characters on display, a file from Reliquary Archiver or HSR Scanner, and what goals still cost. `words.ts` holds the names HoYoLAB's part uses too.
- **traffic:** listens while the game logs in. `listener` is its own small program, the only part that ever asks for administrator rights.
- **practice:** pretend. It contacts nothing and makes up its numbers.

A connection never sees the login. It says what to ask, and the Windows side adds the login and refuses any website that isn't on the connection's own short list.
