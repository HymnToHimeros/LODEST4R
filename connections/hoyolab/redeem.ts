import { NeedsPerson, type Ask, type Connection } from "../../app/core/connection";
import type { Redeemed } from "../../app/core/types";
import { site as genshin } from "./genshin";
import { account, mine, PROVE_HUMAN, trouble, type Answer, type Site } from "./site";
import { site as starRail } from "./star-rail";
import { site as zenless } from "./zenless";

// Types gift codes in on the publisher's own gift website, for the account that is signed in.
// Addresses and answers follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru). What the answers mean was compared with
// hashblen/hoyo-redeem-codes-script and SkeletonTM/hoyolab-auto, read on 28 December 2026. Never tried with a real login by us.

/** The website takes one code every five seconds. */
const BETWEEN = 6500;
const SLOW = [-2016, -1048];
const SIGNED_OUT = [-1071, -100, 10001, 10103];

/** What an answer means for this one code. Nothing if it is about the login or the website instead. */
export function meaning(code: number, message = ""): Omit<Redeemed, "at"> | undefined {
  if (code === 0) return { how: "done", text: "Redeemed. The rewards are in the game's mail" };
  if ((code === -2017 || code === -2018) && !/region|platform/i.test(message)) return { how: "had", text: "This account already had it" };
  if (code === -2001) return { how: "over", text: "It has run out" };
  if (code === -2006) return { how: "over", text: "It was used up by others" };
  if (code === -2017 || code === -2018 || /region|platform/i.test(message)) return { how: "never", text: "Not for this account's server" };
  if ([-1065, -2003, -2004].includes(code)) return { how: "never", text: "The gift website doesn't know this code" };
  if (code === -2014) return { how: "later", text: "It hasn't started yet. Tried again tomorrow" };
  if (code === -2011 || code === -2021) return { how: "later", text: "The account's level is too low for it. Tried again tomorrow" };
  return undefined;
}

const redeemer = (id: string, site: Site, list: string, host: string, page: string, post: boolean): Connection => {
  const login = account(site.login, "");
  return {
    id,
    login: { ...login, part: "hoyolab-codes", hosts: ["api-os-takumi.mihoyo.com", host], open: [] },
    everyMinutes: 180,
    forCodes: true,
    needs: list,
    async run({ ask, server, pause, codes, redeemed }) {
      const todo = codes();
      // Without a new code nobody is asked anything.
      if (!todo.length) return {};
      const { role, moved } = await mine(site, ask, server);
      const headers = { origin: page, referer: `${page}/` };
      const send = async (code: string): Promise<Answer<{ gt_result?: { is_risk?: boolean } }>> => {
        const what = { uid: role.game_uid, region: role.region, lang: "en", cdkey: code.trim().toUpperCase(), game_biz: site.biz };
        const a: Ask = post
          ? { method: "POST", url: `https://${host}/common/apicdkey/api/webExchangeCdkeyRisk`, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ ...what, platform: "4", device_uuid: crypto.randomUUID(), t: Math.floor(Date.now() / 1000) }) }
          : { method: "GET", url: `https://${host}/common/apicdkey/api/webExchangeCdkey?${new URLSearchParams(what)}`, headers };
        let answer: Answer<{ gt_result?: { is_risk?: boolean } }>;
        try { answer = JSON.parse(await ask(a)); } catch (e) { throw e instanceof SyntaxError ? new Error("The gift website sent something unreadable. It may be down for maintenance.") : e; }
        if (typeof answer?.retcode !== "number") throw new Error("The gift website sent something unexpected.");
        return answer;
      };
      for (const [i, code] of todo.entries()) {
        if (i) await pause(BETWEEN);
        let got = await send(code);
        if (SLOW.includes(got.retcode)) {
          await pause(BETWEEN * 2);
          got = await send(code);
          // It wants a longer rest. What is left waits for the next time.
          if (SLOW.includes(got.retcode)) break;
        }
        if (SIGNED_OUT.includes(got.retcode)) throw new NeedsPerson("The part of your HoYoLAB login that redeems codes has run out. Sign in again.", "sign in");
        if (PROVE_HUMAN.includes(got.retcode) || got.data?.gt_result?.is_risk) throw new NeedsPerson("The gift website wants to check that you're human. Redeem one code there yourself, from the list on Today, then press Update now.", "website");
        const what = meaning(got.retcode, got.message);
        if (!what) {
          // Nobody knows this answer. The code rests until tomorrow, so it can't hold up the others for good.
          await redeemed(code, { how: "later", text: `The gift website answered with a problem (${got.retcode}). Tried again tomorrow` });
          throw trouble(got.retcode, got.message);
        }
        // Switched off in the meantime.
        if (!(await redeemed(code, what))) break;
      }
      return moved;
    },
  };
};

export default [
  redeemer("hoyolab-redeem", genshin, "genshin-codes", "public-operation-hk4e.hoyoverse.com", "https://genshin.hoyoverse.com", false),
  redeemer("star-rail-redeem", starRail, "star-rail-codes", "public-operation-hkrpg.hoyoverse.com", "https://hsr.hoyoverse.com", true),
  redeemer("zenless-redeem", zenless, "zenless-codes", "public-operation-nap.hoyoverse.com", "https://zenless.hoyoverse.com", true),
];
