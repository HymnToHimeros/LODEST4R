import type { Again, Ask, LoginPlan, Person, Puzzle } from "../../app/core/connection";
import { md5 } from "../../app/core/md5";

// How HoYoLAB signs itself back in. The person types their login in once, HoYoverse gives a key for it, and the key brings a new login whenever the old one has run out.
// It is the way HoYoLAB's own phone app signs in. Nobody published it officially, so it can break with any update.
// Addresses, stamps and steps follow genshin.py 1.7.32 (MIT, Copyright (c) 2021 sadru), read on 1 January 2027.

const HOST = "sg-public-api.hoyoverse.com", ROOT = `https://${HOST}/account`;
const APP = { "x-rpc-app_id": "c9oqaq3s3gu8", "x-rpc-client_type": "2", "content-type": "application/json" };
const PHONE = { ...APP, "x-rpc-aigis_v4": "true", "x-rpc-app_version": "4.8.0", "x-rpc-sdk_version": "2.2.0" };
/** These belong to the phone app and are the same for everybody. */
const SALT = "IZPgfb0dRPtBeLuFkdDznSZ6f4wWt6y2";
const LOCK = "4PMS2JVMwBsOIrYWRluYwEiFZL7Aphtm9z5Eu/anzJ09nB00uhW+ScrDWFECPwpQto/GlOJYCUwVM/raQpAj/xvcjK5tNVzzK94mhk+j9RiQ+aWHaTXmOgurhxSp3YbwlRDvOgcq5yPiTz0+kSeKZJcGeJ95bvJ+hJ/UMP0Zx2qB5PElZmiKvfiNqVUk8A8oxLJdBB5eCpqWV6CUqDKQKSQP4sM0mZvQ1Sr4UcACVcYgYnCbTZMWhJTWkrNXqI8TMomekgny3y+d6NX/cFa66jozFIF4HCX5aW8bp8C8vq2tFvFbleQ/Q3CU56EWWKMrOcpmFtRmC18s9biZBVR/8Q==";

const big = (b: Uint8Array) => b.reduce((n, x) => (n << 8n) | BigInt(x), 0n);
/** Locks a text so that only HoYoverse can read it (RSA, PKCS#1 v1.5). `lock` is their public key. */
export function seal(text: string, lock = LOCK): string {
  const n = Uint8Array.from(atob(lock), (c) => c.charCodeAt(0)), said = new TextEncoder().encode(text);
  if (said.length > n.length - 11) throw new Error("That is too long for a login.");
  const all = new Uint8Array(n.length), dust = crypto.getRandomValues(new Uint8Array(n.length));
  // Nothing of the filling may be zero, because a zero says where the text begins.
  for (let i = 2; i < n.length - said.length - 1; i++) all[i] = (dust[i]! % 255) + 1;
  all[1] = 2;
  all.set(said, n.length - said.length);
  const mod = big(n);
  let base = big(all), out = base;
  // To the power of 65537, which is sixteen times squared and once more.
  for (let i = 0; i < 16; i++) base = (base * base) % mod;
  out = (out * base) % mod;
  return btoa(out.toString(16).padStart(n.length * 2, "0").replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))));
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** The phone app's stamp. With a body it covers that too. */
export function stampOf(body?: string, now = Date.now()): string {
  const t = Math.floor(now / 1000), r = Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join("");
  return `${t},${r},${md5(`salt=${SALT}&t=${t}&r=${r}${body === undefined ? "" : `&b=${body}&q=`}`)}`;
}

interface Said { retcode: number; message?: string; head?: Record<string, string> }
const HUMAN = -3101, MAIL = -3239, WRONG_CODE = -3205, OVER = [-100, 10001];
const REFUSALS: Record<number, string> = {
  [-3004]: "The email or the password isn't right.", [-3208]: "The email or the password isn't right.",
  [-3203]: "HoYoverse knows no account with that email or name.",
  [-3202]: "HoYoverse has locked this account for now, after too many wrong tries. Wait a while, or ask for a new password there.",
  [-3206]: "HoYoverse has sent too many codes today. Try again tomorrow.",
  [-3102]: "HoYoverse didn't accept the check. Try once more.",
  [-3006]: "HoYoverse asked to slow down. Try again in a few minutes.",
};
const refusal = ({ retcode, message }: Said) => new Error(REFUSALS[retcode] ?? `HoYoverse said no (${retcode}${message ? `, ${message}` : ""}). Your login wasn't kept.`);
function readSaid(text: string): Said {
  let got: Said;
  try { got = JSON.parse(text) as Said; } catch { throw new Error("HoYoverse sent something unreadable. It may be down for maintenance."); }
  if (typeof got?.retcode !== "number") throw new Error("HoYoverse sent something unexpected.");
  return got;
}

/** The check that came with an answer, and what it is called over there. */
function checkIn({ head }: Said): { session: string; puzzle: Puzzle } {
  const { session_id: session, data } = JSON.parse(head?.["x-rpc-aigis"] ?? "{}") as { session_id?: string; data?: unknown };
  const d = (typeof data === "string" ? JSON.parse(data) : data) as Record<string, unknown> | undefined;
  if (!session || !d?.gt) throw new Error("HoYoverse wants to check that you are human, in a way LODEST4R can't show. Sign in on HoYoLAB's own page instead.");
  return { session, puzzle: d.use_v4
    ? { kind: 4, options: { captchaId: d.gt, riskType: d.risk_type, userInfo: JSON.stringify({ session_id: session }), apiServers: ["gcaptcha4.captchami.com"] } }
    : { kind: 3, options: { gt: d.gt, challenge: d.challenge, new_captcha: d.new_captcha, api_server: "api-na.geetest.com", https: true } } };
}
const PROOF = ["captcha_id", "lot_number", "pass_token", "gen_time", "captcha_output", "geetest_challenge", "geetest_validate", "geetest_seccode"];

