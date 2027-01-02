# How the app is laid out

Decided on 28 December 2026, and redrawn the same day for version 1.0 after Himeros asked for a complete overhaul. Every game uses the same layout. A game's own thread fills it and does not change it.

## The idea: one thing, a few doors

Himeros turned down the first 1.0 pages the same day: everything was squeezed together, and the Bag was one heap. What replaced them was learned from how others do it. The PlayStation 5's opening page gives the whole window to one game. The games' own bags have folders. Their character pages show one person and open one side of them at a time.

- **One thing fills the window.** A character and a clock, a map, one weapon. Air around it is part of the page, not room left to fill.
- **A few doors lead on.** Whatever else belongs to the page is behind a short list of named doors, each with its one line of news ("3 open", "in 4 days"). Only one room is open at a time.
- **The clock.** Whatever fills up (stamina, a pull counter) is drawn as the game's own clock, with the star of LODEST4R travelling on it. Every game has its own (`skin.Dial`). Himeros likes these best, so nothing may crowd them.
- **The games' own icons.** Elements, paths, stamina, currencies, items and the games themselves show the icon players know. They are fetched to the person's own computer (`signs` in `connections/<name>/pictures.ts`, `Glyph` in `design/screens/parts.tsx`). Until one is there, or without a connection to the internet, our own drawing stands in.
- **One house, six lights.** Lettering, spacing and shapes are the same everywhere. A game brings only its light (`--light`), its metal, its clock and where its artwork stands.
- **Rarity is a colour, not a word.** Gold, violet and blue tiles, as in the games.

## The look since 2 January 2027: an atelier

Himeros asked once more for a more luxurious look on every tab before the release. They like the stamina page best, so every page is now built like it: what you do on the left, whom it is about on the right, and the game's own engraved clock behind them. What each piece is and where it lives:

| Piece | What it does | Use it when |
|---|---|---|
| `Ground` (`Ground.tsx`) | Somebody from the game stands on the right, before the game's great engraved clock. `place` or `who` says who, `quiet` leaves the figure out, `reading` dims it behind a long text | On every page. It must stay a plain child of `.game-page`, or it no longer stands still while the page scrolls |
| `Hall` | The head of a page: one clock with the page's main number, the title, one sentence | A page has one number that matters |
| `Case` (`Case.tsx`) | A collection on shelves, and the picked thing in a large clock beside it, the locket. On a phone the locket lies at the foot | Gear, Echoes, Bangboo, Safes, Events, Rewards |
| `Poster` (`Poster.tsx`) | An upright picture with a name on it. Long names get smaller, never broken | Banners, teams, who to get |
| `Nothing` | A calm empty page: the game's sign, what is missing, and one way to get it | Nothing is known yet |
| `Wheel` (`Wheel.tsx`) | The great ring the subjects of Settings lie on | Settings only |
| `Tiles`, `Coins`, `Line`, `Steps` (`Gives.tsx`) | What something gives, with the games' own icons | Anything that pays |

- **One bold thing on a page.** The clock or the figure is it. Everything else is words, space and thin lines. Only one button on a page is metal; all others are quiet.
- **Words:** no small label above a heading, nothing in capitals, no dots between facts. A line doesn't repeat what the heading above it says.
- **The round corner cut inwards** (`corner-shape: scoop`) belongs to things that can be opened or pressed.
- **Small windows.** Measure by the page, not by the window: `@container app`. The steps are 1240, 1120, 1000, 930 and 760. Under 930 the figure steps aside so words keep a calm wall. What holds up to 760 stands in `hand.css`, and that file is always loaded last.
- **On a phone** the figure comes up in front at the top, the clock stands before it, and the rest follows below.
- **Light look (Porcelain).** The games' signs sit in small dark settings, like stones, because most were drawn for a dark ground. `data-style` sits on `.app` itself, so a rule reads `[data-style="porcelain"] .thing`.
- **Cards over the game.** Stamina and the pull counter are round watches without a plate behind them (`over.css`). They stand still, and the page under them does nothing until a number changes.
- **Movement** has two more kinds in `move()`: `step`, when a figure steps forward into the clock as somebody is opened, and `poster`, when a poster grows into the window. Whoever stands on two pages in a row stays standing while the rest changes.
- **Blueprints** open on a page of their own with the drawing large on paper (`Prints.tsx`, `prints.css`). Typing one in shows the sheet filling up beside it.
- **Events and Rewards** are cases. Everything about one of them has a page of its own, with its picture across the top or, without one, somebody beside it.
- **Where the styles are:** the order in `screens.css` matters. New pieces have their own file or stand in `atelier.css`. Give them names nothing else uses, and take a style out together with the last thing that used it.

