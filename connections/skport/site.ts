import { md5 } from "../../app/core/md5";
import { NeedsPerson, whichOf, type Ask, type Job, type LoginPlan, type Reading } from "../../app/core/connection";

// How SKPORT, Gryphline's own community website, is asked. It is unofficial and can change without notice.
// Addresses, stamps and shapes follow akef (MIT, Copyright (c) 2026 Vaibhav Shresth) and Skport-Auto-Sign, both read on 28 December 2026.

const ACCOUNT = "https://as.gryphline.com";
const SKPORT = "https://zonai.skport.com";
const BINDING = "https://binding-api-account-prod.gryphline.com";
export const HISTORY = "https://ef-webview.gryphline.com";
/** What the website calls itself, and what the history page does. */
const WEBSITE = "6eb76d4e13aa36e6", HISTORY_PAGE = "3dacefa138426cfe";
const VERSION = "1.0.0";
/** Its numbers for a login that ended. */
const ENDED = [10000, 10001, 10002, 10003];

const again = () => new NeedsPerson("Your SKPORT login has stopped working. Sign in again.", "sign in");
const host = (url: string) => new URL(url).host;

export const login: LoginPlan = {
  id: "skport",
  part: "skport",
  name: "SKPORT",
  page: "https://game.skport.com/endfield/sign-in",
  // SKPORT ties the login to this one address (seen in its own answer on 30 December 2026). No other page of it ever gets it.
  at: "https://web-api.skport.com/cookie_store/account_token",
  hosts: [host(ACCOUNT)],
  open: [host(SKPORT), host(BINDING), host(HISTORY)],
  cookies: [["ACCOUNT_TOKEN"]],
  works: (ask) => grant(ask, WEBSITE, 0).then(() => true, (e) => { if (e instanceof NeedsPerson) return false; throw e; }),
  once: {
    does: "You sign in once, on SKPORT's own page. LODEST4R never sees your password. From then on it reads your Endfield account there and presses the daily sign-in for you.",
    wrong: "In March 2026 Gryphline told players not to sign in through unofficial tools, and this is one, so it is at your own risk. Nobody is known to have been punished for it, but that proves nothing. Whoever stole the saved login from this computer could use your Gryphline account.",
  },
};

interface Answer { code?: number; status?: number; msg?: string; message?: string; data?: unknown }