/** Asks, and shows the person a check where HoYoverse wants one first. */
async function asked(ask: (more: Record<string, string>) => Promise<string>, prove: Person["prove"]): Promise<Said> {
  let got = readSaid(await ask({}));
  for (let tries = 0; got.retcode === HUMAN && tries < 3; tries++) {
    const { session, puzzle } = checkIn(got), said = await prove(puzzle);
    got = readSaid(await ask({ "x-rpc-aigis": `${session};${btoa(JSON.stringify(Object.fromEntries(PROOF.flatMap((k) => (said[k] === undefined ? [] : [[k, said[k]]])))))}` }));
  }
  return got;
}

const post = (path: string, headers: Record<string, string>, what: object): Ask => ({ method: "POST", url: `${ROOT}/${path}`, headers, body: JSON.stringify(what) });

export const again: Again = {
  fields: [{ name: "email", label: "Email or user name of your HoYoverse account" }, { name: "password", label: "Password", secret: true }],
  why: "HoYoverse ends part of this sign-in every few days. Type your login in once, and LODEST4R gets a new one by itself whenever that happens.",
  keeps: "Your password goes to HoYoverse once, locked so that only they can read it, and is never saved. A key they give for it is kept, encrypted on this computer.",
  wrong: "It is the way HoYoLAB's phone app signs in, not an official way in for others, so it can break, and HoYoverse could object to it. Whoever stole that key from this computer could use your HoYoverse account until you change your password there.",
  hint: "You sign in with Google, Apple or the like? Then set a password in your HoYoverse account first.",
  hosts: [HOST],
  async begin({ email = "", password = "" }, { device, key, open, prove, code }) {
    const enter = (verified: Record<string, string>) => asked((more) => {
      const a = post("ma-passport/api/appLoginByPassword", PHONE, { account: seal(email.trim()), password: seal(password) });
      // Without the same name for this PC every time, they ask for a code by mail again and again.
      return key({ ...a, headers: { ...a.headers, "x-rpc-device_id": device, ds: stampOf(a.body), ...verified, ...more }, show: ["x-rpc-aigis", "x-rpc-verify"], keep: { stoken: ["data/token/token"], mid: ["data/user_info/mid"], aid: ["data/user_info/aid"] } });
    }, prove);
    let got = await enter({});
    if (got.retcode === MAIL) {
      const { risk_ticket, verify_str } = JSON.parse(got.head?.["x-rpc-verify"] ?? "{}") as { risk_ticket?: string; verify_str?: unknown };
      const { ticket, verify_type } = ((typeof verify_str === "string" ? JSON.parse(verify_str) : verify_str) ?? {}) as { ticket?: string; verify_type?: string };
      if (!ticket) throw refusal(got);
      const what = { action_type: "verify_for_component", action_ticket: ticket };
      const sent = await asked((more) => open({ ...post("ma-verifier/api/createEmailCaptchaByActionTicket", { ...APP, ...more }, what), show: ["x-rpc-aigis"] }), prove);
      if (sent.retcode !== 0) throw refusal(sent);
      for (let wrong: string | undefined; ;) {
        const typed = (await code("HoYoverse sent a code to your email, because it doesn't know this computer yet.", wrong)).replace(/\s/g, "");
        const said = readSaid(await open(post("ma-verifier/api/verifyActionTicketPartly", APP, { ...what, email_captcha: typed, verify_method: 2 })));
        if (said.retcode === 0) break;
        if (said.retcode !== WRONG_CODE) throw refusal(said);
        wrong = "That wasn't the code. Look at the newest mail.";
      }
      got = await enter({ "x-rpc-verify": JSON.stringify({ risk_ticket, verify_str: JSON.stringify({ ticket, verify_type }) }) });
    }
    if (got.retcode !== 0) throw refusal(got);
  },
  ask: () => ({
    ...post("ma-passport/token/getBySToken", { "x-rpc-app_id": APP["x-rpc-app_id"], "content-type": APP["content-type"], ds: stampOf() }, { dst_token_types: [2, 4] }),
    cookies: ["stoken", "mid"], keep: { ltoken: ["data/tokens/[token_type=2]/token"], cookie: ["data/tokens/[token_type=4]/token"] },
  }),
  parts: { ltoken_v2: "ltoken", ltuid_v2: "aid", ltmid_v2: "mid", cookie_token_v2: "cookie", account_id_v2: "aid", account_mid_v2: "mid" },
  whose: { cookies: ["ltuid_v2", "ltuid", "account_id_v2"], part: "aid" },
  read(answer) {
    const { retcode, message } = readSaid(answer);
    if (retcode === 0) return true;
    if (OVER.includes(retcode)) return false;
    throw new Error(`HoYoverse gave no new login (${retcode}${message ? `, ${message}` : ""}).`);
  },
} satisfies LoginPlan["again"];
