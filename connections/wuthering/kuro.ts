import { NeedsPerson, type Ask, type Job, type LoginPlan } from "../../app/core/connection";

// How Kuro Games' own launcher signs in and reads an account. Nobody has published this officially, so it can break with any update.
// The facts come from the notes of WebsiteValdi (github.com/Valdi1111/WebsiteValdi), read on 28 December 2026. None of its code is used here.
// The numbers below belong to the launcher and are the same for everybody. They are no secret of the person's.

const SIGN_IN = "sdkapi.kurogame-service.com";
const LAUNCHER = "pc-launcher-sdk-api.kurogame.net";
const PROGRAM = { client_id: "7rxmydkibzzsf12om5asjnoo", projectId: "G153", redirect_uri: "1", deviceNum: "{{cookie:DEVICE}}" };
const KEY = "32gh5r0p35ullmxrzzwk40ly";
const SEAL: Ask["seal"] = { field: "sign", end: KEY, swap: [[1, 13], [5, 17], [7, 23]] };

const form = (path: string, fields: Record<string, string>, keep: Record<string, string[]>, seal = true): Ask =>
  ({ method: "POST", url: `https://${SIGN_IN}/sdkcom/v2/${path}`, headers: {}, form: { ...PROGRAM, ...fields }, keep, ...(seal && { seal: SEAL }) });
const AUTO = ["autoToken", "auto_token"];

/** The launcher sends a password written another way, with the halves of every four letters changed over. That hides nothing. The connection itself is what is encrypted. */
export const rewrite = (password: string) => btoa(String.fromCharCode(...new TextEncoder().encode(password))).replace(/(..)(..)/g, "$2$1");

const HUMAN = 41000, MAINTENANCE = 999;
/** What Kuro says about a question. Its own words never go further, because they could hold part of what was sent. */
function code(answer: string): number {
  let got: { codes?: number | string; code?: unknown };
  try { got = JSON.parse(answer); } catch { throw new Error("Kuro sent something unreadable. It may be down for maintenance."); }
  const n = Number(got.codes ?? 0);
  if (n === MAINTENANCE) throw new Error("Kuro is down for maintenance.");
  return n;
}

const pass = form("auth/getToken.lg", { client_secret: KEY, code: "{{cookie:CODE}}", grant_type: "authorization_code", productId: "A1725" }, { ACCESS: ["access_token"] });
const ticket = form("user/oauth/code/generate.lg", { client_secret: KEY, access_token: "{{cookie:ACCESS}}", productId: "A1725", scope: "launcher" }, { TICKET: ["oauthCode"] }, false);
// The old login stops working the moment this is asked. The shell saves the new one before anything else happens.
const renew = form("login/auto.lg", { token: "{{cookie:AUTO}}", productId: "A1730", response_type: "code", sdkVersion: "2.6.1", channelId: "171" }, { AUTO, CODE: ["code"] });

export const login: LoginPlan = {
  id: "kuro",
  part: "kuro",
  name: "Kuro Games",
  page: "",
  hosts: [SIGN_IN, LAUNCHER],
  cookies: [],
  alone: "It renews itself whenever it is used, so it can only be on one computer.",
  typed: {
    fields: [{ name: "email", label: "Email of your game account" }, { name: "password", label: "Password", secret: true }],
    ask: ({ email = "", password = "" }) => ({
      start: { DEVICE: crypto.randomUUID().toUpperCase() },
      typed: { email: email.trim(), password: rewrite(password) },
      ask: form("login/emailPwd.lg", {
        __e__: "1", email: "{{typed:email}}", password: "{{typed:password}}", platform: "PC", productId: "A1730", productKey: "5c063821193f41e09f1c4fdd7567dda3",
        response_type: "code", sdkVersion: "2.6.1", channelId: "240",
      }, { AUTO, CODE: ["code"] }),
    }),
    read(answer) {
      const n = code(answer);
      if (n === HUMAN) throw new Error("Kuro wants to check that you are human, and LODEST4R can't show that check. Leave this off for now and type your Waveplates in.");
      if (n !== 0) throw new Error(`Kuro refused the login (${n}). Check the email and the password. An account that only uses Google, Apple, Steam or PlayStation doesn't work here.`);
    },
  },
  works: async (ask) => code(await ask(pass)) === 0 && code(await ask(ticket)) === 0,
  once: {
    does: "Kuro Games has no page to sign in on, so LODEST4R asks for the email and password of your game account. They go to Kuro Games once and are never saved. Only the key that comes back is, encrypted on this computer.",
    wrong: "This is the riskiest one. It signs in the way the game's launcher does, which Kuro Games never allowed, and in the worst case your account could be banned. An account that only uses Google, Apple, Steam or PlayStation doesn't work. You can leave it out: your Waveplates then come off the game's screen.",
  },
};

