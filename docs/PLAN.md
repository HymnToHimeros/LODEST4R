# LODEST4R: the plan

Agreed 27 December 2026. The skeleton (step 1) is built. The design (step 2) is agreed as the starting point and keeps getting better. Genshin (step 3) has begun with everything typed in by hand.

## What it is

One Windows program with two sides:

- **The app:** a normal window you can open any time, with or without a game running.
- **The overlay:** a thin bar and small cards on top of the game while you play, plus a full-screen view on a shortcut key.

Both show the same information, so you only set things up once. Genshin comes first, then Star Rail, then Zenless, then Wuthering Waves, Endfield and Silver Palace.

Astral Relay is the inspiration. We write our own program and borrow ideas only.

## How it fits together

Think of a console and its cartridges.

- **The base** is LODEST4R itself: windows, overlay, accounts, timers, shortcuts and the leaks switch. It knows nothing about any particular game.
- **Each game is a slot-in piece.** You add, switch off, update or remove it from Settings, under "Games". Someone who only plays Genshin sees only Genshin. Removing a game asks whether to keep or delete what you saved for it. Each piece tells the base what it can do, and the app shows only that. No empty cards for things a game doesn't have.
- **Other apps can plug in.** LODEST4R has a socket on your own computer that other apps can connect to, such as a small tool you make later. Each app has to ask first, you choose what it can see, and you can cut it off any time. It never gets your login.

That is why the skeleton comes first, with no real game in it.

## The structure rule

Himeros set this on 27 December 2026. It applies to every part and every thread.

1. **The skeleton comes first:** the base, with no real game in it.
2. **The design is the flesh:** every screen is drawn and agreed with sample numbers before any code stands behind it.
3. **The games are the skin:** each game gets its own look on top of the same screens.
4. **Game code comes last of all.**

Nothing is intertwined. Skeleton, screens, skins, game data and connections each live in their own folder and can be changed or removed without touching the others. When something breaks, the folder tells you where to look. An automatic check fails if the design parts start reaching into each other or into the code.

## Riskier connections

