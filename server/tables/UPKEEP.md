4. Events and rewards. The server reads the running events of all games by itself. What is left: lists for a new version, Silver Palace's events, and amounts nobody has written on a notice board.

   a) Lists. Run: node server/tables/renew.ts
      It compares the version that runs by games/<game>/game.json with the one the lists were made from, and only works where they differ. Each game gets a line.
      "Nothing to do" or "nobody has put its tables on the web yet": go on, the next run tries again.
      "Good to hand in": run the command that stands there, with THE-WORD. If something stands under "Pays something else now", first search the web whether the mode or the daily really changed with this version. If you find the opposite, hand nothing in for that game.
      "DON'T HAND IN": leave that game as it is. Its old lists stay good enough. Don't try to repair the program. It counts as a failed step only if the same game said so for three weeks, which you see by its lists being two versions behind.

   b) Silver Palace's events. Its makers publish no list of them. Only needed if a new version or its second half began in the last ten days, or if node server/tools/hand-in.mjs look silver-palace happenings shows nothing that still runs.
      Search the web for "Silver Palace <version> events list end dates rewards" and "Silver Palace <version> phase 2 events". Good so far: allthings.how, which reads the clocks in the game, and for what is still to come ldshop.gg. Two places that don't copy each other are better than one.
      Write /tmp/silver-palace.json, a list with everything that runs or is known to come, also what stays for good:
      [{"id": "opening-sign-in-2026-12-14", "name": "Opening Sign In", "kind": "login", "from": "2026-12-14T03:00:00Z", "until": "2027-01-24T03:59", "how": "Log in on seven days.", "needs": "...", "gives": [{"name": "Judgement Shot", "amount": 10, "currency": "judgement"}], "tasks": "opening-sign-in", "version": "1.0", "sure": "exact", "seen": "<today>", "sources": [{"name": "...", "url": "https://..."}]}]
      id: the name in small letters and the day it begins, never changed later. kind: event, web, login, gift (waits in the mail), challenge, pass, banner or shop. Times with a Z are the same everywhere, times without one are the game server's own clock. "stays": true for what never ends, and no "until" where nobody knows. currency: crystals, judgement, deduction or simulation, for nothing else.
      Amounts come from https://hydvptmlrpbrufzwyxss.supabase.co/storage/v1/object/public/open/lists/silver-palace-events.json, if the event is in there; then "tasks" is its id. Dates from the clocks in the game or from the makers are "exact", those from data before the start are "estimated". Leave out what you don't find. Never guess. How and needs in your own words, one short sentence each.
      TICKET=THE-WORD node server/tools/hand-in.mjs list silver-palace happenings /tmp/silver-palace.json

   c) Unknown amounts. Where step a says "Nobody says yet how much these give", search the web once for each event. If a guide names the amount, copy the event's line into a list in /tmp/amounts.json, put the amount in place of the 0, and add "sure": "estimated" and "sources": [{"name": "...", "url": "https://..."}]. Keep its other gifts.
      TICKET=THE-WORD node server/tools/hand-in.mjs list <game> happenings /tmp/amounts.json add
