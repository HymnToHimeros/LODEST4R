import { NeedsPerson, type Ask, type Connection, type Job, type LoginPlan, type Reading } from "../../app/core/connection";
import type { PullRecord } from "../../app/core/types";
import { md5 } from "../../app/core/md5";

// How HoYoLAB is asked. It is unofficial and can change without notice.
// Addresses and stamps follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru), read on 27 December 2026.

const works: LoginPlan["works"] = (ask) => roles(ask).then(() => true, (e) => { if (e instanceof NeedsPerson) return false; throw e; });

/** One game as HoYoLAB sees it. */
/** For parts that are nice to have. One of them missing must not cost the person the rest, but a dead login still has to be said. */
export const maybe = async <T,>(wait: Promise<{ data?: T | null }>): Promise<T | undefined> => {
  try { return (await wait).data ?? undefined; } catch (e) { if (e instanceof NeedsPerson) throw e; return undefined; }
};

/** A challenge on the checklist. Full is done and nothing is open. In between, nobody knows whether that was the goal, so nothing is said. */
export const cleared = (itemId: string, done: number, of: number): NonNullable<Reading["done"]> =>
  of > 0 && (done >= of || done <= 0) ? [{ itemId, count: done >= of ? 1 : 0 }] : [];

/** Adds up the numbers on a profile that only grow by playing. `what` says which belong together. */
export const readMarks = (stats: Record<string, unknown>, what: Record<string, RegExp>): Record<string, number> =>
  Object.fromEntries(Object.entries(what).flatMap(([sign, names]) => {
    const found = Object.entries(stats).filter(([k, n]) => names.test(k) && typeof n === "number").map(([, n]) => n as number);
    return found.length ? [[sign, found.reduce((a, b) => a + b, 0)]] : [];
  }));

export interface Site {
  /** The game's own name, for messages. */
  name: string;
  biz: string;
  /** The servers in the game file, and what HoYoLAB calls them. */
  regions: Record<string, string>;
  login: LoginPlan;
}

/** The sign-in for a game: the page to open, and the websites that may be sent the login besides the two every game needs. */
export const loginFor = (page: string, hosts: string[]): LoginPlan => ({

  id: "hoyolab",
  part: "hoyolab",
  name: "HoYoLAB",
  page,
  hosts: ["api-os-takumi.mihoyo.com", "bbs-api-os.hoyolab.com", ...hosts],
  // Newer accounts get the first set, some older ones the second.
  cookies: [["ltoken_v2", "ltuid_v2", "ltmid_v2"], ["ltoken", "ltuid"]],
  works,
});

const ACCOUNT_HOST = "api-account-os.hoyoverse.com";
/** Asks for a key to the pull history. Only the account part of the login can do that. */
const keyTo = (ask: Job["ask"], role: Role) => get<{ authkey: string }>(ask, {
  method: "POST", url: `https://${ACCOUNT_HOST}/binding/api/genAuthKeyByCookieToken`, headers: { "content-type": "application/json" },
  body: JSON.stringify({ game_uid: role.game_uid, region: role.region, game_biz: role.game_biz, auth_appid: "webview_gacha" }),
});

/**
 * The same sign-in, but with the account part: for the pull history, gift codes and Star Rail's monthly record.
 * HoYoverse ends that part after some days while the rest goes on working, so it is tried by itself.
 */
export const account = (site: Pick<Site, "biz" | "login">, part: string, hosts: string[], open: string[] = []): LoginPlan => ({
  ...site.login,
  part,
  hosts: ["api-os-takumi.mihoyo.com", ACCOUNT_HOST, ...hosts],
  open,
  cookies: [["cookie_token_v2", "account_mid_v2", "account_id_v2", "ltoken_v2", "ltuid_v2", "ltmid_v2"]],
  runsOut: "HoYoverse ends this part of the sign-in every few days. Sign in again to go on. Everything read so far stays.",
  works: async (ask) => {
    try {
      const role = (await roles(ask)).find((r) => r.game_biz === site.biz);
      // Without an account in this game there is nothing to try it on. The connection itself says so.
      if (role) await keyTo(ask, role);
      return true;
    } catch (e) { if (e instanceof NeedsPerson && e.where === "sign in") return false; throw e; }
  },
});

