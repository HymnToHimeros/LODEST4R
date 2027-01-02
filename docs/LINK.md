# Connecting another app to LODEST4R

Any program on the same computer can read the numbers the person allows it to. It can also start one of the games the person has set up, but only if the person allowed that for the app. It can do nothing else.

1. In LODEST4R, open Settings, then Other apps, and switch on "Let other apps connect".
2. Press "Connect an app", name it, and choose the games and the kinds of data. LODEST4R shows a key once.
3. The app asks for `http://127.0.0.1:47114/v1` with the header `Authorization: Bearer <key>`.

The answer is JSON:

```json
{ "games": [{ "id": "…", "name": "…", "resets": [], "accounts": [{ "name": "Main", "server": "europe", "stamina": {} }] }], "leaks": [] }
```

Each kind of data appears only if it was allowed:

| Allowed | Where it appears |
|---|---|
| Stamina | `stamina` |
| Resets | `resets`, on the game |
| Checklist | `checklist`, `counts` |
| Pulls and savings | `counters`, `guaranteed`, `savings`, `history` |
| Characters, bag, exploration and events | `characters`, `bag`, `areas`, `events`, `challenges` |
| Goals and plans | `goals`, `needs`, `saving` |
| Leaks | `leaks`, each marked "leaked, unconfirmed" |

Other answers: 401 means the key isn't approved, 403 means the request came from a website, 404 and 405 mean something other than reading `/v1`.

## Starting a game

If you ticked "Start the games above when it asks" for the app, it can start one of those games:

```
POST http://127.0.0.1:47114/v1/start
Authorization: Bearer <key>
Content-Type: application/json

{ "game": "genshin" }
```

The `game` is the id as it appears under `games` in the read answer. On success the answer is `{ "started": "..." }` (how it was started: a shop, the game's own program, or its launcher). The app can start only the games it was granted, it can never name a program of its own, and the first start of a game that needs Windows' permission still asks the person once, as it does in LODEST4R itself.

Answers: 401 means the key may not start games, 403 means it may not start that game (or the request came from a website), 400 means no game was named, 409 means the game couldn't be started (it says why).

Logins are never included. The `v1` in the address changes if the shape of the answer ever has to change in a way that breaks apps.
