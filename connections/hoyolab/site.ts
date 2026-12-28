import { NeedsPerson, type Ask, type Connection, type Job, type LoginPlan, type Reading } from "../../app/core/connection";
import { md5 } from "./md5";

// How HoYoLAB is asked. It is unofficial and can change without notice.
// Addresses and stamps follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru), read on 27 December 2026.

const works: LoginPlan["works"] = (ask) => roles(ask).then(() => true, (e) => { if (e instanceof NeedsPerson) return false; throw e; });

/** One game as HoYoLAB sees it. */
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

/** The same sign-in, but with the part that lets HoYoLAB hand out a key to the pull history. */
export const account = (login: LoginPlan, history: string): LoginPlan => ({
  ...login,
  part: "hoyolab-account",
  hosts: ["api-os-takumi.mihoyo.com", "api-account-os.hoyoverse.com"],
  open: [history],
  cookies: [["cookie_token_v2", "account_mid_v2", "account_id_v2", "ltoken_v2", "ltuid_v2", "ltmid_v2"]],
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
const PROVE_HUMAN = [1034, 5003, 10035, 10041];

/** Turns HoYoLAB's number codes into plain words. */
export function trouble(code: number, message = ""): Error {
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

export interface Role { game_uid: string; region: string; game_biz: string }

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
  return { role, moved: there && there !== server ? { server: there } : {} };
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