## Whose picture it is

Every character, portrait and game icon can be changed ("Change picture", `design/screens/ArtPicker.tsx`). The person picks a character of that game or a picture of their own, pulls it into place, sizes it, and can always go back to the original.

- A choice for the opening page, Today or the pull page counts there. `all` counts everywhere that has no choice of its own.
- An own picture stays on the person's computer, in the program's folder. It is never sent anywhere, and no import replaces it.
- `dressed()` in `design/screens/art.ts` puts the choices onto a game's content. A page only draws what it is given and never asks where a picture came from.

## How artworks are framed

The games' artworks differ widely: a small figure in a storm of effects, or only a head. So every place says where the face belongs and how large it is (`--at-x`, `--at-y`, `--face` in `rooms.css`), and the artwork is laid so that the face lands there. No page sets a picture by itself.

- `design/screens/faces.ts` holds where the face is in every artwork known on 28 December 2026 (406 of them, all six games, looked at one by one). It holds numbers only, no picture and no name.
- An artwork that isn't in it is searched by `findFace` in `face.ts`, with the small portrait saying which colours to look for. It was right for about nine in ten when all were compared, so after a new character comes out it is worth a look.
- A picture somebody moved by hand is left alone.
- Pictures seen once are kept at hand, and a game's large ones are fetched ahead, so no page opens empty.

## Coming in

Himeros laid this order down on 28 December 2026: the opening, the posters, one press, the circle.

1. **The opening** (`Opening.tsx`), once with every start: the star draws its orbit, the games light up on it, and it opens onto the page. Three seconds, and any press ends it.
2. **The posters.** The first press lets the poster grow into the window.
3. **The rundown** in that game's own light, with its clock waking up. A press on Open, on the picture or on one of the lines goes in.
4. **The game's pages.** When the game itself comes to the front, the overlay shows by itself, and the app window behind it turns to that game's Today, unless somebody is using it.

## Movement

- Going from page to page is one movement: the menu and the line with the page names stand still, the clock travels, and the page glides in from the side its name stands on. `move()` in `design/screens/move.ts` does it for any change, and the section "Movement" in `rooms.css` says how each part goes.
- One set of speeds and curves for everything: `--settle`, `--sweep`, `--quick`, `--calm` and `--long` in `design/look/style.css`. Don't write new ones.
- Move with `transform` and `opacity` only. Anything that changes a width, a height or a filter makes the browser arrange or paint the page again for every picture, and that is what stutters.
- Whatever has a name of its own during a movement (`view-transition-name`) may appear only once on the screen, or the browser drops the movement. Nothing in it may stick out of its box, or it is stretched.
- Inside a page the mark beside a door, the star on a clock and what was pressed answer with a small movement.
- Nothing moves by itself for decoration, and nothing moves in the overlay's bar and cards while the game runs.
- "Calm" in Settings keeps the fades and takes the travelling away. "None", and reduced motion in Windows, simply change the screen.

## The menu

The rail on the left holds the opening page, one icon per game, and Settings. In a narrow window it moves to the bottom. The pages of the open game stand in a line on top, with Account manager, Connections and the start button above them at the right. What a game has more of (its map, guide, factory, city, trials, gear or echoes) stands behind one page, World. If there is only one such page, it stands in the line itself. The first start asks which games you play and nothing else.