async function read(ask: Job["ask"], a: Ask): Promise<Answer> {
  const text = await ask(a);
  try { return JSON.parse(text) as Answer; } catch { throw new Error("SKPORT sent something unreadable. It may be down for maintenance."); }
}
const post = (url: string, body: object, headers: Record<string, string> = {}): Ask => ({ method: "POST", url, headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const refused = (e: unknown, codes = "401") => new RegExp(`error (${codes})\\.`).test((e as Error).message);

/** The one question the login itself goes along with. The shell puts it in, so it is never seen here. */
async function grant<T>(ask: Job["ask"], appCode: string, type: number): Promise<T> {
  const got = await read(ask, post(`${ACCOUNT}/user/oauth2/v2/grant`, { token: "{{cookie:ACCOUNT_TOKEN}}", appCode, type })).catch((e) => { throw refused(e, "400|401") ? again() : e; });
  if (got.status !== 0 || !got.data) throw again();
  return got.data as T;
}

export async function stamp(path: string, sent: string, key: string, now: number): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(now / 1000));
  const head = { platform: "3", timestamp, dId: "", vName: VERSION };
  const bytes = (s: string) => new TextEncoder().encode(s);
  const secret = await crypto.subtle.importKey("raw", bytes(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  // The order of the parts matters: SKPORT works out the same text on its side.
  const mac = await crypto.subtle.sign("HMAC", secret, bytes(path + sent + timestamp + JSON.stringify(head)));
  return { ...head, sign: md5([...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("")) };
}

interface Pass { cred: string; token: string }

/** A pass for the website, good for a while. It is kept only while the app runs, so signing in isn't repeated every few minutes. */
async function pass({ ask, memo }: Job): Promise<Pass> {
  const known = memo.get("skport");
  if (known) return JSON.parse(known) as Pass;
  const { code } = await grant<{ code: string }>(ask, WEBSITE, 0);
  const got = await read(ask, post(`${SKPORT}/web/v1/user/auth/generate_cred_by_code`, { kind: 1, code }, { platform: "3" }));
  const { cred, token = "" } = (got.data ?? {}) as Partial<Pass>;
  if (got.code !== 0 || !cred) throw new Error(`SKPORT gave no pass (${got.code}${got.message ? `, ${got.message}` : ""}).`);
  const fresh: Pass = { cred, token: token || ((await read(ask, { method: "GET", url: `${SKPORT}/web/v1/auth/refresh`, headers: { cred, platform: "3" } })).data as { token?: string } | undefined)?.token || "" };
  if (!fresh.token) throw new Error("SKPORT gave no pass.");
  memo.set("skport", JSON.stringify(fresh));
  return fresh;
}

export interface Role { serverId: string; roleId: string; isDefault?: boolean; nickname?: string; level?: number }

/** Asks SKPORT. A pass that ran out is replaced once. `fine` are number codes besides 0 that count as an answer. */
export async function get<T>(job: Job, path: string, { query = {}, body, role, fine = [] }: { query?: Record<string, string>; body?: object; role?: Role; fine?: number[] } = {}): Promise<{ code: number; data?: T }> {
  for (let attempt = 0; ; attempt++) {
    const { cred, token } = await pass(job);
    const q = new URLSearchParams(query).toString();
    const sent = body ? JSON.stringify(body) : "";
    const headers = {
      cred, ...(await stamp(path, body ? sent : q, token, Date.now())), "sk-language": "en", origin: "https://game.skport.com", referer: "https://game.skport.com/",
      ...(body && { "content-type": "application/json" }), ...(role && { "sk-game-role": `3_${role.roleId}_${role.serverId}` }),
    };
    const got = await read(job.ask, { method: body ? "POST" : "GET", url: SKPORT + path + (q && `?${q}`), headers, ...(body && { body: sent }) })
      .catch((e): Answer => { if (refused(e)) return { code: ENDED[0] }; throw e; });
    const code = got.code ?? -1;
    if (code === 0 || fine.includes(code)) return { code, data: got.data as T };
    if (!ENDED.includes(code)) throw new Error(`SKPORT answered with a problem (${code}${got.message ? `, ${got.message}` : ""}).`);
    job.memo.delete("skport");
    if (attempt) throw again();
  }
}

/** The servers in the game file, and SKPORT's numbers for them. */
export const SERVERS: Record<string, string> = { asia: "2", "america-europe": "3" };

/** Every Endfield account that belongs to the login. */
export async function roles(job: Job): Promise<Role[]> {
  const { data } = await get<{ list?: { appCode: string; bindingList?: { roles?: Role[] }[] }[] }>(job, "/api/v1/game/player/binding");
  return (data?.list ?? []).filter((a) => a.appCode === "endfield").flatMap((a) => a.bindingList ?? []).flatMap((b) => b.roles ?? []);
}

/** The account to read, and the server it is on if that isn't the one picked here. */
export async function mine(job: Job) {
  const all = await roles(job);
  if (!all.length) throw new NeedsPerson("This SKPORT login has no Endfield account. Sign in with the one you play on.", "website");
  // The one SKPORT shows first wins where two are alike.
  const role = whichOf([...all].sort((a, b) => Number(b.isDefault ?? false) - Number(a.isDefault ?? false)), job, (r) => r.roleId, (r) => r.serverId === SERVERS[job.server], (r) => r.level);
  if (!role) throw new NeedsPerson("Every Endfield account of this SKPORT login is here already, as another account of yours. Sign in with the one that belongs here.", "website");
  const there = Object.keys(SERVERS).find((id) => SERVERS[id] === role.serverId);
  const who = { uid: role.roleId, ...(role.nickname && { name: role.nickname }), ...(Number(role.level) > 0 && { level: Number(role.level) }) };
  return { role, moved: { who, ...(there && there !== job.server && { server: there }) } as Pick<Reading, "who" | "server"> };
}

const SIGN_IN = "/web/v1/game/endfield/attendance";
/** Takes today's sign-in reward for one account. */
export async function signInToday(job: Job, role: Role): Promise<void> {
  // Today's reward is the one that can be taken. If there is none, it was taken already.
  const { data } = await get<{ calendar?: { available: boolean; done: boolean }[] }>(job, SIGN_IN, { role });
  if (!data?.calendar) throw new Error("SKPORT didn't show its sign-in page.");
  if (data.calendar.some((x) => x.available && !x.done)) await get(job, SIGN_IN, { body: {}, role });
}

/** A key to the pull history. It is asked for each time, and never kept. */
export async function historyKey(job: Job, role: Role): Promise<string> {
  const { ask } = job;
  const { token } = await grant<{ token: string }>(ask, HISTORY_PAGE, 1);
  const q = new URLSearchParams({ token, appCode: "endfield" });
  const bound = (await read(ask, { method: "GET", url: `${BINDING}/account/binding/v1/binding_list?${q}`, headers: {} })).data as { list?: { appCode?: string; bindingList?: { uid: string; roles?: Role[] }[] }[] } | undefined;
  const uid = (bound?.list ?? []).flatMap((a) => a.bindingList ?? []).find((b) => b.roles?.some((r) => r.roleId === role.roleId))?.uid;
  if (!uid) throw new Error("Gryphline doesn't know this account's history.");
  const key = (await read(ask, post(`${BINDING}/account/binding/v1/u8_token_by_uid`, { uid, token }))).data as { token?: string } | undefined;
  if (!key?.token) throw new Error("Gryphline gave no key to the headhunting history.");
  return key.token;
}

export async function history<T>(ask: Job["ask"], what: string, query: Record<string, string>): Promise<T> {
  const got = await read(ask, { method: "GET", url: `${HISTORY}/api/${what}?${new URLSearchParams({ lang: "en-us", ...query })}`, headers: {} });
  if (got.code !== 0) throw new Error(`The headhunting history answered with a problem (${got.code}${got.msg ? `, ${got.msg}` : ""}).`);
  return got.data as T;
}
