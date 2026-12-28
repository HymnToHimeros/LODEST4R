# Connecting another app to LODEST4R

Any program on the same computer can read the numbers the person allows it to. It can't change anything.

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

Logins are never included. The `v1` in the address changes if the shape of the answer ever has to change in a way that breaks apps.
