# LODEST4R: detailed specification

Agreed 27 December 2026. PLAN.md is the plain summary. Items are marked **Decided** (by Himeros), **Proposed**, or **Unchecked**.

## 1. Scope
- **Decided:** one program, normal app plus overlay. Order: Genshin Impact, Honkai: Star Rail, Zenless Zone Zero, then Wuthering Waves / Arknights: Endfield / Silver Palace.
- **Decided:** Astral Relay's feature list is the base. Manual entry always works. Leaks are built in with a show/hide switch.
- **Decided:** riskier connections (login cookies, game passwords) are allowed if each is off by default and optional, with a warning. See section 6.
- **Decided:** build order is skeleton first, then the HoYoverse games starting with Genshin, then the others. Features differ per game.
- **Decided:** games are slot-in pieces, not built into the base, and can be changed or removed. Other apps can work with LODEST4R. The repository is kept in a tidy, sorted layout.
- **Proposed:** Windows only. Original code. Astral Relay is CC BY-NC-SA 4.0, so no code or art is copied from it.

## 2. Fixed rules (from the project instructions)
- No memory reading, injection, hooks, simulated input, opening the game process, or changing its files.
- No stealing focus, no drawing while hidden, no meaningful performance cost.
- No telemetry, analytics or remote crash reports. Logs stay local. There is a server since 1 January 2027 (**Decided**, 14b). It hands things out and hears nothing about a person, unless they make an account or leave a login there themselves.
- Imports never silently overwrite typed values.
- Every number is labelled exact, estimated or rule of thumb.
- No game or publisher name in the product, repository or domain name.

**Wording to settle:** the instructions allow only the window's position and title as contact with the game. Two features go past that wording without touching the process: reading the wish-record link the game leaves in its own files, and listening to network traffic. Proposed added sentence: "With my opt-in, a tool may also read the wish-record link the game saves and passively listen to its network traffic; it never changes either."

## 3. Features by step

### Step 1: skeleton (no real game)
- App window, overlay (thin bar, movable cards, full-screen view), configurable shortcuts, multiple accounts, settings, local storage with export and backup.
- Pack loading and the games list in Settings; feature declarations (3.6); manual entry; the leaks switch and separate leak layer; connection switches, warnings and encrypted login storage; permission model for the app link, with the link itself closed.
- **Done when:** the made-up test pack can be added, disabled, updated and removed without changing the core; a second test pack with different features and different stamina and pull rules shows only its own features; nothing takes focus; hidden means not drawing.

### Step 2: design (**Decided** 27 December 2026)
Order of work for every part: skeleton, design, games, with game code last. No game code is merged until the person has agreed the design for that game.