const SALT = "6s25p5ox5y14umn1p61aqyyvbvvl3lrt";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function stamp(now: number, random = Math.random): string {
  const t = Math.floor(now / 1000);
  const r = Array.from({ length: 6 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join("");
  return `${t},${r},${md5(`salt=${SALT}&t=${t}&r=${r}`)}`;
}

export interface Answer<T> { retcode: number; message?: string; data?: T | null }

const SIGN_IN = [-100, 10001, 10103];
export const NOTES_OFF = 10102;
const TOO_FAST = -110;
export const PROVE_HUMAN = [1034, 5003, 10035, 10041];

/** Turns HoYoLAB's number codes into plain words. */
export function trouble(code: number, message = ""): Error {
  // The history answers a key it doesn't like with the same number as a dead login.
  if (/^authkey/i.test(message)) return new Error(`The history didn't take the key HoYoLAB gave for it (${code}, ${message}). LODEST4R tries again in an hour with a new one.`);
  if (SIGN_IN.includes(code)) return new NeedsPerson("Your HoYoLAB login has stopped working. Sign in again.", "sign in");
  if (PROVE_HUMAN.includes(code)) return new NeedsPerson("HoYoLAB wants to check that you're human. Open HoYoLAB here, look at your Battle Chronicle, and do the check it shows.", "website");
  if (code === NOTES_OFF) return new NeedsPerson("Real-Time Notes is switched off in HoYoLAB. Open HoYoLAB here and switch it on.", "website");
  if (code === TOO_FAST) return new Error("HoYoLAB asked to slow down. LODEST4R tries again in an hour.");
  return new Error(`HoYoLAB answered with a problem (${code}${message ? `, ${message}` : ""}).`);
}

export async function get<T>(ask: Job["ask"], a: Ask, fine: number[] = [0]): Promise<Answer<T>> {
  const text = await ask(a);
  let answer: Answer<T>;
  try { answer = JSON.parse(text) as Answer<T>; } catch { throw new Error("HoYoLAB sent something unreadable. It may be down for maintenance."); }
  if (typeof answer?.retcode !== "number") throw new Error("HoYoLAB sent something unexpected.");
  if (!fine.includes(answer.retcode)) throw trouble(answer.retcode, answer.message);
  return answer;
}

export const stamped = (): Record<string, string> => ({
  "x-rpc-app_version": "1.5.0", "x-rpc-client_type": "5", "x-rpc-language": "en-us", "x-rpc-lang": "en-us", ds: stamp(Date.now()),
});

export interface Role { game_uid: string; region: string; game_biz: string; nickname?: string; level?: number }

/** Every game account that belongs to the login. */
export const roles = async (ask: Job["ask"]): Promise<Role[]> =>
  (await get<{ list?: Role[] }>(ask, { method: "GET", url: "https://api-os-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie", headers: stamped() })).data?.list ?? [];

/** Turns on HoYoLAB's own Real-Time Notes switch for a game. The warning says so beforehand. */
export const switchNotesOn = (ask: Job["ask"], game: number) =>
  get(ask, { method: "POST", url: "https://bbs-api-os.hoyolab.com/game_record/card/wapi/changeDataSwitch", headers: { ...stamped(), "content-type": "application/json" }, body: JSON.stringify({ switch_id: 3, is_public: true, game_id: game }) });

/** The account to read, and the server it is on if that isn't the one picked here. */
export async function mine(site: Site, ask: Job["ask"], server: string) {
  const all = (await roles(ask)).filter((r) => r.game_biz === site.biz);
  if (!all.length) throw new NeedsPerson(`This HoYoLAB login has no ${site.name} account. Sign in with the one you play on.`, "website");
  // With only one account there is nothing to choose, whatever server was picked here.
  const role = all.find((r) => r.region === site.regions[server]) ?? (all.length === 1 ? all[0] : undefined);
  if (!role) throw new Error(`You have ${site.name} accounts on several servers. Pick the right server under the game's name.`);
  const there = Object.keys(site.regions).find((id) => site.regions[id] === role.region);
  // What the account is called and which level it has comes along with every answer.
  const who = { uid: role.game_uid, ...(role.nickname && { name: role.nickname }), ...(role.level && { level: role.level }) };
  return { role, moved: { who, ...(there && there !== server && { server: there }) } as Pick<Reading, "who" | "server"> };
}

const ALREADY = -5003;

/** Presses the daily check-in button once a day. `base` and `event` are the game's own check-in page. */
export const checkInFor = (login: LoginPlan, base: string, event: string, sign: string): Connection => ({
  id: "hoyolab-check-in",
  login,
  everyMinutes: 60,
  untilDone: "check-in",
  async run({ ask }) {
    const headers = { "x-rpc-signgame": sign, referer: "https://act.hoyolab.com/" };
    const done: Reading = { done: [{ itemId: "check-in", count: 1 }] };
    const info = await get<{ is_sign: boolean }>(ask, { method: "GET", url: `${base}/info?${event}`, headers });
    if (info.data?.is_sign) return done;
    const signed = await get<{ gt_result?: { is_risk?: boolean; risk_code?: number } }>(ask, { method: "POST", url: `${base}/sign?${event}`, headers }, [0, ALREADY]);
    // It can say "fine" while holding the check-in back for a human check.
    if (signed.data?.gt_result?.is_risk) throw trouble(1034);
    return done;
  },
});

/** Reads the pull history, back to the newest pull already saved. `banners` are the publisher's own numbers. `collab` names those that are kept in a list of their own. */
export const historyFor = (id: string, site: Site, host: string, folder: string, banners: Record<string, string>, collab: string[] = []): Connection => ({
  id,
  login: account(site, "hoyolab-account", [], [host]),
  everyMinutes: 180,
  async run({ pack, server, ask, pause, newest }) {
    const { role, moved } = await mine(site, ask, server);
    const key = await keyTo(ask, role);
    if (!key.data?.authkey) throw new Error(`HoYoLAB gave no key to the ${pack.pullWords[0]} history.`);
    const offset = pack.servers.find((s) => s.id === (moved.server ?? server))?.utcOffset ?? 0;
    const pulls: Record<string, PullRecord[]> = {};
    for (const [banner, type] of Object.entries(banners)) {
      const known = newest(banner);
      const found: PullRecord[] = (pulls[banner] = []);
      let end = "0";
      // 1,000 pages are 20,000 pulls. It only stops an endless loop.
      for (let page = 0; page < 1000; page++) {
        await pause(400);
        const q = new URLSearchParams({ authkey_ver: "1", authkey: decodeURIComponent(key.data.authkey), lang: "en", game_biz: site.biz, gacha_type: type, size: "20", end_id: end });
        const list = (await get<{ list: { id: string; time: string; name: string; rank_type: string }[] }>(ask, { method: "GET", url: `https://${host}/${folder}/api/${collab.includes(banner) ? "getLdGachaLog" : "getGachaLog"}?${q}`, headers: {} })).data?.list ?? [];
        // Times are on the game server's own clock.
        for (const w of list) if (w.id !== known) found.push([w.id, Date.parse(`${w.time.replace(" ", "T")}Z`) - offset * 3_600_000, w.name, Number(w.rank_type)]);
        if (list.length < 20 || list.some((w) => w.id === known)) break;
        end = list.at(-1)!.id;
      }
    }
    return { pulls, ...moved };
  },
});