Some features need a login cookie (a saved proof that you're signed in) or even your game password. These are allowed, with the same rules every time:

- **Off by default.** Nothing connects until you switch it on.
- **One switch and one plain warning each.** The warning says what it uses, what could go wrong, and what you get for it.
- **Or one press for all of them.** It shows one warning that names every way, and you can leave any of them out. Decided on 1 January 2027.
- **Your login stays with you.** It is stored encrypted on your computer and sent only to that game company's own servers. It is never written into logs or given to connected apps. Two switches can change that, each off until you turn it on and each with its own warning: your logins locked in your LODEST4R account for your other computers, and a copy on the server for the check-in with the PC off.
- **A "Forget this login" button** wipes it from the app.
- **Typing things in always works instead.**

This covers HoYoLAB (live stamina, daily sign-in), SKPORT for Endfield, Wuthering Waves live stamina, pull history and automatic import.

## What gets built, in order

**Step 1: the skeleton**
- The app window, the overlay, accounts, settings and shortcuts
- The list of games in Settings and the slots
- Saving your data, and typing things in by hand
- The leaks switch, the switches and warnings for riskier connections, and the place where other apps will plug in
- A tiny made-up game, to prove a game can be slotted in, changed and taken out

**Step 2: the design**
- Every screen for Genshin, Star Rail and Zenless, with sample numbers: all games, today, pulls, team, backlog, leaks and the overlay
- One skin per game: its own colours, lettering, dial and scene
- Changes until Himeros is happy with it. Only then does game code start.

**Step 3: Genshin**
- Done first, typed in by hand: Resin, timers, checklist, wishes, pity and odds
- Live Resin through HoYoLAB and the overlay: Himeros tried version 0.2.0 on their PC on 27 December 2026 and says the fixes work. The daily check-in is built too. Next is a test over the real game
- Version 1.5.2 knows whose account it listens to from the game's own sign-in, never loses what it heard when that doesn't fit, and is one single program
- Version 1.5.1 reads the pull history by the link the game itself saves, in five games. The way through HoYoLAB didn't work and is gone
- Version 0.3.0 adds wish history, your characters with weapons and artifacts, exploration, events and the endgame, all through the HoYoLAB sign-in. Not yet tried with a real account
- Version 0.4.0 adds the planner (what your goals still need and what to farm today), saving until a day, the "probably playing" guess, several accounts side by side, the artifact checker, your public profile, files from other tools, import by listening to the game's traffic, and the connection for other apps. The traffic import has never met the real game yet
- Version 0.5.0 rebuilds the layout of the whole app ([PAGES.md](PAGES.md)), adds pictures of characters, weapons, gear and materials, mends the map, and joins in Star Rail and Zenless. Neither of those two has met a real account yet
- Version 0.6.0 adds the last three games (Wuthering Waves, Arknights: Endfield, Silver Palace), and for the first three: luck, targets, coming versions, reminders and fairer gear scores. None of it has met a real account or a real game yet
- Version 0.7.0 adds maps for the other five games, and blueprints and a guide for Endfield. They haven't met a real game yet
- Version 1.0.0 is a complete redesign: large character art, one arc with a travelling star for everything that fills up, and the games' own icons everywhere. New app icon, installer pictures and first start too.
- Before all that, the plan was: the rest of the everyday things: live resin with the game closed, daily sign-in, timers, checklist, wish history, pity and odds
- Then leaks and planning: upcoming characters and banners, saving pulls for them, your collection, what to farm, and the backlog
- The team scores came last, in their own thread, and are part of 1.0

Leaks are tagged "leaked, unconfirmed" with their source and date. When something officially releases, the real data replaces the leak.

**Step 4: Star Rail, then Zenless**
- Each has a HoYoLAB sign-in of its own, or shares one with another game if you say so. Each gets its own rules, teams and gear.
- Star Rail: Power and Reserve, timers, checklist, warps and odds, everything through HoYoLAB, the public profile, files from other tools and the planner are built. None of it has met a real account yet. It fills the new app layout, with character pictures from Enka.Network and Nanoka. It has no Explore page, because HoYoLAB only counts chests there
- Zenless: the game file and its connections are built (Battery, check-in, Agents, events, the endgame, search history, savings, public profile, file import, what goals cost). It has its pages and pictures too. Not yet tried with a real account
- Listening to the game's traffic also works for Star Rail and Zenless since 1.0. Wuthering Waves, Endfield and Silver Palace lock theirs with keys nobody may publish, and getting them would mean reading the game's memory, which LODEST4R never does

**More for Genshin, Star Rail and Zenless (built 28 December 2026)**
- Wishes: how lucky you are, the chance of getting exactly what you want, and a calendar of the next versions with what you will have saved by then
- Characters and bag: fairer scores for supports, better pieces from your own bag, what is worth levelling and what could go
- Planner and Explore: how many days of stamina your goals take, and what is still left in chests
- Today and All games: a character of your choice on the cover, every challenge in one place
- Reminders from Windows, off until you switch them on
- Where no data exists it is worked out and says so

**Step 5: Wuthering Waves, Endfield and Silver Palace**
- Built on 28 December 2026. None of it has met a real account yet
- Endfield: Sanity, sign-in, operators, areas, trials and pull history through SKPORT. Gear, factory lines, Essences and goals from a fan website
- Endfield also has blueprints (your own, from friends, or shared by players) and a short guide, both over the running game on Alt+5
- Wuthering Waves: pull history from the game's own file or a pasted link, a list of every Echo, what goals need, banners and events, all without a login. Waveplates are typed in, or read live if you switch that on and accept its risk
- Silver Palace: both staminas, the city, challenges and characters typed in. Pull history from a file of another tool
- What nobody publishes was worked out, and says *estimated* or *rule of thumb*

**Step 6: every game gets what Genshin has, for 1.0**
- Listening to the game for Star Rail and Zenless too, off until you accept its risk
- Gift codes, a guide, exploration and what is left in chests in more games
- A better guess of when somebody played, exact for Endfield
- Before a break, Gone within a week, and one step to start a game off

**Step 7: new ideas for 1.0**
- "I have 20 minutes": the best way through all your games in the time you have
- A savings log: pulls earned, spent and left each month, and how your savings develop
- A journal of what each session brought, one calendar for all games, and your pulls as a night sky you can keep as wallpaper
- Gift codes that redeem themselves in Genshin, Star Rail and Zenless, off until you switch it on
- An account manager switch: who plays for you, until when and what they do. Your savings count up with it, and your own pulls come off by themselves
- Pretend pulls from your real count, a picture card of any character, and a search over everything

**Step 8: four things that replace clutter, for 1.5**

- One list of what matters most, over all games and in each game, in place of eight separate places to look
- What happened by itself while you were away, in one line on the start page
- The way to a character: saved, what still comes in, what would close the gap
- A report on your account manager: done, not done or never seen, day by day, with a list you can copy and send them

**Step 9: new for 2.0**

- A start button for every game, which finds it by itself and tells you first if an update is waiting
- The way through your 20 minutes comes along over the game
- A word on what you left open after you close a game
- How much you want to do in each game: everything, the essentials, or a rest until the next version
- The pictures you take in a game, in your journal

**Step 10: bigger new features**

- Gear at a glance: open a piece of gear in the game, press Alt+6, and beside it stands what it is worth and for whom
- LODEST4R on your phone, over your own Wi-Fi: lay it beside the keyboard as a second screen that opens whatever you are playing
- Look something up without leaving the game: press Alt+7, then any words on the screen, and a guide video or the wiki stands in a small window over the game while you play on
- Silent quests read aloud: press Alt+0, and Windows' voices read what the characters say, everybody in a voice of their own. Every line is kept, so a story can be searched later

**Step 11: one press for everything, for 1.0**

- One button on the Connections page turns everything on in all your games. You sign in to HoYoLAB for Genshin, Star Rail and Zenless one after the other, each with its own account, to SKPORT for Endfield, and with your Kuro Games login for Wuthering Waves. If two games use the same account, a button does it. Each game can change its account later. From then on LODEST4R fills your games by itself
- What still needs you stands in one list with the button for it. What stayed off says why
- Your stamina is read off the game's own screen while you play, in all six games. For Silver Palace that is the only way
- Starting Endfield and Silver Palace without their launcher is not part of it and keeps its own switch

**Step 12: your own account, for 1.0**

- A LODEST4R account with a name and a password, no email. Your data is then in the account as well as on your PC. Without an account everything works as before
- Two devices can change things at the same time. Nothing you typed gets lost: if both say something different, you choose
- HoYoLAB signs itself back in when its login runs out. For that you type your HoYoverse login into LODEST4R once. It is swapped for a key, and the password isn't kept
- If you want, your game logins go along, locked, so a second PC is signed in at once. And the daily check-in can happen with the PC off
- Everything is locked on your own device first. Whoever looks after the server can't read it, and so can't give you a new password either. A recovery code is for that, so write it down

Connecting other apps opens once Genshin's everyday things work, so there is something to share.

## What it already does

Hold every new idea against this list first. If it is only a quicker way to something here, it isn't a new feature.

- **Connecting:** one press that turns everything on in every game, a sign-in of its own for each game, HoYoLAB's sign-in renewing itself
- **Your account:** the same data on every computer, going back to an earlier day, check-in with the PC off
- **Every day:** stamina, resets, checklist, events, codes, reminders, account manager, "I have 20 minutes", what was left open
- **Pulls:** history, real odds, savings by a date, the way to a character
- **Characters and gear:** who you have, builds typed in or imported, how good each piece is (also at a glance in the game), the farming planner
- **The world:** exploration, the map over the game, blueprints, the guide for some games
- **Endgame** rounds and records
- **Around it:** start buttons, versions, journal with pictures, calendar, public profile card, sky, leaks, own artwork, backup, other apps, the phone
- **Over the game:** bar, cards, full view, looking things up, the story read aloud

## Where the game data comes from (proposed)

| Game | Official data | If that fails | Leaks, kept apart |
|---|---|---|---|
| Genshin | genshin-db | Dimbreath's Genshin files | Nanoka, test version |
| Star Rail | Dimbreath's Star Rail files | Nanoka, live version | Nanoka, test version |
| Zenless | Dimbreath's Zenless files | Nanoka, live version | Nanoka, test version |

The app keeps its own converted copy, so it doesn't stop when one of these sites does. No game data goes into the GitHub page while it is public, because its notice says anyone may do anything with the contents, and that can't be said of other people's work.

## The server, and a safe place for secrets

Built on 1 January 2027. It is a small place on the internet that belongs to LODEST4R and costs nothing. It works day and night, also while your PC is off:

- **Leaks.** It looks once a day at one public Telegram channel, [Seele Leaks](https://t.me/Seele_Leaks), including posts it forwards from other channels. Each forwarded post keeps the name of the channel it came from. Right after, Claude looks at the new ones, pictures included, and writes in plain words what they show.
- **What is new in the games.** Gift codes, characters that are coming, events and what they give, and the dates of new versions. The app takes them by itself, without a new installer.
- **New versions of LODEST4R itself.** It finds them by itself. It is called 1.0 all the same. You press one button, it closes for a moment and comes back up to date.
- **The daily check-in with the PC off.** It is off until you switch it on, because a copy of your login is then kept on the server.
- **Your account**, if you make one. Everything in it is locked before it arrives there.

How it is:

- It is its own separate piece in its own folder. The app keeps working without it and shows what it heard last. One switch in Settings, "Your data", turns it off.
- The app tells it which games you have here, and nothing about you. With an account it also keeps your locked data, which it can't read.
- Everything that needs a head is done by Claude in scheduled tasks of this project. They count towards your Claude plan, so they run rarely. Nothing else costs money.
- Secrets such as logins and keys never go into the GitHub page, a chat, a log or a backup. On the PC they stay encrypted. On the server they lie in its own locked storage.
- Reset times don't need a server. Each region runs on a fixed clock, so the app works them out by itself. The server only tells the app if your PC's clock is wrong.

## What works for which game

- **Yes:** I found a working tool or code that does it. We still have to test it ourselves.
- **Partly:** possible, with a catch explained below.
- **Not found:** I found no way yet. You type it in.
- **Not checked:** I haven't looked into it yet.

| | Genshin | Star Rail | Zenless | Wuthering Waves | Endfield | Silver Palace |
|---|---|---|---|---|---|---|
| Timers, checklist, typing in | We build it | We build it | We build it | We build it | We build it | We build it |
| Live stamina, game closed | Yes | Yes | Yes | Yes, risky, see below | Yes | Not found |
| Live stamina off the game's screen, while you play | Yes, not tried yet | Yes, not tried yet | Yes, not tried yet | Yes, not tried yet | Yes, not tried yet | Yes, not tried yet |
| Automatic daily sign-in | Yes | Yes | Yes | Not found | Yes | Not found |
| Pull history import | Yes | Yes | Yes | Yes | Yes | Partly |
| Exploration progress | Yes, in percent | By your marks on the map | Not found | By your marks, or typed in | Yes, in percent | Typed in |
| Automatic collection import | Yes | Yes | Yes | From a scanner's file | Yes | Typed in |
| Listening to the game, risky | Yes | Yes | Yes | Not possible | Not possible | Not possible |
| Gift codes | Yes | Yes | Yes | Yes | Yes | Yes |
| Codes redeemed by themselves | Yes, not tried yet | Yes, not tried yet | Yes, not tried yet | Not possible, only in the game | Not possible, only in the game | Not possible yet |
| Who played while you were away | Estimated | Estimated | Estimated | Estimated | Exact | Not found |
| Leaks | Yes | Yes | Yes | Yes, when the channel has some | Yes, when the channel has some | Yes, when the channel has some |
| Team scores | We build it | We build it | We build it | We build it | We build it | We build it |

**The catches**
- **Wuthering Waves stamina:** the one tool I found needs your game email and password once, then keeps only a login key. LODEST4R can do the same. It is off until you switch it on, because it is riskier than anything else in the app: Kuro forbids it and could ban the account. Typing the number in once works without any risk, and it counts up. Not tried with a real account.
- **Endfield:** stamina, sign-in and pulls can all come through your SKPORT login, which is an unofficial use of it. Gryphline's own launcher also shows your stamina.
- **Silver Palace:** no website or app tells your stamina, a daily sign-in or your characters (looked again on 1 January 2027). The stamina is read off the game's screen whenever it shows there, and it counts up from that. The rest you type in. It has two kinds of stamina, so it gets two dials. Pulls can be imported, from the file of another tool. The game only came out on 14 December 2026, so tools are still new.
- **Silver Palace odds:** the featured character is guaranteed by pull 100 and the featured weapon by pull 80. Losing a 50/50 does not guarantee the next one.
- **Star Rail exploration:** only a total chest count, not a percent per area.
- **Leaks:** the channel is mostly about Genshin, Star Rail and Zenless. Characters and weapons that stand in a test version come from Nanoka, for those three and Wuthering Waves. I found no terms of use there.

## How your trickier ideas would work

**Team scores.** Built for all six games, as the page Team. 100% is the strongest team of that game with everybody well built, so you see how close yours are. Every score shows its reasons, such as "strong reactions, weak healing". Scores are estimates. We test them against teams already known to be good before you rely on them. Your game data feeds this part.

**Map.** Alt+4 lays exploration pins over your own in-game map. The design and its rules are in [MAP.md](MAP.md).

**Backlog.** HoYoLAB can report how much of each area you have explored, but not which chests are missing. So pulls left from exploration are an estimate. Past events count only if they can still be played.

**Online status.** I found no source or project that shows whether an account is online, and looked again on 27 December 2026. The app looks for signs of somebody playing: stamina spent, tasks done, new pulls, play days that went up. It also says if the game wasn't open on your computer. That is a guess and labelled as one. Endfield is the exception: SKPORT says when the account last signed in.

## How the GitHub page will be sorted

One folder for each thing, with a short note inside saying what it holds. A folder appears once there is something to put in it:

- **app:** the base
- **design:** the look, the screens, one skin per game, and sample numbers
- **games:** one folder per game, plus a blank one to copy and two made-up test games
- **connections:** HoYoLAB, wish history, leak sources and automatic import
- **link:** the socket for other apps, with instructions for using it
- **server:** what gathers leaks, codes and news while your PC is off
- **docs:** this plan, the detailed version and guides
- **art:** icons and pictures
- **tests:** checks that everything still works

## Good to know

- Live resin works only while your computer is on and LODEST4R is running. So does the daily sign-in, unless you let the server do it.
- HoYoverse ends the part of a sign-in that gift codes need every few days. LODEST4R then asks you to sign in once more, for each account you use, unless you let it do that by itself (Settings, Game logins).
- The password of your LODEST4R account can't be looked up or sent to you. Your recovery code is the only other way in. If you lose both, what is on your devices stays there, and you make a new account.
- The connections to HoYoLAB and to SKPORT, Endfield's companion site, are unofficial. They can break after an update, and sign-in can sometimes ask for a "prove you're human" check that you do yourself.
- Wuthering Waves' fan rules leave software out, so they don't give the app permission. Endfield's and Silver Palace's don't mention software. The app says clearly that it is unofficial.
- The overlay needs the game in windowed or borderless mode. It can't draw over exclusive full screen.
- Automatic import isn't approved by HoYoverse. Astral Relay says it knew of no bans as of November 2026, and that this is no guarantee.

## Still open

1. **The phone away from home.** It is built and on hold: Himeros doesn't want a page that anybody can open. Until there is a closed place for it, the phone works over your own Wi-Fi only.
2. **Logins with your own account.** HoYoLAB signing itself back in is tried against a made-up HoYoverse only, and nobody knows how long its key lasts. The daily check-in with the PC off is tried with made-up logins only. HoYoLAB let a server do it in LODEST4R's previous version. For SKPORT nobody knows yet.
3. **The look.** Himeros found the first three styles cheap and rough and asked for cool, luxurious and refined. The second version has fine lines, elegant lettering and a star dial, in three colourings: Midnight, Porcelain and Emerald. Himeros liked it at first, then asked for a complete overhaul on 28 December 2026. On 1 January 2027 they asked for it once more, more luxurious, on every tab. Since then every page is built like the stamina page they like best: what you do on the left, somebody from the game on the right, the game's own clock behind them ([PAGES.md](PAGES.md)). It waits for their verdict.

The socket for other apps is planned for both Himeros's own tools and other people's apps.
