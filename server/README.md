# The server

What a PC can't find out by itself, or not while it is off: leaks, gift codes, new characters, newer facts about a game, and the daily check-in. The app works without it. It then shows what it heard last, and everything can still be typed in.

It is a project called LODEST4R at Supabase, a hosting service, in Zurich, on the plan that costs nothing (`hydvptmlrpbrufzwyxss`). There is no computer of our own behind it. What it knows lies only there. In this folder is only the program.

## What happens by itself

| When | What | Where |
|---|---|---|
| Every six hours, 04:07 first | **codes:** gift codes only, because some from a livestream run out within a day | `gather.ts`, `sources/codes.ts` |
| Fridays 02:47 | **gather:** the running and announced events from the games' own notice boards, characters and weapons that stand in a test version, and which version of a game runs. Ten minutes later whatever didn't answer is asked once more | `gather.ts`, `sources/` |
| On the 1st, 02:47 | **calendars:** what the check-in gives this month | `sources/` |
| Daily 05:17 | **leaks:** new posts of the public Telegram channel, up to 400 at once, sorted by simple rules for now | `leaks/` |
| 12:11 and 15:11 UTC | **check-in:** the daily sign-in on HoYoLAB and SKPORT, only for logins somebody left there for it | `check-in.ts` |
| 03:23 UTC | **tidy:** throws away what is over | `database/` |

Himeros set this rhythm on 2 January 2027, after the first one was far too busy. The clock in the database decides (`database/007_calmer_clock.sql`). The `everyHours` of a place only says how soon it may be asked again at most. A new place with gift codes has to be added to the clock's list too. All times in this table are UTC.

What needs judgement is done by Claude in scheduled tasks of the project, not by the server itself:

| When, in Zurich | What | Its words |
|---|---|---|
| Daily at 7:41 | Looks at the new leaks and says in plain words what they show | `tasks/leaks.md` |
| Fridays at 5:14 | Looks up the dates of the coming versions, what has changed in each game, and events and rewards no open place publishes | `tasks/upkeep.md` |
| Saturdays at 5:23 | Adds new characters to the team builder, lets them fight and checks the result | `logic/TASK.md`, which comes with the team builder |

## How it is built

