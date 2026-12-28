# How the app is laid out

Decided on 28 December 2026, and redrawn the same day for version 1.0 after Himeros asked for a complete overhaul. Every game uses the same layout. A game's own thread fills it and does not change it.

## The idea: a stage and an orbit

- **The stage.** The top of a page belongs to a character, large, with the one number that matters beside them. Everything else stands below it on quiet plates.
- **The orbit.** Whatever fills up (stamina, a pull counter, a day) runs along one large arc, and the star of LODEST4R travels on it. It is the only ornament. The app's icon and the installer show the same arc and star.
- **The games' own icons.** Elements, paths, stamina, currencies, items and the games themselves show the icon players know. They are fetched to the person's own computer (`signs` in `connections/<name>/pictures.ts`, `Glyph` in `design/screens/parts.tsx`). Until one is there, or without a connection to the internet, our own drawing stands in.
- **One house, six lights.** Lettering, spacing and shapes are the same everywhere. A game brings only its light (`--light`), its metal and where its artwork stands.
- **Rarity is a colour, not a word.** Gold, violet and blue tiles, as in the games.

## The menu

The rail on the left holds All games, one icon per game, and Settings. In a narrow window it moves to the bottom. The pages of the open game stand in a line on top, with Connections at the end. With one game the app opens straight on its Today page. The first start asks which games you play and nothing else.

| Page | What is on it | Shows when |
| --- | --- | --- |
| All games | A poster for each game, what is still to do today in all of them (it can be ticked off there), and the next day in order | more than one game is on |
| Today | A character on the cover, stamina, what to do today and this week, challenges, what to farm, events ending soon, other accounts | always |
| Characters | A picture for each, sorted by rarity. They can also be sorted by level, by name, or with the weakest gear first, and a sign marks who has a goal. Tapping one opens its own page with gear, skills, pieces and goal | the game file has `collection` |
| Team | The team builder | it has something to show |
| Wishes (the game's own word) | Tabs: Counter, History (luck, months, every prize), Saving (what you want and the chance of it), Coming up (next versions, then leaks) | the game has a pull counter |
| Planner | Goals with how far each part is, a week to tap through if some things open only on certain days, how many days of stamina they take, what they still need, what is open today | the game file has `collection` |
| Explore | Tabs: Map (if the game has one) and Areas | the game file has `collection`, unless its `areas` is false |
| Bag (the game's own word) | Tabs: gear pieces, weapons, materials | the game file has `collection` |
| Echoes, or another collection (the game's own word) | What is found, what is missing and where, what is left this week | the content has `album` |
| Gear | Tabs: to make, to raise, essences | the content has `workshop` |
| Factory | Tabs: lines running now, plan a line, blueprints | the content has `works` |
| Guide (the game's own word) | Short notes by topic with a search, notes of your own, links to longer guides | the game file has `guide` |
| Trials | Only the stages not cleared yet | the content has `records` |
| City | What the second stamina buys, property income, popularity | the content has `town` |
| Connections | Every way this account can fill itself, each with a switch | the game file has `connections` |
| Settings | Tabs: Look, Over the game, Reminders, Games, Other apps, Backup | always |

## Rules for a page

1. One title, tabs beside it, search and filters below. No second row of tabs.
2. The most important thing stands on the stage without a frame. What belongs together below it shares one plate. No plate inside a plate.
3. If a connection could fill the page and is off, one line on top says so and turns it on right there, with the same warning as always.
4. Typing something in sits at the bottom, folded away unless the page is empty.
5. Every page must work without pictures.
6. Many alike things stand as pictures in a tray, with only the one that was picked spelled out beside them. No long list of rows where every row says everything.
7. Text never stands on bare artwork. The shade behind it is part of the page, so a bright picture can't swallow it.
8. Everything that can be pressed answers twice: it lights up under the pointer and gives way when pressed. `design/look/style.css` does this for every button, so a new one needs nothing of its own.

## What a game has to bring

- **In `game.json`:** the words and limits of the game (`collection`, with `rarities`, `maxSkill` and `pieceLevels` where they differ from Genshin's), and for each connection `short` (one line for lists) and `pages` (which of `today`, `people`, `pulls`, `planner`, `explore`, `bag` it can fill). The first connection naming a page is the one offered there.
- **Optional, in `game.json`:** `versions` for the calendar, `collection.leads` for guessing wanted stats, `collection.finds` for what chests hold, and a checklist item with the same id as its reset for a challenge. Whatever is missing simply isn't shown.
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
- **When somebody played** on Today: the last signs of somebody playing, exact where the game says so and estimated everywhere else.
- **All games** has two lists of its own. "Before a break" says what to spend so nothing is lost in 4 to 24 hours. "Gone within a week" gathers events, banners and challenges that aren't done.
- **The first visit:** on Today one line offers everything that needs no login and carries low risk in one go, after a list of what each one is and where it asks. Anything with a login, a file or more risk keeps its own switch and warning.
- **Explore:** without percentages from a website, the marks on the map say how far a region is. A typed number wins. The three areas with the most left in chests are named.
- **Pull counter:** `also` for a second count beside the first, `gifts` for presents after so many pulls, `title` where the game's word for the page isn't a word for one pull.
- **A person's page:** `kit` for gear that is made or fixed instead of rolled.

Echoes, Gear, Factory, Trials and City are switched on by `pages` in the game file (`app/core/types.ts`). `app/ui/own.ts` fills them from what a connection read and what was typed in. Their buttons report to `Actions.own`, and typed entries go through `keep` and `drop`.

## Blueprints and the guide

- **Blueprints** is a tab of Factory. A pasted code is enough: codes are picked out of a whole message. Everything else can be typed in, with a picture of your own.
- One blueprint at a time can lie over the game as a see-through card. The planner's lines can be put there too.
- **Alt+5** opens both beside the running game (`design/screens/Desk.tsx`). The mouse stays with the game except on that panel. The overlay never takes the keyboard, so everything there is a tap, and typing happens in the app window.
- A game switches them on with `works.prints` and `guide` in its game file. All six have a guide, each note with its certainty and source. Only Endfield has blueprints.

## Where it is

`design/screens/Frame.tsx` draws the menu and `GamePage.tsx` decides which pages a game has. The pages are `Today`, `Roster`, `Pulls`, `Planner`, `Explore`, `Bag`, `Team`, `Album` (Echoes), `Workshop` (Gear), `Works` (Factory), `Guide`, `Records` (Trials) and `Town` (City) in the same folder. `app/ui/content.ts` fills them. `app/window` has Connections and Settings.