- The layout of the app is in [PAGES.md](PAGES.md). It wins over older mentions of pages here.
- **Pictures (built 0.5.0):** names are matched with public lists (Enka.Network's API-docs for characters, weapons and gear, Project Amber/Yatta for materials) and the pictures come from Enka.Network. They are cut to size and kept only on the person's computer for 180 days, and a switch turns them off. No text of HoYoverse's that clearly covers fan apps was found, so whether their rules allow this is unconfirmed. LODEST4R stays free and credits the owners.
- `design/screens` draws from two plain shapes in `types.ts`: `Skin` (how a game looks) and `GameContent` (what a page shows). It imports nothing else.
- `design/skins/<game>` holds one game's colours, lettering, dial, mark and scene. Skins never import each other.
- `design/samples` stands in for real content. In the app, one adapter turns saved data and a game pack into `GameContent`. That adapter is the only place code and design meet.
- The meeting point is `app/ui/content.ts`: `contentOf` turns saved data into `GameContent`, `actionsFor` turns taps into saved changes. The app never imports `design/samples` or `design/preview`.
- `app/core` never imports from `design`. A test enforces all of these walls.
- Game names may appear in `design/skins`, `design/samples` and `games`, never in `app`.
- Sample numbers, task names and challenge names in `design/samples` are not checked facts and must not be copied into a game pack without a source.

### Step 3: Genshin
**2a, everyday**
| Feature | Source | Fallback |
|---|---|---|
| Resin and full time | HoYoLAB notes, off by default | Typed value, counted forward |
| Commissions, expeditions, realm currency, transformer, weekly boss discounts | HoYoLAB notes | Manual checklist |
| Daily sign-in | HoYoLAB, off by default | Reminder with link |
| Reset timers | Local clock and server region | None needed |
| Wish history and pity | The link the game itself saves when its history is opened, off by default (built). Only the game's own browser cache and log are read, nothing is changed | Typed, or a UIGF file from another tracker (built) |
| Pull odds | Calculated locally | Same |

The app link opens for use after 2a.

**2b, leaks and planning:** leaks, collection, goals, materials, daily farming plan, event calendar, backlog. Backlog entry: name, type, still obtainable (yes/no/unknown), pulls remaining, number label, source. HoYoLAB gives exploration percentages, not individual chests, so remaining pulls are estimated.

**2c, scoring and import:** team builder, artifact checker, passive traffic import. Irminsul shows the import works for Genshin; it needs administrator permission and must start before the game connects.

### Step 4: Star Rail, then Zenless
Reuse the HoYoLAB connection. Own rules, team logic and gear logic.

**Star Rail (built 28 December 2026, not yet tried with a real account):**
- `games/star-rail` holds the numbers, with where each one comes from. `tests/star-rail.test.ts` checks the odds against the averages the game publishes.
- **A stamina can wait for another** (`after`): the Reserve only fills while Power is full. Spending Power first settles what the Reserve has gained.
- **A prize can be either** (`featured.either`): some characters can be the featured one or a lost chance, so the name alone doesn't tell. The history then leaves it open, unless the one before was lost, because the next is always the featured one.
- **HoYoLAB** (`connections/hoyolab/star-rail.ts`): Power, Reserve, Daily Training, Echo of War and weekly points; check-in; characters, events, running warps and the endgame. Full stars tick the endgame off. HoYoLAB sends relics without the name of their set, so that comes from Enka.Network's public list, asked without the login.
- **What goals need** (`connections/star-rail/needs.ts`): HoYoLAB has no such calculator for Star Rail. Prices come from Nanoka, only from the version it marks as live. Not counted: experience items, small stat traces and bonus abilities. Someone standing exactly at a level where an ascension is due counts as not ascended. HoYoLAB's trace levels may include the extra levels from Eidolons, so a little too little can be shown for them.
- **Public profile:** tried against 17 real public profiles with 66 characters, every name and stat was recognised.
- **File from another tool:** version 4 of the format Reliquary Archiver and HSR Scanner share. Written from their source code, not yet tried with a real file. It also fills Stellar Jade and passes, and asks first if those were typed in.
- Listening to the game's traffic was added in 1.0. See step 6.

Zenless (built 28 December 2026, not tried with a real account): facts, sources and decisions are in `games/zenless/README.md`.

### Step 4b: more from the same data (built 28 December 2026)
Himeros asked for more features in the games that exist, and for missing data to be worked out by ourselves. What is worked out always says *estimated* or *rule of thumb*. None of it has met a real account yet.

- **Luck** (`app/core/luck.ts`): average pulls against the usual, how many players would have needed more, won and lost chances, pulls by month. The first prize on record is left out, because its count may have begun earlier, and so are guaranteed ones when counting won chances.
- **What the savings are for:** any number of copies from every banner paid with the same money as the first. The chance of getting all of it is exact arithmetic on the chances in the game file, which are themselves estimated.
- **How the odds grow:** in one even step from `softFrom`, or in several (`softThen`) where that was published or measured. What each number rests on, and where sources disagree, is in the README of each game. Last checked on 28 December 2026.
- **Primogems in chests:** `finds` holds the least each kind of chest gives, `findsIn` the areas where it is less.
- **Coming versions** (`app/core/versions.ts`, `versions` in the game file): announced days, then the usual rhythm. An `expected` day is for a version that was not announced, but follows from what the game said, such as the day the version before it ends. It is still shown as a rule of thumb. Versions nobody has announced get no name. Leaks stay a job for the server.
- **Judging pieces** (`app/core/gear.ts`): without a choice of your own, the wanted stats are guessed from the main stats worn (`collection.leads`). Nobody's skills are read, so this is not the team logic. It gives what a piece will probably reach, better free pieces for a character, what is worth levelling and what suits nobody.
- **What farming costs:** a connection may give a need `each`, the average stamina for one. Sources are in the README of each game. A need without it is said not to be counted.
- **Chests** (`collection.finds`): only areas marked on the map, and only the least each kind gives.
- **Challenges:** a checklist item with the same id as its reset is a challenge. It has one place on Today, and an end read from the account beats the counted one.
- **Things that take a while** (`Reading.back`): expeditions, the transformer and the realm come back when HoYoLAB says so. A tick made by hand is never changed.
- **Reminders** (`app/core/reminders.ts`, `app/shell/src/remind.rs`): off until switched on. Ordinary Windows messages, one for each game at a time, and each thing once for as long as it is true. Quiet hours by the computer's clock: what comes up then is said afterwards, if it is still true. A game can be left out. Settings shows what is coming in the next day.
- **Cover:** a character of your choice stands on Today and on All games. Without a choice it is the one raised the most.

### Step 5: Wuthering Waves, Endfield, Silver Palace
Built 28 December 2026 in the order Endfield, Wuthering Waves, Silver Palace. Not tried with a real account. Facts, sources, how sure each is and what was decided are in the README of each game's folder. `tests/last-three.test.ts` checks them.

What the core learned, without knowing any of these games:
- **A stamina's maximum can grow** (`grows`): each account has its own, read or typed. `warns` says when it will be full overnight.
- **A second count on one banner** (`run`): every pull made on it, with `marks` for what comes after so many. `carries` keeps it from banner to banner. A counter can be `fresh`, so it starts again with each new banner, and `onlyFeatured`, so another prize just as rare leaves it alone.
- **A featured prize that is certain once** by a number of pulls on one banner (`featured.within`), without a guarantee after a loss.
- **A pull carries what is known about it:** free ones count toward nothing, and won or lost chances come from the source where it knows.
- **Pages only some games have:** `pages` in the game file switches on Echoes, Gear, Factory, Trials and City. Everything on them can be typed in, and typed things are kept apart from what a connection reads.
- **Blueprints and a guide** (`works.prints`, `guide` in the game file, `app/core/prints.ts`): layouts kept by code, picture or hand, each with a list of what to place, shown over the game on Alt+5. LODEST4R only shows them. It never builds, types or clicks in the game. A code can't be read into its contents, so what it needs is typed in or comes from where it was shared. `connections/talos` finds shared ones, one page at a time and only when asked.
- **Pictures of one's own** (`app/shell/src/own.rs`) stay in a folder on this computer and are not part of a backup.
- **Files that aren't text, and pasted links** (`bytes`, `files`, `paste` in `app/core/connection.ts`).
- **Part of a login inside a question:** a connection writes `{{cookie:NAME}}` and the Windows side fills it in, only for websites the login may go to. No connection ever sees it.
- **A line the game's owner asks for** (`notice`) stands at the foot of each of its pages.

- **A login that is typed in** (`login.typed`), for a company with no sign-in page of its own. What is typed goes into one question and is then forgotten. `keep` names the parts of an answer that belong to the login: the Windows side locks them away and takes them out before any window sees the answer. `form` and `seal` send a filled-in form with the sum some servers want. Only Wuthering Waves' live Waveplates use it. They are off by default with the highest risk shown, and typing the number in stays the normal way.

### Step 6: every game gets what Genshin has (built 28 December 2026, for 1.0)
None of it has met a real account or a running game.

- **Listening to the game** (off by default, highest risk): now also Star Rail and Zenless. Not possible for Wuthering Waves, Endfield and Silver Palace: their traffic is locked with keys no open project publishes, and the known way to get them reads the game's memory, which LODEST4R never does.
- **When somebody played** (`app/core/plays.ts`): signs are stamina that was spent, new pulls, finished tasks and numbers that only grow while playing (`About.marks`). Whether the game ran on this computer tells one's own play from somebody else's. Endfield's sign-in time comes from SKPORT and is exact (`Reading.played`). Everything else is estimated.
- **Gift codes** (`codes` in the game file, `About.codes`): public lists or typed in. Never used up automatically.
- **Events from the games' own notice boards** for Wuthering Waves and Endfield. `guess` marks an end that was worked out from the version calendar.
- **Exploration without percentages:** the map keeps which region an area belongs to (`MapMarks.within`), so marks alone can say how far a region is. `collection.finds` now also covers Star Rail, Wuthering Waves and Endfield.
- **Not built, and why:** Silver Palace's pull history straight from its link, because the link seems to work only once and the game's own page uses it up. "Follow my map" and "Mark what I open" outside Genshin, because no real pictures of the other games' maps were there to try them on. Endfield's whole inventory, because SKPORT lists it without names or levels.

### Step 7: new ideas for 1.0 (built 28 December 2026)
None of it has met a real account or a running game.

- **I have 20 minutes** (`app/core/route.ts`): what could be done now in every game, with its worth and length, put together so that it fits the time. What is lost soonest comes first, and the start of each game counts. Lengths are in the game file (`time`, rule of thumb, our own guesses) until the person has done a thing with LODEST4R; then their own time is used.
- **Journal** (`journal.ts`, `app/ui/playing.ts`): time comes only from which window is in front, looked at every 20 seconds. What a session brought is the difference between before and after, settled once the websites have caught up. Play time is estimated.
- **Savings log** (`savings.ts`, `AccountData.log` and `purse`): pulls earned, spent and left each month. Three sources, best first: typed in, the game's own monthly record (Genshin, Star Rail and Zenless, connection "Monthly savings record", off by default), and worked out from savings and pulls. The addresses of the monthly records come from genshin.py 1.7.32 and were never tried with a login. For Wuthering Waves, Endfield and Silver Palace no such record was found, so they are worked out or typed.
- **Your sky** (`design/screens/whole/night.ts`): every pull of the highest rarity is a star. Without a history, the characters owned stand in, and the page says so.
- **Rehearse** (`rehearse.ts`): pretend pulls with the same odds as the counter. Nothing is saved. Only the highest rarity is drawn.
- **Character cards**, **search everything** and **one calendar**: see PAGES.md.
- **Codes that redeem themselves** (`connections/hoyolab/redeem.ts`, `app/core/codes.ts`): Genshin, Star Rail and Zenless, off by default, medium risk, one switch per account. It uses the sign-in and the publisher's own gift website, never the game. Every new code once, 6.5 seconds apart, results written down one by one. It stops at a human check or when the sign-in ran out. What the answers mean was learned from genshin.py 1.7.32 and three open projects. Never tried with a real login. Wuthering Waves and Endfield take codes only in the game. Silver Palace has a gift website, but its login can't be picked up by our sign-in window, so there it stays Copy and "Use on the website".
- **Savings that keep count** (`app/core/flow.ts`): the typed or read number stays as it is and is the starting point (`wallet`, `walletAt`). What came and went since is worked out each time it is looked at, so nothing is missed while the computer was off, and no server is needed. In: things ticked off that pay (`rewards` in the game file), gifts of redeemed codes, events seen as done, and an account manager. Out: pulls from the history or noted by hand, tickets first. The game's own monthly record, where it is on, replaces every guess between two readings. A read number that differs still asks first. All of it can be switched off.
- **Account manager** (`AccountData.help`): who, until what day, what they do, and what each thing pays if it isn't the usual. A day, week or round counts when it is over, or on the last day of the help. Always estimated. What they do is left out of "I have 20 minutes", reminders and what is still to do. It feeds the planner and the savings log.
- **What isn't counted by itself:** exploration, story, shop, gifts by mail, and the daily check-in's gifts, unless the monthly record is on.
- **On Windows:** finished pictures go to `Pictures\LODEST4R` and never replace one that is there. The wallpaper only changes when the person presses the button.

### Step 8: four things that pull the rest together (built 28 December 2026, for 1.5)
Himeros found 1.0 too much to take in, so these replace pages and doors and add none. None of it has met a real account or a running game.

- **What comes first** (`app/core/first.ts`): everything open in every game in one order, each with its reason and one button. What is lost for good and worth much comes first (rule of thumb). "Not this time" puts a thing aside until its round is over. It took the place of the doors Today, Before a break and Gone within a week on the start page, and of This week, Challenges, Resets and Events in each game.
- **While you were away** (`away.ts`, `AppState.visit`): after three hours without a look, one line on the start page says what happened by itself: codes redeemed, what somebody else did, pulls, stamina that ran full, somebody playing elsewhere, banners that left, versions that began. It goes once it was read. Exact where something was read, otherwise estimated.
- **The way to somebody** (`goal.ts`, `AccountData.aim`): pulls saved, pulls it takes for the chosen odds, what comes in until the day, and what is open now and would close the gap. The day is the end of the banner if it runs, otherwise the day saved up to. A daily that was only done on some days counts at that rate once five rounds are known. Everything in the list can be left out. The chance is estimated.
- **The account manager's report** (`report.ts`, `waste.ts`): each task by day or round over two weeks. Done and not done come only from what a login or listening saw (`rounds.ts`). A round nobody looked at shortly before its end stays unknown and is never called missed. Stamina lost while it stood full is worked out when the number changes, and kept for 60 days (estimated). The list to send them is written from what they are to do, the events, the materials still needed and what they must not spend. LODEST4R never sends it, the person copies it.

### Step 9: after the first test of 1.0 (built 28 December 2026, for 1.5)
- **Opacity:** two settings, one for what lies over the game and one for the artwork behind the pages (`Settings.solid`). Words stay fully solid.
- **Settings that are new in 2.0** (`Settings` in `app/core/types.ts`): `size` (the window, and the bar with the cards, each by itself), `motion` (full, calm, still), `opening`, `start` (the page it opens on), `reminders.quiet` and `reminders.muted`. An older saved state gets the usual values.
- **Start with Windows** (`app/shell/src/along.rs`): off until switched on. One line in the person's own start list, with `--tray`, so no window opens. Uninstalling takes it away.
- **Backup as a file:** saved to Documents, folder LODEST4R, never over an older one, and never with a login. Opening one shows what is in it and asks before anything is replaced.
- **HoYoLAB login:** a refused part of the login no longer counts as the whole login having ended. A connection that needs another part of it says so and asks for that part alone.

### Step 10: after the test of 1.5.0 (built 29 December 2026, for 1.5.1)

- **Listening:** big messages were lost on the way, and Genshin sends each only once, so everything after the first gap was missing. It now listens in a way that keeps big pieces, and carries on after a gap by itself. Checked on Windows with made-up traffic, not with the real game.
- **Pull history:** by the game's own link, see 10.
- **Account manager:** a service has a first day, a number of days and a last day, each worked out from the others (`app/core/services.ts`). It shows how far it is, how many days are left, and what was seen done, seen open and not looked at. Earlier services are kept and can be typed in. Only what a login or listening saw counts as seen; the rest is marked as estimated. A server can later report rounds the same way a connection does (`importDone` with its own name in `by`), without a change to the page.
- **Artwork:** sharper sources, the face decides the crop, no round portraits. A banner whose featured character has no picture yet shows the game's own scene and says so.

### Step 11: after the listening test of 1.5.1 (built 29 December 2026, for 1.5.2)

- **Whose account:** Genshin's UID was worked out from the numbers of things in the bag. That was an assumption of ours, and for the person it gave a UID that isn't theirs. Now it is read from the server's answer to signing in. The UID that HoYoLAB or the person gave always stays. If the game says none, everything goes to the only account of that game. If it says another one, nothing is lost: LODEST4R asks once whose it is and remembers it (`heardAs`). Checked with made-up traffic, not with a real login.
- **One program:** the three listeners are parts of LODEST4R (`connections/ears`). The installer removes the old ones, and one permission covers all games.

### Step 12: new features for 2.0 (built 29 December 2026)

Chosen by us, no server and no team logic needed. No new page: everything stands where somebody already looks.

- **Start button.** On each poster, in the rundown, above every page of a game, on the steps of "I have 20 minutes" and in the menu by the clock. `connections/starts.json` says per game where to look, `app/shell/src/start.rs` looks and starts. The order: a file the person chose, Steam, Epic, the game's own program, the maker's launcher. Wuthering Waves is started by its own program too, also when Steam or Epic put it there, and is told which quality of its files is installed (`-krqlv`, read from the notes its launcher leaves). Endfield (outside Steam) and Silver Palace check that their own launcher started them and close otherwise, so their launcher is what opens; that check is left alone. A game that isn't found asks once for the file. Windows starts the file like a double click does. **Nothing is opened, read or changed in the running game:** whether it runs is known from the window's title alone.
- **One yes instead of one at every start (2.0.3).** Genshin, Star Rail, Zenless and Wuthering Waves want administrator rights. The first press on Start asks once; `app/shell/src/play.rs` then puts a copy of LODEST4R and a list of the games into a folder only administrators can change, and a task of Windows runs that copy. It starts only files that are exactly what they were at the yes, or signed by the same maker, and refuses if anything else that can run lies in the game's folder; then Windows asks again. Not covered: the moment between that look and the game loading its parts. The Games page takes the permission back, and so does uninstalling.
- **Update first.** The installed version is read from a small file beside the game and compared with the newest one the maker's own address names (exact). An older game shows Update and opens the launcher; "Start anyway" stays. A version that can be downloaded ahead is mentioned. Genshin, Star Rail, Zenless and Wuthering Waves only, asked every 6 hours, can be switched off. Not for games from Steam or Epic, which update themselves, and there is no such address for Endfield and Silver Palace.
- **The way through comes along.** The step of "I have 20 minutes" stands on the bar over the game, with Done and Leave it out in the full view.
- **Left open.** 8 to 45 minutes after a game was closed, one message names what is still open there and ends today. Only with reminders on (`app/core/left.ts`).
- **How much of a game:** Everything, The essentials, or Take a rest until the next version (`app/core/tempo.ts`). A resting game is silent and leaves every list. It says how many pulls stay behind, estimated.
- **Your pictures.** Pictures taken in the game during a session stand with it in the journal, open large and can become the wallpaper. They stay in the game's folder and are only read.

Checked with a made-up game on Windows and made-up accounts. Not tried: a real game, the launchers' own answer to being opened for one game, and where Wuthering Waves keeps its pictures.

### Step 13: gear at a glance, and the phone (built 31 December 2026, for the version after 2.0.3)

Chosen by us. Both work without the server and without the team logic.

- **Gear at a glance (Alt+6).** With a piece of gear open in the game, its worth stands beside it: how good its lines are for the person it suits best, compared with what that character wears. The picture of the game's window is read with Windows' own text reader (`app/shell/src/look/glance.rs`), the words become a piece in `app/core/panel.ts`, and `app/core/worth.ts` says how many of a hundred such pieces it beats, by playing them out. Each game's file says how its pieces are built (`collection.panel`); where from stands in the game's README. Genshin, Star Rail, Zenless and Wuthering Waves. Endfield and Silver Palace have fixed gear, so there is nothing to judge. The number is a **rule of thumb** and says so. If the stamina stands at the top of the same picture, it is taken along as an import and never replaces a newer typed number without asking (reading it all the time has a switch of its own, step 15). No gear is read before the keys are pressed, it ends with the same keys or after 30 seconds without a piece, the pictures aren't kept, and the game itself is never touched. The game has to be in English. Windows often leaves out "HP", because it is so short: a value that stands alone where such a line belongs is taken as HP. If a value can't be read, the card names the stat, shows a question mark and says that the piece may be worth more.
- **LODEST4R on the phone.** Section 14a.

Checked on Windows with real players' screenshots over a stand-in game, and with a phone-sized browser on the program's own address. Not tried: a real game, a real phone, and Windows' question about the network.

### Step 14: looking things up over the game, and the story read aloud (built 31 December 2026)

Himeros on gear at a glance: "Don't we have something like this in the app already how is that new?" So before anything is called new, it is held against the list in PLAN.md, "What it already does". New means something players leave LODEST4R for today, or can't do anywhere. A quicker way to something the app does is an improvement and is called that.

- **Look something up (Alt+7).** All words on the screen can be pressed, or something is typed. A video search or the game's wiki opens in a small window over the game (`app/shell/src/guide.rs`). It stays while the game is played: only the video is left of the page, the mouse goes through it, Alt+8 pauses, Alt+9 goes back ten seconds. The window can be moved, sized and made see-through. The last pages are kept with the place in their video. Each game's file says where to look (`lookup`).
  - The window shows ordinary websites. It has a browser folder of its own without any login of LODEST4R, opens only https, downloads nothing, and has no way to call the program. What it remembers can be erased in Settings.
  - The overlay takes the keyboard only after a press on its field, and gives it back by hiding for a moment. Meanwhile the game counts as in front.
- **The story read aloud (Alt+0).** The part of the screen with the dialogue (`dialogue` in the game's file) is read like the gear, `app/core/dialogue.ts` finds who speaks and what, and Windows' own voices say it (`app/shell/src/say.rs`), offline. Everybody keeps one voice; it can be changed or silenced in Settings. A line is read once it stood there twice the same, and only what is new of it.
  - It can't tell whether the game already has a voice for a line, so it is switched on by a key and off again.
  - Every line is kept in `story/<game>/<day>.jsonl` on the PC, outside the saved file and the backup, and can be searched in the Journal under Story.
- Both need the game in English, because the text reader is set to English.

Tried on Windows over a stand-in game: real screenshots of dialogue in Genshin and Star Rail; for Zenless, Wuthering Waves, Endfield and Silver Palace only talks drawn at the places others measured. Not tried: a real game.

### Step 15: one press for everything, and the stamina off the screen (built 1 January 2027, for 1.0)

Himeros asked for one thing to press in the Connections page for all games that turns everything on by itself after signing in once, and for live stamina "on our own" wherever that is possible.

- **Everything at once** is the first thing on the Connections page (`app/window/Everything.tsx`, `app/ui/everything.ts`): a ring with one star for each connection in all games (`design/screens/Ring.tsx`). The press shows one warning first (section 6). Then what needs nobody comes on, the websites' sign-in windows open one after the other, what has no page of its own is typed in right there, and Windows asks once whether it may listen. What is left out, closed or refused stays off and says why. Nothing is ever called on that isn't. What only the person can do afterwards stands in one list with the button for it, and what is tried again by itself in another. Where somebody typed a number before and the account says another one, the list asks once for all games, and one button takes the real ones over. Until then the typed ones stay. A stamina that stands one point further than a typed one has filled to is still the same number, because nobody types in how far the next point was.
- **A sign-in of its own for each game** (**Decided** by Himeros after the first test of 1.0.0, 2 January 2027: they use another HoYoLAB account in each HoYoverse game, and 1.0.0 had put Genshin's on all three). The one press asks for Genshin, Star Rail and Zenless one after the other, by name, each on an empty page in a browser of its own. Nothing is shared silently, on a single switch neither. The website is asked who belongs to a sign-in (`whose` in the connection's login), and if one that is there already knows the next game too, a button offers it, with the name, UID and level it has in that game. Only then do two games live from the same one (`via` in the saved connection, `agreed` because the person said so). Each game keeps an encrypted login of its own in any case. A game that isn't in a sign-in stays off and says so.
- **Another account for one game.** "Use another account" on the HoYoLAB leaf of a game and in Settings, Game logins. The page opens empty, and until the new sign-in works and has that game, nothing changes. Then UID, name and level are the new one's. What was read about the other one goes: stamina, savings, ticks, characters, events, the monthly record, what was redeemed. What was typed stays, and so do pulls and the bag, because those come from the game on this PC. A name the person gave stays too. Whoever installed 1.0.0 finds a line under "Waiting for you" for each game that lives from another one's sign-in without anybody having said so: "Sign in for Star Rail" or "Yes, it's mine". If another UID stands here than the one that signed in, LODEST4R asks whether the new one is right instead of refusing it.
- **Kept apart everywhere.** An answer about another UID than the one here is thrown away whole, on every PC. The key that renews a sign-in and the server's copy for the check-in belong to one sign-in, so a game with its own gets neither from the others. A second PC that keeps its logins in the account takes over the new one by itself, and never brings the old one back. If somebody has several accounts in one game, the one with the UID written here is read, else the one on the server picked here, else the one with the highest level; the server is put right and the app says so.
- **A new sign-in is tried before it counts.** It is saved under a name of its own (`-new`), and only takes the place of the old one once the website accepts it and it belongs to the right account. Signing in as somebody else breaks nothing. If whoever is signed in there from before is no longer accepted, that is erased and the page opens empty, so nobody has to log out first.
- **When a part runs out.** HoYoverse ends the part for gift codes and the monthly record every few days. One new sign-in brings it back in every game, also for people who signed in once per game before.
- **The stamina off the game's screen** (`connections/screen`, `app/shell/src/look/top.rs`, `app/core/panel.ts`). Each game has a switch for it, off by default like all others. While the game is in front, Windows' own text reader looks at the top right corner of its picture, where all six games write a number like 143/240 (from three fifths of its width on, so that the app's own bar in the middle isn't read along with it): every two seconds while the mouse pointer is there, because then a menu is open, otherwise every twelve, and only when something changed. A number counts only with the right maximum and if two readings at different sizes agree. No picture is kept and nothing leaves the computer. If the game's own UID at the bottom belongs to somebody else, nothing is taken over. A typed number is never replaced without asking. Where the number stands was seen in players' pictures of Silver Palace, Endfield, Wuthering Waves and Zenless, and is known from guides for Genshin ([wiki](https://genshin-impact.fandom.com/wiki/Map)) and Star Rail ([HoYoLAB](https://www.hoyolab.com/article/5045402)). For Silver Palace this is the only way, and it reads both of its staminas. Endfield's maximum grows with the account, so it has to be known first, from SKPORT or typed in once.
- **Not part of the press:** starting Endfield and Silver Palace without their launcher (its own switch and its own ban risk), leaks, and everything in Settings.
- **Who checks in:** the app while it is open. The server (14b) only takes over if it is still undone later the same day.

Tried: made-up accounts for every way it can go wrong. On Windows, 1 January 2027: HoYoLAB's and SKPORT's real sign-in pages open one after the other, without an account, and the number was read right from real players' pictures of Silver Palace, Wuthering Waves, Zenless and Endfield over a stand-in game, and from drawn ones for Genshin and Star Rail. Not tried: a real account, a real game, and whether Google lets somebody sign in inside that window.

### Step 16: an account, the phone from anywhere, and logins that renew themselves (built 1 January 2027, for 1.0)

Himeros asked for an account system of LODEST4R's own: the data on the account and not only on one PC, the app on the phone, and game logins that sign themselves back in when they run out. What an account is and how it is locked stands in 14e. Without one everything works as before.

- **Settings, Your account:** making one (a name and a password, nothing else), signing in, every signed-in device with a way to sign it out, a new password, a new recovery code, going back to an earlier day, signing out here, and erasing everything on the server.
- **Data on every device.** What changes on one is on the others a moment later. Two devices may change things at the same time, also without the internet, and both changes stay. Only where both changed the very same thing, one of them counts, and if the other one was typed in by hand, the app asks which one it should be ("Two answers", on the account page and on the phone). Nothing typed is ever lost without a word.
- **The phone from anywhere (14a):** built, and on hold since 2 January 2027. The program doesn't offer it.
- **HoYoLAB signs itself back in.** Settings, Game logins, or the link beside "Sign in" on the Connections page. Off by default, **high risk**, with its own warning: the HoYoverse email and password are typed into LODEST4R once, locked so that only HoYoverse can read them, and sent there. HoYoverse gives a key for them, as it does to HoYoLAB's phone app. Only the key is kept, encrypted by Windows, and only HoYoverse's sign-in service ever gets it. Whenever a login has run out, the key brings new ones for every game that lives from that sign-in, and each is tried before it takes the place of the old one. This is the one place where LODEST4R sees a HoYoverse password, so nothing else ever switches it on, the one press of step 15 included.
  - Written after genshin.py 1.7.32 (MIT). HoYoverse's answer to a made-up key and to a made-up address was seen on 1 January 2027. **Unchecked:** how long such a key lasts. When it ends, the page says so and asks for the login once more.
  - If HoYoverse wants a code from a mail, the app asks for it. If it wants to know whether somebody is human, its own question opens in a window, and the person answers it. Nothing in the app does.
  - The other websites: Kuro's login renews itself with every use. SKPORT gives a new pass for every visit as long as its login lives, and how long that is isn't known. Silver Palace has no login that LODEST4R could pick up.
- **Game logins in the account.** Off by default, some risk, its own warning. Saved logins for websites go along in the account, locked with a second key that only computers get where the password was typed. A second PC is then signed in without anybody typing, and a newer login on one helps the other. A phone never gets that key, and the server can't open them. It has to be said on each PC: another device that turns the switch on speaks only for itself. When a game account is removed on one device, its logins are erased on the other PCs too. Kuro's login stays out, because it changes with every use and two PCs would throw each other out.
- **Check-in while the PC is off.** Off by default, **high risk**, its own warning, one switch for each sign-in. A copy of that login goes to the server, which can read this copy, or it couldn't use it. It is used for the check-in alone (14b), is renewed by the PC whenever the login is, and is erased with the switch, the connection or the account.

Tried: made-up accounts on the real server, erased afterwards. Two and three made-up devices changing things at the same time. A made-up HoYoverse for every way a sign-in can go. The phone page in a phone-sized browser, with the real map websites. GeeTest's own public trial of the human check in our window. Not tried: a real HoYoverse account, a real iPhone, two real PCs.

### 3.6 Feature declarations
- A pack lists each feature as supported, manual only, or absent. The app shows only supported and manual ones.
- The core must not assume HoYoLAB, one stamina type, a fixed refill rate, one daily reset, a 50/50 rule, one pity counter or one pull currency. Packs define all of these, including several counters at once: Endfield's limited character banners count to 80 and to 120, and the free ten-pull counts toward neither. A pack can also define several stamina pools: Silver Palace has two, Vitality and Free Time.

### 3.7 Evidence per game (looked up 27 December 2026, nothing run by us)
| Feature | Finding |
|---|---|
| Notes and stamina: Genshin, Star Rail, Zenless | Present in genshin.py source |
| Daily reward and pull history: same three | Present in genshin.py source |
| Exploration | Genshin: percent per area. Star Rail: total chest count seen. Zenless: a percent per area (`area_collections`), described only by projects for the Chinese site |
| Traffic import | Genshin: Irminsul. Star Rail: Astral Relay, using Reliquary Archiver. Zenless: Hollow Archive with the lists of zzz_packet_capture. All three built. Wuthering Waves, Endfield, Silver Palace: impossible without the game's memory |
| Wuthering Waves pulls | Several open trackers use the in-game history link; one reports six months of history |
| Wuthering Waves stamina | One project (Valdi1111/WebsiteValdi) reads it through the launcher login. Its documentation says the email and password are used once and only a login token is kept; Google, Apple, Steam and PlayStation-only logins are not covered. Data comes from the last server save, so it can lag. Optional risky connection under section 6; manual entry stays |
| Endfield sign-in | Several open tools through SKPORT, its companion site |
| Endfield stamina ("sanity") | At least three open tools say they read it through SKPORT (akef, endfield-widget, WebsiteValdi). Gryphline's own launcher also shows it while the game is closed |
| Endfield pulls | Read through the account login, from the official record page (akef, WebsiteValdi) |
| Silver Palace | Released 14 December 2026. No website or app found that tells the stamina, a daily sign-in or owned characters (stamina looked for again on 1 January 2027, in English and Chinese; it is read off the game's screen instead, step 15). Three ways to import pulls: copy the link the game shows while its history page is briefly blocked (silverpalace-toolkit), read that one page's traffic (silver-palace-exporter), or use the login saved on the computer (tracker-import, riskiest, not advised) |
| Silver Palace pull rules | Official letter, 19 December 2026: featured character by pull 100, featured Motive (weapon) by pull 80, chance rising from pull 66, count carried to the next banner of the same kind. No rule that a lost 50/50 guarantees the next: a standard 5-star is reported not to reset the count |
| Fan rules, last three games | Read 28 December 2026. Kuro Games' rules leave software out, so they give no permission. Gryphline's and Elementa's do not mention software. The app must say it is unofficial; for Silver Palace the wording is "Derivative Works of Silver Palace" or "Unofficial Works" |

## 4. Leaks
- One global switch covers app and overlay. Hidden means absent from search, planner, calendar and team results.
- Every record carries: status (leaked or official), source name, source link, date fetched, game version, last changed.
- Leaked and official records are stored separately. Leaked values never overwrite official ones.
- On release, the official record takes over and the person's goals and notes move to it.
- Team scores that use leaked kits are tagged "based on leaked data".
- Only already public sources. Sources are replaceable, because these sites close: Hakush.in reportedly shut in February 2026.
- **Where they come from (decided, built 1 January 2027):** the server (14b) gathers leaks and the app reads them from it. No leak is stored in the repository or shipped with the program. First source: the public Telegram channel https://t.me/Seele_Leaks, read once a day, forwards included, with the original channel kept as the source name.
- **Sorted twice.** At once by simple rules: which game, which version, what kind. Once a day, right after, Claude looks at the pictures and writes a name and a plain description, and hides what is no leak. Until then the app says that nobody has looked at it yet.
- **Pictures** stay on Telegram's own servers, and the app fetches them from there when somebody looks. Their addresses change, so the server renews them once a day.
- **A leak goes** when its version is out. What gives away the story is covered until it is pressed.
- **Second source, for new characters and weapons (built):** nanoka.cc, for Genshin, Star Rail, Zenless and Wuthering Waves. Something counts as leaked when it is in the test version and not in the live one. No terms or licence found, so the server asks once a week, once for everybody, and only takes names, pictures' addresses and a few facts.
- Himeros can also type in a leak by hand.

## 5. Team logic (**built** 1 January 2027, `logic/`)
How it reasons: `logic/RULES.md`. How somebody new is added: `logic/ADDING.md`. Here is how it sits in the app.

- **One page per game, Team.** It works out the best teams from the person's own characters with their level, weapon, gear, skills and copies, as far as the app knows them. Whatever isn't known counts as well built, and the page says so beside the number. Somebody no connection names can be ticked by hand, and anybody can be left out.
- **Percent (estimated):** 100% is the strongest team of that game with everybody well built, leaked characters not counted. "As you are now" counts the real gear, "Once built" what the same people could reach. Real results lie closer together than damage, so a team with half the damage shows more than 50%.
- **Every team says** why it works, what is weak, who acts when, what to improve first, and which guide lists it. A team is a known team, our own find (played out in full) or an idea for this account.
- **More on the page:** two teams that share nobody, who would help the account most, and what to give each character.
- **Guides' teams are the base (Decided).** A team of our own that is weaker than the guides' best for that character isn't shown.
- **It runs on the PC,** beside the page, so nothing stands still, and only when somebody opens the page. Nothing about the account leaves the PC.
- **The data** comes with the program. Newer data comes from the server (14b) and is only taken if it fits this version. Without the server everything works with what is there.
- **Leaked characters** count only for somebody who has them, or as a wish, always marked, and never with leaks switched off.
- gcsim is AGPL, so it stays a separate program: it is used to work out Genshin's numbers beforehand and isn't part of the app.

## 6. Accounts and risky connections
**Decided:** every connection that uses a login cookie, password or other unofficial access is off by default, is optional, and shows a warning before it is switched on. **Proposed** details:
- One switch and one warning per connection and per account. **Decided** by Himeros on 1 January 2027: one press on the Connections page also switches on everything in every game (step 15). Its one warning says for each way what it does, what could go wrong and how risky it is, and every way and every game can be left out. An update never switches one on.
- The warning names: what it uses, where it is sent, what could go wrong (account action, login theft, breakage), what it gives, and the manual alternative.
- Risk levels shown: login cookie (HoYoLAB, SKPORT), game password (Wuthering Waves launcher login, highest), passive traffic import, pull-history link.
- Use the least powerful method available: a cookie or token before a password. Where the company has its own sign-in page, use that page so the app never sees the password. The one exception is a sign-in that is to renew itself (step 16): the person types the password in for that on purpose, and the way without it stays.
- Where a password is unavoidable, use it to get a token and then drop it. Keep the password only if the connection can't work otherwise, and say so in the warning. For Wuthering Waves, one open project does it this way; not tested by us.
- Logins are encrypted with the Windows account's own protection, sent only to that game company's servers, and never appear in logs, exports, backups, the app link or another connection. Two switches, each off by default, let them go further: locked into the person's own account for their other PCs, and as a copy to the server for the check-in with the PC off (step 16).
- "Forget this login" deletes it from the app and stops the connection. It also explains how to end the session on the company's side.
- A human check is shown to the person. The app does not use solving services.
- Online status: "probably playing" from a stamina drop only, labelled a guess.

## 7. Build approach (Proposed)
- Tauri: a small desktop shell with a Rust core and a web-style interface. Astral Relay uses the same, which shows it suits this job.
- One shared core plus game packs, connections and an app link. See sections 12 to 14.
- Overlay is a separate click-through window that never takes focus. Works in windowed and borderless modes.
- The skeleton saves to one file on the computer, keeps the previous copy beside it, and can export a backup. Move to a local database when pull history and collections arrive.

## 8. Numbers to confirm before coding
| Number | Value | State |
|---|---|---|
| Resin cap | 200 | Reported 2024, recheck |
| Resin refill | 1 per 8 minutes | Reported 2024, recheck |
| Character wish guarantee | by wish 90 | Reported, recheck |
| Capturing Radiance chance | Sources disagree | Unresolved; use the in-game wish details |

## 9. Repository
- github.com/HymnToHimeros/LODEST4R holds a title and a licence, nothing else.
- It is currently **public**, under the Unlicense, which lets anyone do anything with the contents, including sell them.
- **Proposed:** make it private, and choose a licence only if it is ever released. Other people's code can't be added under the Unlicense without checking its own licence.

## 10. What was checked, 27 December 2026
- Astral Relay's project page: features, imports, licence, risk notes.
- Source code of genshin.py, an unofficial HoYoLAB reader: notes for all three games, exploration percentages, event calendars, daily reward claim. Read, not run against a live account.
- Project pages of hoyolab-auto, Irminsul and hakushin-py.
- nanoka.cc data files, in the separate data research.

## 11. Open questions
1. Settled 1 January 2027: the server runs at Supabase and costs nothing (14b).
2. Approval of the added sentence in section 2.
3. Whether the second look (Midnight, Porcelain, Emerald) is right.

## 12. Game packs (slot-in **Decided**, details **Proposed**)
- The core contains no game names, rules or special cases. Anything game-specific found in the core is a bug.
- A pack holds: identity and version, the core version it needs, vocabulary, stamina rules, resets, currencies, banner odds, checklist, characters and kits, team rules, images, and the connections it can use.
- Packs are data wherever possible. Team rules that data can't express run in a sandbox: no files, no network, no access to other packs or logins.
- A pack declares which features it supports. The app hides the rest, so a game without live stamina shows manual entry instead of an empty card.
- Actions: add, disable, update, remove. Removing asks whether to keep or delete saved data; keeping is the default. Personal data is stored apart from the pack, so updating or replacing a pack never touches it.
- A broken pack is switched off with a plain message. The app and other games keep running.
- Leaked records are a separate layer on top of a pack, so they can be hidden or removed alone.
- Packs from other people: shown as unofficial and confirmed before install. Not before the six games are done.

## 13. Connections
- HoYoLAB, wish-record link, traffic import and each leak source are separate modules. Several packs can share one, as Genshin, Star Rail and Zenless do with HoYoLAB.
- Each can be switched off alone. Removing the last game that uses one also stops it.

- **Login handling (built):** each sign-in has its own browser folder (`logins/<account>_<website>`), apart from the person's browser and from every other sign-in, so signing out elsewhere can't end it. Several games can live from one sign-in (step 15); the folder then carries the name of the account that signed in first. `login_open` opens the company's page there, any time. `login_look` takes only the named cookies and encrypts them together with the list of websites they may be sent to. The connection then asks the website whether the login works before it counts. `login_ask` adds the login to a request, refuses other websites, plain http and redirects, and returns only the answer. No command returns a login. Connections with the same login `id` share a folder, those with the same `part` also share the saved cookies. Turning the last connection that lives from a sign-in off erases the login and its folder.
- **New logins without a window (built, step 16):** `app/ui/logins.ts` gets them, with the key a website gave (`<browser>-again`) or out of the person's account. A new login always waits beside the old one (`-next`) until the website accepts it. What the person typed goes through `login_typed`, which locks up the answer and returns only what the page needs. `login_renew` asks with the key, `login_settle` puts a login in place or throws it away. No window ever reads a login or a key. How HoYoLAB wants it stands in `connections/hoyolab/again.ts`.
- **"Are you human?" (built):** `login_prove` opens GeeTest's question in a window of its own, from a page that the program hands out on a line that never leaves the PC (`app/shell/src/prove.rs`). Only GeeTest's own addresses may be used in it, it can't call the program, and what the person answered goes back to the website that asked.
- **Overlay window (built):** `overlay.rs` keeps the title bar, frame and taskbar place away whatever Windows or the toolkit asks for, shows without taking focus, and lets clicks through unless cards are being moved or the full view is open. An option shows it on the desktop without a game.
- **Running (built):** `app/ui/connections.ts` runs due connections while the app is open. After a hiccup it waits an hour. When a sign-in or a human check is needed it stops and tells the person. It never tries to get past such a check.
- **HoYoLAB (built; the person reports the 0.2.0 fixes working on their PC, 27 December 2026):** request rules follow genshin.py 1.7.32 (MIT). Notes every hour and a few minutes after somebody played (**Decided** 2 January 2027, before that every 10 minutes; the app counts up by itself in between), check-in once a day after asking whether it was already done. Imports only add ticks and never replace typed Resin without asking.
- **Pull history (rebuilt for 1.5.1, not yet tried with a real account):** the way through a HoYoLAB login never worked for the person in any of the three HoYoverse games, so it is gone. Now it works as in Starward and other trackers: the game saves a link when its history is opened, the shell finds it (`app/shell/src/trail.rs`; where each game keeps it stands in `connections/trails.json`, which is built into the program), and HoYoverse's history server is asked with it. The link works for about a day. One press reads everything, back to the newest pull already saved; after the game is closed it looks once by itself. A link for another UID is refused. `connections/hoyolab/history.ts` also takes a pasted link and files in the UIGF format (4, 3, 2 and SRGF). Wuthering Waves and Endfield use the same button with their own log. Silver Palace has none: its link can only be caught with a proxy and a certificate, so it stays with files. Counter and guarantee follow from the history, but a typed counter is never replaced without asking. The oldest 5-star shows a "+", because its count may have begun before the history does. Whoever had the old way on gets the login that was only for it erased.
- **Planner (built 0.4.0, not yet tried with a real account):** goals are typed on a character's page. `connections/hoyolab/plan.ts` asks HoYoLAB's own calculator what they cost and what the bag still lacks, hourly and when a goal changes. It switches on the calculator's own sync setting once, which the warning says. How HoYoLAB counts weekdays isn't documented, so it is worked out from every such place being open on Sundays.
- **Public profile (built 0.4.0):** `connections/enka` asks Enka.Network for the characters on display, by UID, without a login. Names come from that project's public lists. It was tried with a real public profile. It adds to what is there and removes nobody.
- **File from another tool (built 0.4.0):** `connections/good` reads GOOD files, the format Genshin Optimizer, Irminsul and the scanners share.
- **Traffic import (built 0.4.0, NOT yet tried against the real game):** off by default, highest risk. `connections/traffic/listener` is part of LODEST4R's own program since 1.5.2. To listen, the program starts itself a second time without a window (`hear` as its first word), and only that one has administrator rights, never the one with the window. Without them it fetches the word list and keys. With them, after Windows asks each time, it copies packets on the game's two ports with Windows' packet monitor. It only listens: it changes and sends nothing and never touches the game. It talks to LODEST4R over a line on this computer, guarded by a one-time word, and ends when it has everything or LODEST4R closes. It must be started before the game logs in, and can stop working after a game update until the keys are renewed. The method was learned from Irminsul (MIT).
- **Traffic for Star Rail and Zenless (built for 1.0, NOT tried against the real games):** each game has a listener of its own, with everything common in `connections/traffic/shared`. Star Rail reads one version of the game (4.8 now): after a game update `reliquary` in `connections/star-rail/listener/Cargo.toml` and `READS` in its `lib.rs` must be renewed. Zenless fetches what changes. All three now say when a login was missed, when a packet got lost, and when the game is too new. Checked here: they build, their word lists are fetched and read, and made-up accounts come out right. **Not possible:** Wuthering Waves, Endfield and Silver Palace lock their traffic with keys that open projects don't publish. The known ways to get them read the game's memory.
- **Listening from the start (built for 1.5, NOT tried against a real game):** with the permission given once, listening starts by itself whenever LODEST4R is open and the game's window appears, early enough for the login. It stays on while the game runs, so pulls are counted as they are made, and name, UID, server and level are filled in where they are empty. **The permission** (`permit.rs` here and in `connections/traffic/shared`) is a task in Windows' own task list that runs a copy of LODEST4R kept in Program Files, only to listen, for all games (since 1.5.2; until then each game had its own), where only an administrator can change it. It is given and taken back on the Connections page, asks for a yes each time, and goes when LODEST4R is uninstalled. An update that brings a changed listener asks again. **Not readable:** in Genshin the dailies, events and opened chests; in Zenless which banner a search was on, names and Battery; in Star Rail the endgame and Assignments. HoYoLAB gives those.
- **Artifact score (rule of thumb):** each extra stat divided by its largest possible single roll, added up for the wanted stats, compared with the best piece possible at that level. The person picks the wanted stats per character. The main stat isn't judged. Which stats suit which character belongs to the logic core.
- **Probably playing (a guess, in every game with any live source since 1.0):** nobody publishes whether an account is online. But between two readings some numbers only move when somebody plays: stamina spent, daily and weekly things moving on, expeditions sent out again, levels, skills, exploration, challenges, events, and pulls, where the game itself says when. `app/core/plays.ts` joins them into sittings. It says "not on this computer" only if LODEST4R ran the whole time and that game's window was never in front. Things LODEST4R does itself (check-in) and files read in don't count. Playing without touching any of these leaves no trace. An optional reminder tells when somebody plays elsewhere.
- **Characters, exploration, events, endgame (built 0.3.0, not yet tried with a real account):** one connection, every hour, into `data[account].about` as separate parts (`owned`, `areas`, `events`, `trials`, `running`, each with a time in `aboutAt`). Other features read those parts and never the connection. Anything typed in by hand carries `typed` and is kept. HoYoLAB lists only the weapon and artifacts a character is wearing. It gives two star numbers for the Abyss without saying which is yours, so the smaller one is shown.

## 14. App link (connecting **Decided**, built 0.4.0)
- How an app asks is in [LINK.md](LINK.md).
- Serves Himeros's own later tools and other people's apps alike. Runs only on this computer and is unreachable from the internet or home network. Off until switched on.
- The person names the app, picks which games and which kinds of data it sees, and gives it a key that is shown once. Only the key's fingerprint is saved. Access can be withdrawn any time.
- Read-only at first: stamina, timers, checklist, collection, pulls, plans. Leaked data is a separate permission and keeps its label.
- Writing comes later, as its own permission, and follows the import rule: never silently overwrite typed values.
- Never shared: login tokens, wish-record links, logs.
- The link has its own version number, so app updates don't break connected apps without notice.
- File export and import work without the link.

## 14a. The phone (built 31 December 2026)
At home beside the PC, without an account. A second way, from anywhere with an account, is built and on hold.

**Beside the PC**
- The same pages as in the app window, on the person's own phone over their own Wi-Fi. No app to install, no server and nothing over the internet. `app/shell/src/phone.rs` is the door (port 47115), `app/phone/` the page.
- Off until switched on in Settings, Your phone, with a warning first. A pattern for the phone's camera holds the address and a random key. The key is kept locked by Windows like a login, never in the state or a backup. "New code" shuts out every phone at once.
- It is separate from the app link (section 14), which stays reachable from this computer only.
- Turned away: anything that doesn't come from a private address, websites, and everything without the key except the empty page. What goes over the Wi-Fi isn't encrypted, because a page at home can't have a certificate that phones trust; the warning says so.
- The phone gets the state without other apps' permissions. It never gets a login. What it asks for is done by the app window, and only what is in the short list in `app/core/phone.ts`: things a person does while playing. Connections, settings, games, accounts, backups and imports stay with the PC.
- The phone follows the game: when one comes to the front, its page opens, unless the phone was touched in the last 20 seconds.
- Pictures and map pins come through the PC. What only the phone has fetched is kept under names of its own, so it never replaces what the app relies on.

**Anywhere, with an account** (`app/web`), **on hold** (**Decided** by Himeros, 2 January 2027)
- Himeros doesn't want the page on GitHub, because anybody could open it there. Nothing of it is published. `PAGE` in `app/ui/account.ts` is empty, and as long as it is, no button, code or sentence in the program leads there. Whoever picks it up again needs a place where only somebody who was let in can open it, asks Himeros first, and fills that one line in. What follows describes what is built.
- A page of plain files, made by `npm run phone-page`. It is the same program as on the PC without anything that needs Windows, and the PC can be off.
- "Show the code" on the PC makes a code of 16 letters that lets one phone in, once, within a quarter of an hour. The camera reads it as an address, or it is typed in. The part of the address with the code never reaches the website. Name and password work too.
- Typed numbers, ticks, goals and everything else go both ways. The maps of all six games and the team builder work there. Connections, games, accounts and backups stay with the PC.
- It opens without the internet, and what is typed then is sent later. What works the teams out is large (about 7 MB), so it is only fetched once somebody opens Team, and then stays.
- The phone keeps its key in the browser's own store in a form that not even the page can read out again. Signing out, there or from another device, erases everything of it on the phone.
- Two maps only let their own website read them. The server passes those on, for somebody who is signed in and for these map addresses alone (`server/functions/maps`).
- **What to know about any place for it:** whoever can change what lies there could change that page, and other pages under the same address share its store in the browser. So nothing else belongs there.

## 14b. The server (**Decided**, built 1 January 2027)
How it works and how to change it: `server/README.md`. Here is what was decided and why.

- **Where:** a project of its own at Supabase in Zurich, on the plan that costs nothing. It may not be paid for without the person's yes. Its limits are far off for a handful of people: 500 MB for what is kept, 5 GB a month for what is handed out. If it is ever full, it stops taking on new things, and nobody is charged.
- **What it does:** it gathers leaks, gift codes, new characters, running versions, and the lists of events and rewards, keeps them, and hands them out. It does the daily check-in while the PC is off. It keeps the accounts (14e) and passes two maps on to the phone page (14a).
- **Events** come from the games' own notice boards, read once a week without any login, before Claude's weekly upkeep. Most are announced ahead and are in before they start. Endfield's stand there only once they run, so a new one can be up to a week late. Silver Palace's makers have no such board. Its banners and passes come from a fan page, and the rest is looked up by Claude when a version or its second half begins. An amount no board names stays open until a guide names it, and is then marked as estimated.
- **What it doesn't do:** think. Everything that needs judgement is done by Claude in scheduled tasks of this project, so there is no paid key anywhere. They count towards the person's Claude plan, so they run rarely: the leaks once a day, the upkeep and new characters for the team builder once a week each.
- **How often (Decided by Himeros, 2 January 2027):** gift codes every six hours, leaks once a day with Claude describing them right after, and everything else once a week for all six games. The first rhythm, leaks every half hour and codes every hour, was far too busy.
- **The app works without it.** `app` builds, runs and passes its tests alone. It asks once an hour and keeps a copy on the PC, beside the saved state and never in it, in a backup or in an account. If the server doesn't answer, everything stays as it was and the wait gets longer each time. One switch in Settings, Your data, turns all of it off. An account is a matter of its own: signing out ends that. It is on by default, because the question says nothing about the person: it names the game and how new the app's lists are.
- **Newer facts without an installer:** the server can hand out a newer piece of a game, with the dates of versions, banners, rewards and the checklist. The app checks it like any other piece and takes it only within the line that came with the program, so a piece never needs something the program doesn't have. Only the facts are taken. Connections, warnings, window titles and addresses stay as they came with the program, so nothing on the server can send the app or a login elsewhere. What the person saved or typed stays untouched.
- **The time:** the server says what time it is with every answer. If the PC's clock is more than two minutes off, the app says so once. Reset times are still worked out in the app from each region's fixed offset.
- **Logins (off by default):** a login only gets there if somebody makes an account, switches the check-in with the PC off on, and reads the sentence that a copy of the login is then kept on the server. It lies in the server's vault, goes to its own website and nowhere else, and is deleted with the switch or the account. When it runs out, the person's own PC renews it and hands over the fresh one (**Decided** 1 January 2027): whoever holds what it is renewed with could make new logins for months, so that never goes to the server. HoYoLAB's check-in from a server ran 118 times in LODEST4R's previous version. SKPORT's is **Unchecked** with a real account.
- **Secrets** live only in the server's own vault or in the Windows-encrypted store. Never in the repository, logs, backups or chat.
- **Strangers' words:** posts of leak channels are only material to describe. Neither the server nor Claude follows a link or does what a post says.

## 14b-2. Events and rewards (**Decided**, built 2 January 2027)
Everything public there is about what each game gives, asked for by the person on 1 January 2027: every event, and for everything in the game how much it gives.

- **Where it comes from:** running events from the makers' notice boards (above). What everything else gives from the games' own number tables, which others put on the web after each version: `server/tables/` makes the lists, `UPKEEP.md` there says how they are renewed. Nothing of it is in the repository. Each game's README names its sources.
- **What is in it:** dailies, weeklies, endgame rounds, check-ins, passes, levels, achievements, quests, shops, earlier events, what stamina buys, and single steps. Short lists come with the hourly question. Long ones (`lists/<game>-….json`, up to 900 KB) are fetched when somebody opens them or searches, and a copy stays for three days.
- **One list of events** (`app/core/events.ts`): what was typed in, what the account says, and what the server knows are joined by name. Typed in wins. Being done comes from the account first, then from a tick. Only what gives something to pull with becomes something to do on Today, in the calendar, the route and the reminders. Letters in the game's mail count as one thing.
- **Savings are never touched by it.** They are counted from the account as it is saved, without the server's events. A reward goes into the savings only when somebody presses "Add to savings".
- **What one version gives** (`app/core/pays.ts`): each source that comes round without paying, times how often it comes in that version's days. Events are only counted as far as they have begun. So the sum is marked as estimated, and it grows during a version.
- **Ticks for what is there only once** are kept as numbers under `reward/…` among the account's own, with the pulls they were worth, so they can be added up without the long lists.
- **Known to be missing,** and said so where it shows: the number of chests per region in Genshin, Star Rail and Wuthering Waves, the names of some quests, what the shops of Zenless sell, a list of quests for Endfield, and the amounts of events that nobody has published.

## 14c. Team logic core (**built**, see 5)
The five other games are worked out with our own calculator, Genshin with gcsim. Once a week a scheduled Claude task adds new characters by itself (`logic/TASK.md`), and asks the person only when an ability is of a kind no game had before (**Decided** 31 December 2026).

## 14d. Game data (**Proposed**)
- Sources per game are in the table in PLAN.md. Official and leaked data go in separate folders, each record with source, version and date.
- "In the released files" is not "out". A character stays hidden or marked until their banner date.
- Shared extras: StarDB (achievements), GachaPoint or paimon.moe (banners), HoYoLAB or ennead (events). No list of pulls left in exploration was found.
- **Blocked:** no third-party game data is committed while the repository is public under the Unlicense.

## 14e. Accounts (**Decided**, built 1 January 2027)
For the person: step 16. For the server: `server/README.md`. Here is how it holds together.

- **Optional for good.** Nothing in the app needs one.
- **The server knows nobody.** A name and a password are all it takes. Both stay on the device: the server gets a sum of the name, and a word worked out from the password that leads back to neither. Somebody who already knows a name can find out whether it has an account, as with any sign-in. There is no mail address, so nobody can be written to, and nobody can be given a new password either.
- **Two keys**, made at random on the first device. One opens everything that was saved, the other the game logins. Both lie on the server, locked once with the password and once with the recovery code (25 letters, shown once). The password and the name are each stretched with PBKDF2-SHA-512 in 600,000 rounds, so that guessing takes long. A new password or recovery code locks the same two keys anew and doesn't change them, so whoever once had them open could still read a copy they made then. Only erasing the account and making a new one changes that. It has to have at least 10 letters. It is the only thing between an account and somebody who knows its name.
- **Papers.** What is saved is cut into pieces, and the pieces lie in papers: one for games, settings and what belongs to no account alone, one for the journal, and four for each game account (`app/core/sync/pieces.ts`). Each is packed and locked on the device (AES-256-GCM) before it leaves. Its name on the server is a sum too. It only opens under its own name and with its own number, so nobody can pass off an old one as new.
- **Two devices at once.** Each paper has a number. A device may only replace the one it knows. If another was faster, it puts both together and tries again (`keeper.ts`, `merge.ts`). What both agreed on last is known for every piece, so it is clear who changed what. If both changed the same piece, something typed beats something read, and otherwise the later one counts. Where two typed answers differ, every other one is kept and shown, also when it happens again.
- **What is never believed without a second look.** A device counts as signed out only if the sign-in service says so in its own words, and not because something on the way refused. Throwing something away is locked like everything else, so a server that calls a paper empty changes nothing here. A saved file that somebody put back from earlier counts as older, and what is missing in it was not thrown away.
- **Two game accounts with the same name inside.** Every first account of a game is called the same by the program. If their UIDs differ when a PC signs in, the one on that PC gets a name of its own, and its connections have to be turned on again, so that no login answers for the other one.
- **Removed here, typed there.** An account that was removed on one device comes back if somebody typed something for it on another meanwhile, and that device says so. Taking a game off and keeping its numbers counts only for that PC.
- **What doesn't go there:** connections, which other apps may read along, the door for the phone at home, how large things are on a screen, how the map's pins lie over the game, leaks, lists and pictures from the web, teams that were worked out, the person's own pictures (they are too large), and the lines of a story read aloud.
- **Earlier days:** the server keeps how each paper stood when a day began, for the last five days on which something changed. Going back is a change like any other, and a backup goes to Documents first.
- **Signing out** works from any device and counts at once. A code that was still open for a phone ends with it. A new password can only be set with the old one or the recovery code, which the server itself makes sure of. A phone that was signed out erases what it holds, as soon as it hears of it. A PC keeps its data.
- **Erasing** takes the password, and everything goes at once: papers, earlier days, keys, devices, codes and every copy of a login. The server counts afterwards and says so only if nothing is left.
- **What whoever looks after the server could see:** how many papers an account has, how large they are and when they change, what kind of device is signed in and from which internet address, and the copies of logins that somebody left for the check-in. Not the name, not the games, not a number in them.
- **Limits**, so that one person can't fill the server: 60 MB an hour and 300 MB a day of saving for each account, 4 MB for each account, and as much again for its earlier days. New accounts stop before the server is full. Five new accounts a day from one address, and few tries with codes. For that the address isn't written down, only a sum of it that is another one each day. The sign-in service itself (Supabase) keeps the address of each signed-in device for as long as it is signed in.
- **If the server is gone:** every device goes on with what it has. Nothing is only there.

## 14f. LODEST4R brings itself up to date (built 2 January 2027)
Asked for by Himeros on 2 January 2027, so that nobody has to fetch an installer for every repair. How it works was left to us.

- **For the person:** when a newer version is there, one line at the foot of the page says so, with "Update now", "What is new" and "Later". One press fetches it, LODEST4R closes for a few seconds and opens again by itself. Settings, About shows the same and can look at once. Nothing is installed without that press.
- **When it looks:** shortly after it opens and every six hours. Never while a game is open: then it neither looks, fetches nor installs, and the button says which game has to be closed first. What was fetched before a game came in between is kept. The switch for the LODEST4R server turns the looking off too, but not the button in About.
- **What it asks:** one public file on the server. Nothing goes along, not even which version is asking. As with every website, the server sees the internet address.
- **Numbers:** people always see "1.0" and nothing more (Himeros, 2 January 2027): in LODEST4R, in the installer and in Windows' list of programs. Inside it counts on, 1.0.3, because an update is only recognised by a higher number. That one stands in the properties of the program file and in what somebody copies out about listening, so that a fault can be told apart by it. 2.0.x came before 1.0 although its number is higher, but nothing before 1.0.1 can update itself, so those two never meet. Only a higher number counts as newer, and the server refuses to put out a lower one.
- **Is it really ours:** each installer is sealed, and the program only takes one whose seal fits the key built into it and names exactly the version that was announced. The other half of that key was made in the server's vault and has never left it. It only seals what this repository's own build on GitHub made, which proves itself with a paper GitHub writes for each run. So no secret lies on GitHub, in a project file or with a person.
- **Who could still misuse it:** somebody who gets into the Supabase account itself, or who can change this repository and has a ticket of the server.
- **If that key is ever lost** (the server's project deleted), no LODEST4R out there can update itself any more. Then a new key goes into the program and everybody installs by hand once.
- **If something goes wrong:** until the seal was checked, nothing that is installed is touched. If the installer doesn't get through, the next start says so and offers it again. Left over: if the PC loses power in the seconds in which files are being replaced, the installer has to be run by hand. Numbers and logins lie elsewhere and are safe then too.
- **Listening:** the permission for it is for exactly one state of the listening part. It now only runs out if that part, or something it is made of, really changed. So most updates don't make Windows ask.
- **Putting one out:** `server/README.md`, "A new version of the program".

## 15. Repository layout (tidy **Decided**, folders **Proposed**)
```
README.md        what it is, how to install, credits
app/             the base
  core/          rules, timers, saving, pack checks
  ui/            styles and pieces shared by both sides
  window/        the normal app
  overlay/       bar, cards, full-screen view
  phone/         the pages on a phone at home, which the PC hands out
  web/           the page a phone opens from anywhere, with an account
  shell/         the Windows side: windows, shortcuts, encrypted logins
  preview/       the same screens as a web page, for trying on a phone
design/          look, screens, skins, samples and their preview (see design/README.md)
games/           one folder per game pack
  _template/     blank pack to copy for a new game
  _test/         made-up games used for checks
  genshin/
connections/     hoyolab, skport, kuro-login, pull-history, traffic-import, leaks
link/            app link, its guide and a small example
server/          what gathers leaks, codes and news for everybody, and its database
docs/            PLAN.md, SPEC.md, guides
art/             icons and artwork
tests/           checks across the whole app
```
- Each top folder has a short plain-language note. Folders are created when they get real content, so there are no empty ones.
- Folder names for games are internal labels. The rule against game names covers the product, repository and domain names.
- Work happens on side branches and joins the main version only when it works.
