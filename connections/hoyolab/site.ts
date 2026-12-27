import { NeedsPerson, type Ask, type LoginPlan } from "../../app/core/connection";
import { md5 } from "./md5";

// How HoYoLAB is asked. It is unofficial and can change without notice.
// Addresses and stamps follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru), read on 27 December 2026.

export const login: LoginPlan = {
  id: "hoyolab",
  page: "https://www.hoyolab.com/home",
  hosts: ["api-os-takumi.mihoyo.com", "sg-public-api.hoyolab.com", "sg-hk4e-api.hoyolab.com"],
  cookies: ["ltoken_v2", "ltuid_v2", "ltmid_v2"],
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
const PROVE_HUMAN = [1034, 5003, 10035, 10041];

/** Turns HoYoLAB's number codes into plain words. */
export function trouble(code: number, message = ""): Error {
  if (SIGN_IN.includes(code)) return new NeedsPerson("HoYoLAB wants you to sign in again. Turn this off and on again to do that.");
  if (PROVE_HUMAN.includes(code)) return new NeedsPerson("HoYoLAB wants to check that you're human. Open HoYoLAB yourself, do the check there, then try again.");
  if (code === 10102) return new NeedsPerson("HoYoLAB isn't sharing this. Switch on Real-Time Notes in HoYoLAB's Battle Chronicle settings, then try again.");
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
