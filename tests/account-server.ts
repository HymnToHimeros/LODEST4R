import { createHash, randomUUID } from "node:crypto";
import type { Way } from "../app/core/sync/server";

// The LODEST4R server in small, for tests: it answers like server/functions/account and the doors in server/database/100_accounts.sql.

type Bag = Record<string, any>;
interface Person { pass: string; proof: string; locks: Bag; papers: Map<string, { version: number; body: string | null }>; logins: Map<string, Bag>; /** The papers as they stood when the day began, or that there was none. */ morning: Map<string, { version: number; body: string | null }> }
const sum = (t: string) => createHash("sha256").update(t).digest("hex");

export function accountServer() {
  const people = new Map<string, Person>(), sessions = new Map<string, { who: string; password: boolean }>(), again = new Map<string, string>(), invites = new Map<string, { who: string; box: string }>();
  const it = {
    people, sessions, invites,
    /** Everything that ever arrived here, to look for what never should. */
    heard: [] as string[],
    /** The server doesn't answer. */
    away: false,
    /** Runs before the next paper is taken, as another device would that is faster. */
    first: undefined as (() => Promise<void>) | undefined,
    /** What something on the way says instead of the server. `after` says that the server did hear it. */
    between: undefined as ((path: string) => { status: number; text: string; after?: true } | undefined) | undefined,
    /** How often something was asked. */
    asked: {} as Record<string, number>,
  };
  const begin = (who: string, password: boolean) => { const id = randomUUID(), r = randomUUID(); sessions.set(id, { who, password }); again.set(r, id); return { token: id, again: r, until: Date.now() + 3_600_000 }; };
  const raw = (s: { token: string; again: string }) => ({ access_token: s.token, refresh_token: s.again, expires_in: 3600 });
  const say = (status: number, body?: unknown) => ({ status, text: body === undefined ? "" : JSON.stringify(body) });
  const no = (status: number, error: string) => say(status, { error });

  const way: Way = async (path, sent, headers) => {
    const said = it.between?.(path);
    if (said && !said.after) return said;
    const got = await real(path, sent, headers);
    if (said) throw new Error("the answer got lost");
    return got;
  };
  const real: Way = async (path, sent, headers) => {
    // As everywhere on the way, only text gets through.
    const body = JSON.parse(JSON.stringify(sent)) as Bag, token = headers.authorization?.replace("Bearer ", "") ?? "", me = sessions.get(token);
    it.heard.push(`${path} ${JSON.stringify(body)}`);
    if (it.away) throw new Error("no answer");
    const name = path.split("/").at(-1)!.split("?")[0]!;
    it.asked[name] = (it.asked[name] ?? 0) + 1;
    if (path.startsWith("/auth/v1/token?grant_type=password")) {
      const who = body.email.split("@")[0], p = people.get(who);
      return p?.pass === body.password ? say(200, raw(begin(who, true))) : say(400, { error_code: "invalid_credentials" });
    }
    if (path.startsWith("/auth/v1/token?grant_type=refresh_token")) {
      const id = again.get(body.refresh_token), s = id && sessions.get(id);
      if (!s) return say(400, { error_code: "refresh_token_not_found" });
      again.delete(body.refresh_token);
      const r = randomUUID();
      again.set(r, id);
      return say(200, raw({ token: id, again: r }));
    }
    if (path.startsWith("/auth/v1/logout")) { sessions.delete(token); return say(204); }
    if (path === "/functions/v1/account") {
      const { who, pass, proof, locks } = body, p = people.get(who ?? me?.who);
      if (body.do === "make") {
        if (p) return no(409, "This name is taken. Pick another one.");
        people.set(who, { pass, proof: sum(proof), locks, papers: new Map(), logins: new Map(), morning: new Map() });
        return say(200, { session: begin(who, true) });
      }
      if (body.do === "join") {
        const i = invites.get(body.id);
        invites.delete(body.id);
        return i ? say(200, { session: begin(i.who, false), box: i.box }) : no(404, "This code was used already, or it ran out. Make a new one.");
      }
      if (body.do === "look" || body.do === "recover") {
        if (!p || p.proof !== sum(proof)) return no(404, "This name and this code don't belong together.");
        if (body.do === "look") return say(200, { code: p.locks.code });
        for (const [id, s] of sessions) if (s.who === who) sessions.delete(id);
        Object.assign(p, { pass, locks });
        return say(200, { session: begin(who, true) });
      }
      if (!me || !p) return no(401, "This device is signed out.");
      if (!me.password) return no(403, "Type your password again.");
      // The real one lets nobody stay after a new password, not even the device that set it. Seen on 1 January 2027.
      if (body.do === "repass") { Object.assign(p, { pass, locks }); for (const [id, s] of sessions) if (s.who === me.who) sessions.delete(id); return say(200, {}); }
      if (body.do === "recode") { Object.assign(p, { proof: sum(proof), locks }); return say(200, {}); }
      if (body.do === "erase") { people.delete(me.who); for (const [id, s] of sessions) if (s.who === me.who) sessions.delete(id); return say(200, { left: 0 }); }
      return no(400, "That couldn't be read.");
    }
    const p = me && people.get(me.who);
    if (!p) return say(401, { code: "PT401", message: "This device is signed out." });
    if (name === "papers_get") return say(200, Object.fromEntries([...p.papers].map(([n, x]) => [n, x.version === body.known?.[n] ? { version: x.version } : x])));
    if (name === "papers_put") {
      const { first } = it;
      it.first = undefined;
      await first?.();
      return say(200, Object.fromEntries(Object.entries(body.papers as Record<string, { base: number; body: string | null }>).map(([n, x]) => {
        const had = p.papers.get(n);
        if ((had?.version ?? 0) !== x.base) return [n, { late: true, version: had?.version ?? 0, body: had?.body ?? null }];
        if (!p.morning.has(n)) p.morning.set(n, had ?? { version: 0, body: null });
        p.papers.set(n, { version: x.base + 1, body: x.body });
        return [n, { version: x.base + 1 }];
      })));
    }
    if (name === "account_locks") return me.password ? say(200, p.locks) : say(403, { code: "PT403", message: "Sign in with your password first." });
    if (name === "account_look") return say(200, { made: new Date().toISOString(), size: 1, days: [new Date().toISOString().slice(0, 10)], logins: [...p.logins.values()].map((l) => ({ slot: l.slot, site: l.site, what: l.what, given: new Date().toISOString(), said: null, ok: null, trouble: null })),
      devices: [...sessions].filter(([, s]) => s.who === me.who).map(([id, s]) => ({ id, here: id === token, what: s.password ? "LODEST4R (Windows)" : "Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X)", since: new Date().toISOString(), seen: new Date().toISOString() })) });
    if (name === "invite_look") return say(200, invites.has(body.id) ? "open" : "used");
    if (name === "invite_end") { for (const [id, i] of invites) if (i.who === me.who) invites.delete(id); return say(204); }
    if (name === "papers_then") return say(200, Object.fromEntries([...p.papers].map(([n, x]) => [n, p.morning.get(n) ?? x] as const).filter(([, x]) => x.version > 0)));
    if (name === "invite_make") { invites.set(body.id, { who: me.who, box: body.box }); return say(200, new Date(Date.now() + 900_000).toISOString()); }
    if (name === "device_end") { sessions.delete(body.device); return say(204); }
    if (name === "login_give") { p.logins.set(body.slot, body); return say(204); }
    if (name === "login_take") { p.logins.delete(body.slot); return say(204); }
    return say(404, { code: "PGRST202", message: "no such door" });
  };
  return Object.assign(it, { way });
}