| Page | What fills it | Doors or folders | Shows when |
| --- | --- | --- | --- |
| Start page | A poster for each game side by side, each with its start button in the corner, and below them the next day: an orbit from now to the same hour tomorrow, with a line from each hour to what happens then. A line above the posters says what happened since the last visit, until it was read | No doors. Below stands "Start here": the three things that matter most in all games, the rest on demand, and what to spend before a break | always |
| Rundown | One game after its poster was pressed: its character, its clock, the few things worth knowing, Start, and Details for its pages | | a poster was pressed |
| I have 20 minutes | The clock with the time you have, and the way through it. Then one step at a time | | a button on the start page |
| Calendar | Six weeks of every game below each other | | always, beside the start page |
| Savings | One line per game. One opens with its months | Every month | always |
| Journal | Two weeks at a glance, then one session at a time, with the pictures taken in it. Its second leaf, Story, has every line that was read aloud | | always |
| Sky | The night sky, edge to edge | | always |
| Today | The character and the clock | To do (everything open in one list, with the resets, what to farm, and what is done folded away), gift codes, other accounts | always |
| Events | The makers' own banners as posters, and the picked one with its days left on the clock. One opens as a full page: what it gives, how it goes, what it takes, step by step | Now, Coming, Banners and rounds, Earlier | always |
| Characters | A gallery of upright pictures. One opens as a full page with weapon, gear, talents and goal as its parts | | the game file has `collection` |
| Team | The best team side by side, as tall as the window, and how close it is to the best there is | This team, All teams, Two at once, Who to get, Your characters, Add somebody you have | the game has team data |
| Wishes (the game's own word) | The pull clock and the counter | Running now, Saving, History, On this banner, Rehearse, Coming up | the game has a pull counter |
| Rewards | What one version gives, as a ring of arcs round the clock, one arc for each source. Typing in "What gives …" finds everything that gives a thing | Every version, Only once (folders), Shops, For the game's stamina, Paid | always |
| Planner | Goals as large cards with the character | Certain days, what is still needed, your own list | the game file has `collection` |
| World | Tall gates, one per page behind it, each with its one number | Map and Areas, Guide, Factory, City, Trials, Gear, Echoes | the game has more than one of them |
| Bag (the game's own word) | Folders: weapons by kind, gear by set, materials by what they are for. A folder opens as a tray with the picked thing beside it | | the game file has `collection` |
| Account manager | Who helps, until when, and one list of what they do, each task with a word on what checks it | The report, and "Counted by itself" | the game file has `rewards` |
| Connections | Everything: a ring with a star for each connection of every game, the one press beside it, and below it what still needs the person | One leaf for each place this game's numbers come from, each with its switches | the game file has `connections` |
| Settings | A list of subjects, each saying in a few words how it stands, one open beside it | Your account, Your phone, Game logins, Your data, Look, Starting up, Over the game, Shortcuts, Story and guides, Reminders, Games (with the accounts of each), Other apps, About | always |

## Rules for a page

1. One thing first, and room around it. If a page needs a second look to find what matters, something has to move behind a door.
2. No boxes to hold things together. Space and one thin line do that. A plate is for something that lies on top: a picker, a card over the game.
3. A folder for every kind. No heap: more than a screenful of alike things gets folders first, then a tray, with only the picked one spelled out.
4. If a connection could fill the page and is off, one line on top says so and turns it on right there, with the same warning as always.
5. Typing something in sits at the bottom, folded away unless the page is empty.
6. Every page must work without pictures.
7. Text never stands on bare artwork. The shade behind it is part of the page, so a bright picture can't swallow it.
8. Everything that can be pressed answers twice: it lights up under the pointer and gives way when pressed. `design/look/style.css` does this for every button, so a new one needs nothing of its own.
9. The window opens at 1080 by 740. What the page is for must be in view there without scrolling, also with nothing typed in yet.
10. A list of subjects with one open beside it is `Book`, a list of doors is `Doors`, both in `design/screens/parts.tsx`. A new page uses them instead of tabs.

## Settings

- Every setting stands under the subject somebody would look for it, and each subject has a file in `app/window/settings/`. A new one also gets a line in `FINDS` (`app/window/App.tsx`), so the search finds it.
- Show what it does instead of describing it. The overlay is the real one, in small and ready to be arranged; the reminders are the ones that are really coming; the look shows in the pictures of the looks.
- One of a few is `Pick`, more or less of something is `Slide`, on or off is `Switch` (`app/ui/parts.tsx`).
- **Your account** is a calm page with one thing to press until somebody is signed in. Then it says whose it is and how things stand, and has the devices and every way out.
- **Game logins** has one block for each sign-in, so three for HoYoLAB if every game has an account of its own: who it is in each game with "Use another account", whether it stands, whether it renews itself, and whether the server checks in with it. Each of these is a switch with a warning of its own, and nothing else in the app turns one on.
- What is typed in goes through `Boxes` (`app/ui/Boxes.tsx`): labels that stay, the mistake under the boxes, and nothing typed gets lost when something goes wrong.

## On the phone

The phone shows the very same pages (`app/phone/Phone.tsx`), so every page has to stand up at 390 dots wide with nothing running off the side. What needs Windows, such as signing in, starting a game or putting a picture on the desktop, isn't offered there: leave the function out of what the page is given, and its button disappears.

`app/phone/Pages.tsx` draws them for both ways onto a phone: beside the PC (`app/phone/Phone.tsx`) and from anywhere with an account (`app/web/Web.tsx`, on hold, see SPEC 14a). Only the second has pages of its own: coming in (`ComeIn.tsx`) and "Your account" (`ThisPhone.tsx`), which also holds the two answers and signing out. `node tests/web.mjs` walks through it like somebody with a phone.

## What a game has to bring

- **In `game.json`:** the words and limits of the game (`collection`, with `rarities`, `maxSkill` and `pieceLevels` where they differ from Genshin's), and for each connection `short` (one line for lists) and `pages` (which of `today`, `people`, `pulls`, `planner`, `explore`, `bag` it can fill). The first connection naming a page is the one offered there.
- **Optional, in `game.json`:** `versions` for the calendar, `collection.leads` for guessing wanted stats, `collection.finds` for what chests hold, and a checklist item with the same id as its reset for a challenge. Whatever is missing simply isn't shown.
- **Also in `collection`:** `rankName`, the game's own word for copies of a character (Constellation, Psyche), and `face`, who stands on the pages until somebody is known.
- **On a checklist item:** `ticks`, the connections that can see it was done. The account manager's page says so for each task.
- **A `notice`:** a line the game's owner wants shown. It stands at the foot of each page.
- **Pictures:** `connections/<name>/pictures.ts`, with a default export of the `PictureSource` in `app/core/pictures.ts`. It loads public lists and answers four questions: a person by name or id, a weapon by name, a gear piece by set and slot, a material by name. See `connections/enka/pictures.ts`. A person may also have `card`, an upright picture for the gallery, and `named`, skill pictures by the skill's name (`connections/star-rail/pictures.ts`). The shell cuts each picture to size and keeps the small copy on the person's computer.
- **Standing artwork:** if a game's artwork shows people from head to foot, its skin says `standing: true`, and the pages zoom in on the face.
- **Signs:** a skin may have `Sign`, small drawings for elements or paths, used as filters.

The program and this repository never carry pictures, names or lists from the games. What the owners' rules for fan works say, looked up on 28 December 2026:

- **HoYoverse** doesn't prohibit personal, non-commercial use of Genshin Impact's and Honkai: Star Rail's pictures, as long as its copyright line is shown. That line is the `notice` in the game file. Material that isn't out yet is not covered. Neither guide mentions programs, and none was found for Zenless Zone Zero, so its line is copied from Star Rail's. ([Genshin](https://www.hoyolab.com/article/143107), [Star Rail](https://hsr.hoyoverse.com/en-us/news/125457))
- **Kuro Games'** rules leave software out. **Gryphline's** and **Elementa's** don't mention it. Elementa asks for the words "Unofficial Works", which its `notice` has.

## What a page can also show

Every one of these is optional, and a game without it looks as before.

- **The list that starts again every day:** `daily`, so All games can gather what is still open.
- **A thing to farm:** `on` for the weekdays it is open, `of` for how many it took in all, `who` for the faces it is for. `week` in the planner turns on the row of days.
- **A goal:** `steps`, where somebody stands and where they are going. A part nobody knows is left out.
- **A gear piece:** `counts`, which of its extra stats are wanted, so those stand out.
- **Today:** `warn` on a stamina, for a line such as "it fills while you sleep". Two staminas can stand side by side if the game's skin says so.
- **Gift codes** on Today, switched on by `codes` in the game file: copy, open the maker's page, tick off, add by hand.
- **The start button** is `Launch` in `design/screens/Launch.tsx`, small on a poster, in the line above a page, or large with a sentence about what happens. A game gets it by an entry in `connections/starts.json`.
- **How much of a game** (`tempo`): Settings, Games. What it leaves out is left out of every list, and Today says so with a way back.
- **One list, best first.** Whatever can be done goes into `content.first` with a reason and one button. Don't add a page or a door for a new kind of task: let `choresOf` in `app/core/route.ts` list it, and it appears on the start page, on Today and in "I have 20 minutes".
- **The way to somebody** stands first under Saving: `Way` in `design/screens/Way.tsx`.
- **The report** stands first on the account manager's page as long as somebody helped in the last two weeks: `Report` in `design/screens/Report.tsx`.
- **Account manager** is a page of its own beside Connections, switched on by `rewards` in the game file. "Counted by itself" stands there and under Saving.
- **When somebody played** in the same place: the last signs of somebody playing, exact where the game says so and estimated everywhere else.
- **All games** has two lists of its own. "Before a break" says what to spend so nothing is lost in 4 to 24 hours. "Gone within a week" gathers events, banners and challenges that aren't done.
- **The first visit:** on Today, and on the start page while nothing is connected at all, one line offers the one press for everything in every game. "Not now" puts it away for good. The press itself and its warning are on the Connections page, which has the same switches one by one.
- **Explore:** without percentages from a website, the marks on the map say how far a region is. A typed number wins. The three areas with the most left in chests are named.
- **Pull counter:** `also` for a second count beside the first, `gifts` for presents after so many pulls, `title` where the game's word for the page isn't a word for one pull.
- **A person's page:** `kit` for gear that is made or fixed instead of rolled.

Echoes, Gear, Factory, Trials and City are switched on by `pages` in the game file (`app/core/types.ts`). `app/ui/own.ts` fills them from what a connection read and what was typed in. Their buttons report to `Actions.own`, and typed entries go through `keep` and `drop`.

## Blueprints and the guide

- **Blueprints** is a tab of Factory. A pasted code is enough: codes are picked out of a whole message. Everything else can be typed in, with a picture of your own.
- One blueprint at a time can lie over the game as a see-through card. The planner's lines can be put there too.
- **Alt+5** opens both beside the running game (`design/screens/Desk.tsx`). The mouse stays with the game except on that panel. The overlay never takes the keyboard, so everything there is a tap, and typing happens in the app window.
- A game switches them on with `works.prints` and `guide` in its game file. All six have a guide, each note with its certainty and source. Only Endfield has blueprints.

## Search and cards

- **Search** (Ctrl+K, or the glass in the rail) finds pages, characters, gear, materials, codes, events, places, guide notes and settings in every game. A new page gets found by itself; something new inside a page is added in `design/screens/whole/index-of.ts`.
- **Make a card** stands in a character's Overview. The picture is drawn on this PC and sent nowhere. The UID is never on it, the account's name only if switched on, and the owner's line and "Unofficial" always.

## Where it is

`design/screens/Frame.tsx` draws the menu and `GamePage.tsx` decides which pages a game has. The pages are `Today`, `Roster`, `Pulls`, `Planner`, `Explore`, `Bag`, `Team`, `Album` (Echoes), `Workshop` (Gear), `Works` (Factory), `Guide`, `Records` (Trials) and `Town` (City) in the same folder. `app/ui/content.ts` fills them. The pages of all games together are in `design/screens/whole`, and `app/ui/whole.ts` fills them. `app/window` has Connections and Settings.
