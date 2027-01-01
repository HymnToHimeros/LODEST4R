import { NeedsPerson, type Ask, type Job } from "../app/core/connection";
import { CHECK_IN, checkInFor, loginFor, roles as gamesOn } from "../connections/hoyolab/site";
import { login as skport, roles, signInToday } from "../connections/skport/site";
import type { Work } from "./jobs";

// The daily check-in on HoYoLAB and SKPORT, for the days on which somebody's PC stays off.
// It only knows the logins that somebody handed over for exactly this, which is a switch of its own and off by default. Nobody did: then it has nothing to do.
// A login only ever goes to its own website. Nothing that is written down about it says anything of the login itself.

interface Left { id: string; site: string; cookies: Record<string, string> }
type Hosts = { hosts: string[]; open?: string[] };

const HOYOLAB = loginFor("", "", Object.values(CHECK_IN).map(([base]) => new URL(base).host));
/** What HoYoLAB calls the games. */
const GAMES = { hk4e_global: ["Genshin Impact", CHECK_IN.genshin], hkrpg_global: ["Honkai: Star Rail", CHECK_IN["star-rail"]], nap_global: ["Zenless Zone Zero", CHECK_IN.zenless] } as const;
/** So many people at a time. */
const AT_ONCE = 3;

const plain = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };

/** Asks a website in the name of a login, by the same rules as the app on Windows: only its own websites get it, no redirect is followed, and no error repeats an address or a login. */
export const askAs = (cookies: Record<string, string>, { hosts, open = [] }: Hosts): Job["ask"] => async (a: Ask) => {
  const url = new URL(a.url), theirs = hosts.includes(url.host);
  if (url.protocol !== "https:" || !(theirs || open.includes(url.host))) throw new Error("This login may not be sent there.");
  const body = theirs && a.body ? Object.entries(cookies).reduce((text, [name, v]) => text.replaceAll(`{{cookie:${name}}}`, () => JSON.stringify(plain(v)).slice(1, -1)), a.body) : a.body;
  const r = await fetch(url, {
    method: a.method, redirect: "manual", signal: AbortSignal.timeout(25_000), ...(body !== undefined && { body }),
    headers: { "user-agent": "Mozilla/5.0 (compatible; reader/1.0)", ...a.headers, ...(theirs && { cookie: Object.entries(cookies).map(([name, v]) => `${name}=${v}`).join("; ") }) },
  }).catch(() => { throw new Error("It couldn't be reached."); });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`It answered with error ${r.status}.`); }
  return r.text();
};

/** Checks in everywhere the login has an account. One game that fails doesn't cost the others theirs. */
export async function checkInWith({ site, cookies }: Pick<Left, "site" | "cookies">): Promise<number> {
  const wrong: string[] = [];
  let done = 0;
  const one = async (name: string, run: () => Promise<unknown>) => {
    try { await run(); done++; }
    // A login that has ended has ended for all of them.
    catch (e) { if (e instanceof NeedsPerson && e.where === "sign in") throw e; wrong.push(`${name}: ${(e as Error).message}`); }
  };
  if (site === "hoyolab") {
    const ask = askAs(cookies, HOYOLAB), mine = new Set((await gamesOn(ask)).map((r) => r.game_biz));
    for (const [biz, [name, page]] of Object.entries(GAMES)) if (mine.has(biz)) await one(name, () => checkInFor(HOYOLAB, ...page).run!({ ask } as Job) as Promise<unknown>);
  } else if (site === "skport") {
    const job = { ask: askAs(cookies, skport), memo: new Map() } as unknown as Job;
    for (const r of await roles(job)) await one("Arknights: Endfield", () => signInToday(job, r));
  } else throw new Error(`There is no check-in for ${site}.`);
  if (wrong.length) throw new Error(wrong.join(" "));
  return done;
}

export async function checkIn({ store, until }: Work): Promise<Record<string, unknown>> {
  const all = await store.call<Left[]>("logins_for", { what: "check-in" }), queue = [...all];
  let done = 0, failed = 0;
  const one = async (l: Left) => {
    let trouble: string | null = null;
    try { done += await checkInWith(l); } catch (e) { failed++; trouble = String((e as Error).message).slice(0, 300); }
    await store.call("login_said", { id: l.id, ok: trouble === null, trouble });
  };
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length && Date.now() < until) await one(queue.shift()!); }));
  // Only how many there were. What went wrong with whose login is written beside that login, and nowhere else.
  return { logins: all.length, done, failed, later: queue.length };
}