const again = () => new NeedsPerson("Your Kuro login has stopped working. Sign in again.", "sign in");

/** A fresh ticket for the launcher's questions. The pass behind it lasts about three days, and then it is renewed once. */
async function enter({ ask }: Job) {
  if (code(await ask(ticket)) === 0) return;
  const n = code(await ask(renew));
  // These two are Kuro's words for a login that is over. Anything else may pass by itself.
  if (n === 20000 || n === -3) throw again();
  if (n !== 0) throw new Error(`Kuro didn't renew the login (${n}). If this stays, sign in again.`);
  if (code(await ask(pass)) !== 0 || code(await ask(ticket)) !== 0) throw new Error("Kuro didn't take the renewed login. It is tried again later.");
}

const NOT_READY = 1005;
async function launcher(job: Job, what: string, body: object): Promise<Record<string, unknown>> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const got = open(await job.ask({ method: "POST", url: `https://${LAUNCHER}/game/${what}`, headers: { "content-type": "application/json" }, body: JSON.stringify({ oauthCode: "{{cookie:TICKET}}", ...body }) }));
    if (!got) throw new Error("Kuro sent something unreadable. It may be down for maintenance.");
    if (got.code === NOT_READY) { await job.pause(1000); continue; }
    const data = open(got.data);
    if (!data) throw new Error(`Kuro sent nothing about your account (${Number(got.code)}).`);
    return data;
  }
  throw new Error("Kuro is still getting your numbers ready. It is tried again later.");
}
/** Parts of the answer are sometimes text that has to be read once more. */
const open = (x: unknown): Record<string, unknown> | undefined => {
  if (typeof x === "string") { try { x = JSON.parse(x); } catch { return undefined; } }
  return typeof x === "object" && x !== null ? (x as Record<string, unknown>) : undefined;
};

/** The servers in the game file, and Kuro's names for them. */
const SERVERS: Record<string, string> = { america: "America", europe: "Europe", asia: "Asia", hmt: "HMT", sea: "SEA" };

/** The numbers of the account whose UID stands here, of the one on the server picked here, or of the only one there is. */
export async function base(job: Job): Promise<{ base: Record<string, unknown>; server?: string }> {
  await enter(job);
  const all = Object.entries(await launcher(job, "queryPlayerInfo", {})).flatMap(([region, x]) => { const id = open(x)?.roleId; return id ? [{ region, id: Number(id) }] : []; });
  if (!all.length) throw new NeedsPerson("This Kuro login has no Wuthering Waves account. Sign in with the one you play on.", "sign in");
  const mine = all.find((r) => String(r.id) === job.uid?.trim()) ?? all.find((r) => r.region === SERVERS[job.server]) ?? (all.length === 1 ? all[0] : undefined);
  if (!mine) throw new Error("You have accounts on several servers. Pick the right server under the game's name.");
  const got = open(open((await launcher(job, "queryRole", { playerId: mine.id, region: mine.region }))[mine.region])?.Base);
  if (!got) throw new Error("Kuro sent no Waveplates.");
  const there = Object.keys(SERVERS).find((id) => SERVERS[id] === mine.region);
  return { base: got, ...(there && there !== job.server && { server: there }) };
}