- **One question.** The app asks `live` which of its lists have changed for one game, and gets those. The server hears the name of the game and nothing about the person. Long lists and newer pieces of a game lie as files in a folder called `open`, and are fetched when they are needed. A short list called `longer` says which long ones there are and how much is in them, so the app can offer them before it has any. Nothing else can be reached from outside.
- **Every place speaks for itself.** The server keeps what each place said last. If one fails, only its own part stays as it was. If two speak about the same thing, the one with the higher rank wins, and Claude's word has the highest.
- **Claude hands things in** with a ticket that is good for one hour (`select public.ticket('claude')`, which only the owner's own connection to the project can run). `tools/leaks.mjs` is for the leaks, `tools/hand-in.mjs` for everything else.
- **Newer pieces of a game.** A game's file in `games/` can be renewed without a new installer: raise the last number of its version and run `hand-in.mjs piece`. Apps check it like any other piece and take it only if the first two numbers are the same. They take the facts out of it, such as versions, resets, odds and rewards, and nothing that says whom the app asks or what it opens. Whoever changes a file in `games/` takes over the server's newest piece first.
- **Logins.** `check-in.ts` only ever sees a login that somebody left on purpose, in an account of LODEST4R. It goes to its own website and nowhere else. Afterwards one plain sentence about how it went stands beside it, never a part of the login. When it runs out, the person's own PC renews it and leaves the fresh one here. What it is renewed with never comes to the server.
- **Secrets.** There are none in here. The server's own key is given to it by the hosting service. The clock that starts the jobs proves itself with a key that was made in the server's vault and has never left it.

## The accounts

What an account is and how it is locked stands in `docs/SPEC.md`, 14e. Its part of the server:

- **The database** (`database/100_accounts.sql`) keeps locked papers, how they stood on the last few days, the locked keys, codes for phones, and the logins somebody left. Nothing can be reached from outside except through the functions there, and each of them asks first who is there. Step `101_accounts_tighter.sql` draws that tighter: a password only changes with a permit that the function `account` gives after the old password or the recovery code was right, open codes end with any device that is signed out, one account can only save so much an hour and a day, and only whoever came in with the password may leave game logins here. Step 102 repairs that: with a code still open and several devices signed in, an account couldn't be erased.
- **The function `account`** (`functions/account/index.ts`) does what the database can't: making an account, letting a phone in with a code, getting back in with the recovery code, a new password, a new code, and erasing. It lets an address try each of them only so often.
- **The function `maps`** (`functions/maps/index.ts`) passes on the maps that only let their own website read them, to the phone page, for somebody who is signed in. It fetches only the addresses it knows.
- These two, and `release`, stand at Supabase as they are here, not by commit. Whoever changes one puts it there anew, and runs `npx vitest run --root . sync web update` first.
- **Renewing logins** is not the server's job. It can't, because it never gets what that takes. `login_fresh` is there and unused.
- **Trying it out:** the trial on Windows makes accounts that begin with "check-" and erases them. If one of them broke off, its account stays behind, locked and empty. Nobody can tell it from others by its name, only by its age and size.

## A new version of the program

Every LODEST4R from 1.0.1 on looks here for a newer one. The function `release` (`functions/release/index.ts`) and the folder `updates` are for that alone. What it protects against stands in `docs/SPEC.md`, 14f.

1. Raise the number in `package.json`, `app/shell/tauri.conf.json`, `app/shell/Cargo.toml` and in the lodest4r entry of `app/shell/Cargo.lock`. `npm test` says if one was forgotten.
2. Wait for a build of exactly that commit in which all four jobs are green. `seal` has the server sign the installer, `update` really updates a Windows from a lower number to it.
3. Fetch its `LODEST4R-installer` and `LODEST4R-seal`. Write a short text file with what is new, in plain words, one thing on each line.
4. Get a ticket (`select public.ticket('claude')`) and run `TICKET=… node server/tools/release.mjs out <installer.exe> <seal.txt> <notes.txt>` from that commit. It checks the seal, puts the file there, reads it back and only then announces it. From that moment every LODEST4R offers it. It can't be taken back, only followed by a higher number.
5. `node server/tools/release.mjs look` shows what is out. The newest three stay, older ones are deleted by themselves.

The key in the vault is called `update key`. Never make it anew: every installed LODEST4R believes this one alone.

## Changing something

1. Change it here and run the tests. `npm run server` packs the jobs into `built/jobs.js`. Push that.
2. The function `jobs` at Supabase consists of `function.js` alone, with the commit in the place of COMMIT. So nothing changes on the server until somebody puts a new commit there.
3. The database only ever gets a new step, a new file in `database/`. Steps that ran are never changed. The accounts have theirs from 100 on. A step names the functions it opens or closes, never all of them, because the accounts' are there too.
4. What each job did stands in the table `runs`, which place didn't answer in `sources`.
5. The files in `tasks/` are exact copies of the scheduled tasks' words, with the commit their programs are loaded from. A change there changes nothing by itself: the task has to be given the new words, and the owner has to allow it.
6. After every new installer, hand in the six files of `games/` it came with (`hand-in.mjs piece`), so that the weekly upkeep goes on from there. The weekly task works in an older state of the program, the one named in its words. Run its tests there once with the new files. If one fails, the task needs the new commit.
7. Supabase's own security check always names three things, and none of them is a fault:
   - Tables without a rule about who may read them. Nobody may, only the functions do.
   - Functions that can be called from outside. Those are the doors: `live` is for everybody and only hands things out, `hand_in`, `open_door`, `leaks_unread` and `leaks_seen` ask for a ticket, and the accounts' ask for a sign-in.
   - `merged`, for not having a fixed search path. It can't be given one, because it only adds up, with one fixed function of the database itself. So there is no name that could be looked up in the wrong place.

If the whole server were lost, the jobs would bring everything back within a day, except Claude's descriptions of older leaks, what was handed in by hand, and the accounts.
