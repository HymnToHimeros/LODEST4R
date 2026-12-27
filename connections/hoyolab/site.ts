import { NeedsPerson, type Ask, type LoginPlan } from "../../app/core/connection";
import { md5 } from "./md5";

// How HoYoLAB is asked. It is unofficial and can change without notice.
// Addresses and stamps follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru), read on 27 December 2026.

export const login: LoginPlan = {
  id: "hoyolab",
  name: "HoYoLAB",
  // Asks people to sign in straight away. Signed in, it is the page with the Real-Time Notes switch.
  page: "https://act.hoyolab.com/app/community-game-records-sea/index.html#/ys/set",
  hosts: ["api-os-takumi.mihoyo.com", "bbs-api-os.hoyolab.com", "sg-public-api.hoyolab.com", "sg-hk4e-api.hoyolab.com"],
  // Newer accounts get the first set, some older ones the second.
  cookies: [["ltoken_v2", "ltuid_v2", "ltmid_v2"], ["ltoken", "ltuid"]],
  works: (ask) => roles(ask).then(() => true, (e) => { if (e instanceof NeedsPerson) return false; throw e; }),
};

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
const PROVE_HUMAN = [1034, 5003, 10035, 10041];

/** Turns HoYoLAB's number codes into plain words. */
export function trouble(code: number, message = ""): Error {
  if (SIGN_IN.includes(code)) return new NeedsPerson("Your HoYoLAB login has stopped working. Sign in again.", "sign in");
  if (PROVE_HUMAN.includes(code)) return new NeedsPerson("HoYoLAB wants to check that you're human. Open HoYoLAB here, look at your Battle Chronicle, and do the check it shows.", "website");
  if (code === NOTES_OFF) return new NeedsPerson("Real-Time Notes is switched off in HoYoLAB. Open HoYoLAB here and switch it on.", "website");
  return new Error(`HoYoLAB answered with a problem (${code}${message ? `, ${message}` : ""}).`);
}

export async function get<T>(ask: (a: Ask) => Promise<string>, a: Ask, fine: number[] = [0]): Promise<Answer<T>> {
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
export const roles = async (ask: (a: Ask) => Promise<string>): Promise<Role[]> =>
  (await get<{ list?: Role[] }>(ask, { method: "GET", url: "https://api-os-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie", headers: stamped() })).data?.list ?? [];

/** Turns on HoYoLAB's own Real-Time Notes switch for a game. The warning says so beforehand. */
export const switchNotesOn = (ask: (a: Ask) => Promise<string>, game: number) =>
  get(ask, { method: "POST", url: "https://bbs-api-os.hoyolab.com/game_record/card/wapi/changeDataSwitch", headers: { ...stamped(), "content-type": "application/json" }, body: JSON.stringify({ switch_id: 3, is_public: true, game_id: game }) });
