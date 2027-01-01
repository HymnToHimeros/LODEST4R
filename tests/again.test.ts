import { generateKeyPairSync, privateDecrypt, constants } from "node:crypto";
import { describe, expect, it } from "vitest";
import { NeedsPerson, type Ask, type Connection, type LoginPlan, type Puzzle } from "../app/core/connection";
import { Store, type AccountHere, type Host } from "../app/core/host";
import { enter, make, type Came } from "../app/core/sync/account";
import { Keeper, type Kept } from "../app/core/sync/keeper";
import { toText } from "../app/core/sync/locks";
import { backupText } from "../app/core/state";
import type { ConnectionDef, GamePack } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import { Logins } from "../app/ui/logins";
import { again, seal } from "../connections/hoyolab/again";
import { account as accountPart, loginFor, roles } from "../connections/hoyolab/site";
import genshinRaw from "../games/genshin/game.json";
import { accountServer } from "./account-server";

// A sign-in that gets itself a new login, and logins that travel in the account. HoYoverse, Windows and everybody in here are made up.

type Bag = Record<string, any>;
interface Saved { hosts: string[]; open: string[]; cookie: Record<string, string>; typed: boolean }

/** HoYoverse in small: who somebody is, which of their logins still count, and what it wants to know from them. */
function hoyoverse() {
  let n = 0;
  const it = {
    aid: "777", mid: "mid_one", games: ["hk4e_global", "hkrpg_global", "nap_global"],
    main: new Set<string>(), codes: new Set<string>(), keys: new Set<string>(),
    wants: [] as ("slide" | "old slide" | "mail")[], code: "246810", refuses: 0, down: false, /** It hands out a login that is no good. */ broken: false, /** What the key brings instead of an answer. */ says: 0,
    asked: [] as string[], mails: 0,
    /** Ends everything but the key, as it does after some days. */
    endAll: () => { it.main.clear(); it.codes.clear(); },
    login: () => { const l = `main${++n}`, c = `codes${n}`; if (!it.broken) { it.main.add(l); it.codes.add(c); } return { l, c }; },
    answer(a: Ask, cookie: Bag): { said: Bag; head?: Bag } {
      const path = new URL(a.url).pathname.split("/").at(-1)!, body = a.body ? (JSON.parse(a.body) as Bag) : {};
      it.asked.push(path);
      if (it.down) throw new Error("HoYoverse couldn't be reached. Are you online?");
      if (path === "appLoginByPassword") {
        if (it.refuses) return { said: { retcode: it.refuses, message: "no", data: null } };
        const proof = a.headers["x-rpc-aigis"]?.split(";"), seen = proof && (JSON.parse(atob(proof[1]!)) as Bag);
        if (it.wants[0]?.endsWith("slide")) {
          const v4 = it.wants[0] === "slide";
          if (proof?.[0] === "s1" && (v4 ? seen!.pass_token : seen!.geetest_validate) === "moved") it.wants.shift();
          else return { said: { retcode: -3101, message: "check", data: null }, head: { "x-rpc-aigis": JSON.stringify({ session_id: "s1", mmt_type: 1, data: JSON.stringify({ gt: "gt1", challenge: "ch1", new_captcha: 1, use_v4: v4, risk_type: "slide" }) }) } };
        }
        if (it.wants[0] === "mail") {
          const told = a.headers["x-rpc-verify"] ? (JSON.parse(a.headers["x-rpc-verify"]) as Bag) : undefined;
          if (told?.risk_ticket === "risk" && JSON.parse(told.verify_str).ticket === "ticket" && it.mails < 0) it.wants.shift();
          else return { said: { retcode: -3239, message: "verify", data: null }, head: { "x-rpc-verify": JSON.stringify({ risk_ticket: "risk", verify_str: JSON.stringify({ ticket: "ticket", verify_type: "email" }) }) } };
        }
        it.keys.add("key1");
        return { said: { retcode: 0, data: { token: { token: "key1", token_type: 1 }, user_info: { aid: it.aid, mid: it.mid, email: "s***e@example.com" } } } };
      }
      if (path === "createEmailCaptchaByActionTicket") { it.mails = 1; return { said: { retcode: 0 } }; }
      if (path === "verifyActionTicketPartly") { const good = body.email_captcha === it.code; if (good) it.mails = -1; return { said: { retcode: good ? 0 : -3205, message: "code" } }; }
      if (path === "getBySToken") {
        if (it.says || !it.keys.has(cookie.stoken) || cookie.mid !== it.mid) return { said: { retcode: it.says || -100, message: "over" } };
        const { l, c } = it.login();
        return { said: { retcode: 0, message: "OK", data: { tokens: [{ token_type: 2, token: l }, { token_type: 4, token: c }] } } };
      }
      if (path === "getUserGameRolesByCookie") return { said: it.main.has(cookie.ltoken_v2) ? { retcode: 0, data: { list: it.games.map((game_biz, i) => ({ game_biz, region: "os_euro", game_uid: `70000000${i}` })) } } : { retcode: -100, message: "login" } };
      if (path === "genAuthKeyByCookieToken") return { said: it.codes.has(cookie.cookie_token_v2) ? { retcode: 0, data: { authkey: "k" } } : { retcode: -100, message: "login" } };
      throw new Error(`Nobody answers ${path}.`);
    },
  };
  return it;
}

/** What Windows does with saved logins (app/shell/src/login.rs), and a person at the window. */
function windows(hoyo: ReturnType<typeof hoyoverse>, { way, person = () => true }: { way?: ReturnType<typeof accountServer>["way"]; person?: () => boolean } = {}) {
  const logins = new Map<string, Saved>(), log: string[] = [], said: string[] = [], notes = new Map<string, string>();
  const disk = { text: null as string | null, kept: null as Kept | null, key: "" };
  let open: string | null = null, looks = 0;
  const place = (all: any, path: string): { in: any; at: string } | undefined => {
    let at = all;
    const steps = path.split("/");
    for (const [i, s] of steps.entries()) {
      if (at == null) return undefined;
      if (i === steps.length - 1) return { in: at, at: s };
      const one = /^\[(\w+)=(.*)\]$/.exec(s);
      at = one ? (at as Bag[]).find((x) => String(x[one[1]!]) === one[2]) : at[s];
    }
    return undefined;
  };
  /** Asks, takes out what belongs to a login, and lets only the rest be seen. */
  const ask = (a: Ask, cookie: Bag) => {
    said.push(JSON.stringify(a));
    const { said: body, head } = hoyo.answer(a, cookie), found: Record<string, string> = {};
    for (const [name, places] of Object.entries(a.keep ?? {})) for (const p of places) { const t = place(body, p); if (t?.in?.[t.at]) { found[name] = String(t.in[t.at]); t.in[t.at] = "kept"; } }
    return { text: JSON.stringify({ ...body, ...(a.show?.length && { head: Object.fromEntries(Object.entries(head ?? {}).filter(([k]) => a.show!.includes(k))) }) }), found };
  };
  const need = (key: string) => { const l = logins.get(key); if (!l) throw new Error("There is no saved login. Sign in again."); return l; };
  const mark = (l: Saved) => `mark of ${Object.values(l.cookie).join()}`;
  const account: AccountHere | undefined = way && {
    way, keep: async (k) => { disk.kept = structuredClone(k); if (!k) disk.key = ""; }, kept: async () => structuredClone(disk.kept), note: async (of, t) => void (t === null ? notes.delete(of) : notes.set(of, t)), notes: async () => Object.fromEntries(notes),
    key: async (k) => { disk.key = k; },
    shut: async (slot) => { if (!disk.key) throw new Error("Sign in with your password once more."); const l = logins.get(slot); return l ? { text: btoa(JSON.stringify({ with: disk.key, slot, l, dust: Math.random() })), mark: mark(l) } : null; },
    open: async (slot, text) => { const x = JSON.parse(atob(text)) as { with: string; slot: string; l: Saved }; if (x.with !== disk.key || x.slot !== slot) throw new Error("That login in the account can't be opened on this PC."); logins.set(`${slot}-next`, x.l); return mark(x.l); },
    give: async (slot, site, headers) => way("/rest/v1/rpc/login_give", { slot, site, cookies: need(slot).cookie, what: ["check-in"] }, headers),
  };
  const host = {
    load: async () => ({ text: disk.text, previous: null }), save: async (t: string, base: number) => { if (disk.text && JSON.parse(disk.text).rev !== base) return false; disk.text = t; return true; }, onOtherSave: () => {},
    openLogin: async (browser: string) => { if (open) throw new Error("A window is open already."); [open, looks] = [browser, 0]; log.push(`open ${browser}`); },
    lookLogin: async (_browser: string, key: string, plan: LoginPlan) => {
      if (!open) return "closed";
      if (++looks < 3) return "waiting";
      // Nobody leaves a window open for ever.
      if (!person() || looks > 30) { open = null; return "closed"; }
      const old = logins.get(key);
      if (old && hoyo.main.has(old.cookie.ltoken_v2!)) return "same";
      const { l, c } = hoyo.login();
      const all: Record<string, string> = { ltoken_v2: l, ltuid_v2: hoyo.aid, ltmid_v2: hoyo.mid, cookie_token_v2: c, account_id_v2: hoyo.aid, account_mid_v2: hoyo.mid };
      logins.set(key, { hosts: plan.hosts, open: plan.open ?? [], typed: false, cookie: Object.fromEntries(plan.cookies[0]!.map((x) => [x, all[x]!])) });
      return "new";
    },
    closeLogin: async () => { open = null; },
    forgetLogin: async (key: string) => { if (logins.delete(key) && !/-(new|next)$/.test(key)) log.push(`forget ${key}`); },
    forgetBrowser: async (browser: string) => void log.push(`erase ${browser}`),
    ask: async (key: string, a: Ask) => { if (/-again(-next)?$/.test(key)) throw new Error("This only brings new logins."); return ask(a, need(key).cookie).text; },
    askOpen: async (hosts: string[], a: Ask) => { if (!hosts.includes(new URL(a.url).host)) throw new Error("This login may not be sent there."); return ask(a, {}).text; },
    renewing: {
      swap: async (key: string, hosts: string[], a: Ask) => { const { text, found } = ask(a, {}); if (Object.keys(found).length === Object.keys(a.keep!).length) logins.set(key, { hosts, open: [], cookie: found, typed: true }); return text; },
      renew: async (key: string, slots: [string, string[]][], by: NonNullable<LoginPlan["again"]>) => {
        const k = need(key), a = by.ask(), { text, found } = ask(a, Object.fromEntries(a.cookies!.map((c) => [c, k.cookie[c]]))), have: Record<string, string> = { ...k.cookie, ...found }, made: string[] = [];
        if (Object.keys(found).length) for (const [slot, names] of slots) {
          const old = logins.get(slot);
          if (!old || old.typed || !by.whose.cookies.some((c) => old.cookie[c] === have[by.whose.part]) || !names.every((c) => have[by.parts[c]!])) continue;
          logins.set(`${slot}-next`, { ...old, cookie: Object.fromEntries(names.map((c) => [c, have[by.parts[c]!]!])) });
          made.push(slot);
        }
        return { answer: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(text) as Bag).filter(([, v]) => typeof v !== "object"))), slots: made };
      },
      settle: async (slot: string, good: boolean, first = false) => { const next = logins.get(`${slot}-next`), goes = good && (first || logins.has(slot)); if (goes) logins.set(slot, next!); logins.delete(`${slot}-next`); return goes; },
      prove: async (browser: string, p: Puzzle): Promise<Record<string, string>> => { log.push(`check ${p.kind} in ${browser}`); return p.kind === 4 ? { captcha_id: "gt1", lot_number: "1", pass_token: "moved", gen_time: "2", captcha_output: "3", not_for_them: "x" } : { geetest_challenge: "ch1", geetest_validate: "moved", geetest_seccode: "moved|jordan" }; },
    },
    account,
  } as unknown as Host;
  return { host, logins, log, said, disk };
}

const pack = genshinRaw as unknown as GamePack;
const plans: Record<string, LoginPlan> = { one: loginFor("hk4e_global", "https://act.hoyolab.com/one", []), two: loginFor("hkrpg_global", "https://act.hoyolab.com/two", []) };
const codesOf = (g: string, biz: string) => accountPart({ biz, login: plans[g]! }, "hoyolab-codes", ["sg-hk4e-api.hoyoverse.com"]);
const ran: string[] = [];
const modules: Connection[] = Object.entries({ one: "hk4e_global", two: "hkrpg_global" }).flatMap(([g, biz]): Connection[] => [
  { id: `${g}-notes`, everyMinutes: 10, login: plans[g]!, away: "hoyolab", run: async ({ ask }) => { ran.push(`${g}-notes`); await roles(ask); return {}; } },
  { id: `${g}-codes`, everyMinutes: 60, login: codesOf(g, biz), run: async ({ ask }) => { ran.push(`${g}-codes`); if (!(await codesOf(g, biz).works(ask))) throw new NeedsPerson("It ended.", "sign in"); return {}; } },
]).concat([{ id: "one-other", everyMinutes: 10, login: { ...plans.one!, id: "port", part: "port", name: "Port", again: undefined, alone: "It changes with every use." }, run: async ({ ask }) => { await roles(ask); return {}; } }]);
const def = (id: string): ConnectionDef => ({ id, name: id, risk: "medium", uses: "", sentTo: "", couldGoWrong: "", gives: "", instead: "" });
const game = (id: string): GamePack => ({ ...pack, id, name: `Game ${id}`, shortName: undefined, connections: modules.filter((m) => m.id.startsWith(`${id}-`)).map((m) => def(m.id)) });

async function pc(hoyo = hoyoverse(), more: Parameters<typeof windows>[1] & { server?: ReturnType<typeof accountServer>; name?: string } = {}) {
  const w = windows(hoyo, { ...more, way: more.server?.way }), store = new Store(w.host);
  await store.start();
  const find = (id: string) => modules.find((m) => m.id === id);
  await store.do(...["one", "two"].map((g) => ({ do: "addPack" as const, pack: game(g), server: "europe" })));
  const connector = new Connector(store, w.host, find, async () => {}), keeper = w.host.account && new Keeper(store, w.host.account, () => undefined);
  const logins = new Logins(store, w.host, connector, keeper);
  const who = (g: string) => ({ pack: store.state.packs[g]!.pack, account: store.state.accounts.find((a) => a.packId === g)! });
  const t = {
    ...w, hoyo, store, connector, keeper, all: logins, saved: w.logins,
    on: async (...ids: string[]) => { for (const id of ids) { const { pack, account } = who(id.split("-")[0]!); await connector.turnOn(pack, account, id); } },
    off: (id: string) => { const { pack, account } = who(id.split("-")[0]!); return connector.turnOff(pack, account, id); },
    run: (id: string) => { const { pack, account } = who(id.split("-")[0]!); return connector.run(pack, account, id).then(() => "", (e: Error) => e.message); },
    trouble: (id: string) => connector.trouble.get(`${id.split("-")[0]}-main/${id}`),
    /** The one sign-in everybody here lives from. */
    get hub() { return logins.signIns().find((s) => s.plan.id === "hoyolab")!; },
    /** As the page for the account does it after a password was typed. */
    signIn: async (me: Came) => { await keeper!.come(me); await w.host.account!.key(toText(me.logins!)); await keeper!.turn(); },
    typed: (code: () => Promise<string> = async () => hoyo.code) => logins.begin(t.hub, { email: " someone@example.com ", password: "deep blue 7" }, code),
    main: (slot: string) => w.logins.get(slot)?.cookie.ltoken_v2, codes: (slot: string) => w.logins.get(slot)?.cookie.cookie_token_v2,
  };
  return t;
}
const KEY = "one-main_hoyolab-again";

describe("the way HoYoverse hands out new logins", () => {
  it("locks what was typed so that only HoYoverse can read it", () => {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 }), lock = Buffer.from(publicKey.export({ format: "jwk" }).n!, "base64url").toString("base64");
    const open = (text: string) => privateDecrypt({ key: privateKey, padding: constants.RSA_NO_PADDING }, Buffer.from(text, "base64"));
    for (const said of ["someone@example.com", "pässwörd ✓", ""]) {
      const all = open(seal(said, lock)), end = all.indexOf(0, 2);
      expect([all.length, all[0], all[1], end >= 10, all.subarray(end + 1).toString("utf8")]).toEqual([256, 0, 2, true, said]);
    }
    expect(seal("same", lock)).not.toBe(seal("same", lock));
    expect(() => seal("x".repeat(300), lock)).toThrow("too long");
  });
  it("keeps the key, and nobody sees what was typed", async () => {
    const t = await pc();
    await t.on("one-notes");
    await t.typed();
    expect(t.saved.get(KEY)).toMatchObject({ typed: true, hosts: ["sg-public-api.hoyoverse.com"], cookie: { stoken: "key1", aid: "777", mid: "mid_one" } });
    const all = [...t.said, t.disk.text].join("\n");
    for (const word of ["someone", "deep blue", "key1"]) expect(all).not.toContain(word);
    expect([...t.saved.keys()].filter((k) => /-(next|new)$/.test(k))).toEqual([]);
  });
  it.each([["slide", 4], ["old slide", 3]] as const)("lets the person do the check (%s), and goes on with what its makers said", async (kind, n) => {
    const t = await pc();
    await t.on("one-notes");
    t.hoyo.wants = [kind];
    await t.typed();
    expect(t.log).toContain(`check ${n} in one-main_hoyolab`);
    expect(t.saved.has(KEY)).toBe(true);
    expect(t.said.join()).not.toContain("not_for_them");
  });
  it("asks for the code from the mail, and once more if it was wrong", async () => {
    const t = await pc(), asked: (string | undefined)[] = [], codes = ["111111", " 246 810 "];
    await t.on("one-notes");
    t.hoyo.wants = ["slide", "mail"];
    await t.all.begin(t.hub, { email: "a@b.c", password: "x" }, async (_said, wrong) => { asked.push(wrong); return codes.shift()!; });
    expect(asked).toEqual([undefined, expect.stringContaining("wasn't the code")]);
    expect(t.saved.has(KEY)).toBe(true);
  });
  it("says in plain words why it was refused, and keeps nothing", async () => {
    const t = await pc();
    await t.on("one-notes");
    for (const [code, words] of [[-3208, "isn't right"], [-3202, "locked"], [-9999, "-9999"]] as const) {
      t.hoyo.refuses = code;
      await expect(t.typed()).rejects.toThrow(words);
    }
    expect([t.saved.has(KEY), t.store.state.logins?.again]).toEqual([false, {}]);
  });
  it("tells a key that is over from one that just got no answer", () => {
    expect([again.read('{"retcode":0}'), again.read('{"retcode":-100}')]).toEqual([true, false]);
    expect(() => again.read('{"retcode":-502,"message":"busy"}')).toThrow("busy");
    expect(() => again.read("<html>")).toThrow("maintenance");
  });
});

describe("a login that ran out", () => {
  const ready = async (...ids: string[]) => { const t = await pc(); await t.on(...(ids.length ? ids : ["one-notes", "one-codes", "two-notes", "two-codes"])); await t.typed(); t.hoyo.asked.length = ran.length = t.log.length = 0; return t; };
  it("is replaced without anybody, for every game of that sign-in at once", async () => {
    const t = await ready(), old = new Map([...t.saved].map(([k, l]) => [k, JSON.stringify(l.cookie)]));
    t.hoyo.endAll();
    expect(await t.run("one-codes")).toBe("");
    // Asked with the old one, and again with the new one. Nobody saw a window.
    expect([ran, t.log]).toEqual([["one-codes", "one-codes"], []]);
    for (const slot of ["one-main_hoyolab", "one-main_hoyolab-codes", "two-main_hoyolab", "two-main_hoyolab-codes"]) expect(JSON.stringify(t.saved.get(slot)!.cookie)).not.toBe(old.get(slot));
    expect(t.saved.get("one-main_hoyolab")!.hosts).toEqual(plans.one!.hosts);
    expect([t.trouble("one-codes"), t.store.state.logins!.again["one-main_hoyolab"]!.at > 0]).toEqual([undefined, true]);
  });
  it("is asked for once, although everything notices it at the same time", async () => {
    const t = await ready();
    t.hoyo.endAll();
    expect(await Promise.all(["one-notes", "one-codes", "two-notes", "two-codes"].map(t.run))).toEqual(["", "", "", ""]);
    expect(t.hoyo.asked.filter((x) => x === "getBySToken").length).toBe(1);
  });
  it("waits for the person as before where nobody typed anything in", async () => {
    const t = await pc();
    await t.on("one-codes");
    t.hoyo.endAll();
    expect(await t.run("one-codes")).toBe("It ended.");
    expect(t.trouble("one-codes")).toMatchObject({ signIn: true, text: expect.stringContaining("every few days") });
  });
  it("stays, and says so, when the key no longer counts", async () => {
    const t = await ready(), old = t.codes("one-main_hoyolab-codes");
    t.hoyo.endAll(); t.hoyo.keys.clear();
    await t.run("one-codes"); await t.run("one-notes");
    expect([t.codes("one-main_hoyolab-codes"), t.trouble("one-codes")?.signIn, t.hub.again]).toEqual([old, true, { at: expect.any(Number), over: true }]);
    // A dead key isn't tried again and again.
    expect(t.hoyo.asked.filter((x) => x === "getBySToken").length).toBe(1);
  });
  it("is tried again by itself when HoYoverse doesn't answer", async () => {
    const t = await ready(), answer = t.hoyo.answer;
    t.hoyo.endAll();
    t.hoyo.answer = (a, c) => { if (a.url.endsWith("getBySToken")) throw new Error("HoYoverse couldn't be reached. Are you online?"); return answer(a, c); };
    expect(await t.run("one-codes")).toContain("couldn't be reached");
    expect(t.trouble("one-codes")).toMatchObject({ signIn: false });
    t.hoyo.answer = answer;
    await t.connector.tick(Date.now() + 6 * 60_000);
    expect(t.trouble("one-codes")).toBeUndefined();
  });
  it("is never replaced by one that doesn't work", async () => {
    const t = await ready(), old = t.codes("one-main_hoyolab-codes");
    t.hoyo.endAll(); t.hoyo.broken = true;
    await t.run("one-codes");
    expect([t.codes("one-main_hoyolab-codes"), t.trouble("one-codes")?.signIn, [...t.saved.keys()].filter((k) => k.endsWith("-next"))]).toEqual([old, true, []]);
  });
  it("isn't replaced while somebody is signing in there", async () => {
    const t = await ready();
    t.hoyo.endAll();
    let seen = "";
    const look = t.host.lookLogin;
    t.host.lookLogin = async (...a) => { if (!seen) seen = await t.run("one-codes"); return look(...a); };
    await t.connector.openSite(t.hub.uses[0]!.pack, t.hub.uses[0]!.account, "one-notes");
    expect([seen, t.hoyo.asked.includes("getBySToken")]).toEqual([expect.stringContaining("signing in"), false]);
  });
});

describe("typing the login in for it", () => {
  it("brings everything back at once that had lost its login", async () => {
    const t = await pc();
    await t.on("one-notes", "one-codes", "two-codes");
    t.hoyo.endAll();
    for (const id of ["one-notes", "one-codes", "two-codes"]) await t.run(id);
    expect(t.trouble("two-codes")?.signIn).toBe(true);
    await t.typed();
    expect(["one-notes", "one-codes", "two-codes"].map(t.trouble)).toEqual([undefined, undefined, undefined]);
    expect(await t.run("two-codes")).toBe("");
  });
  it("refuses the login of somebody else, and keeps the key it had", async () => {
    const t = await pc();
    await t.on("one-notes");
    await t.typed();
    const had = t.saved.get(KEY);
    t.hoyo.aid = "888"; t.hoyo.mid = "mid_two";
    await expect(t.typed()).rejects.toThrow("another HoYoLAB account");
    expect([t.saved.get(KEY), t.saved.has(`${KEY}-next`)]).toEqual([had, false]);
  });
  it("uses the same name for this PC every time", async () => {
    const t = await pc();
    await t.on("one-notes");
    await t.typed(); await t.typed();
    const names = new Set(t.said.filter((s) => s.includes("appLoginByPassword")).map((s) => JSON.parse(s).headers["x-rpc-device_id"]));
    expect([names.size, /^[a-z0-9]{16}$/.test([...names][0])]).toEqual([1, true]);
  });
  it("can be undone, and goes with the last connection that lived from it", async () => {
    const t = await pc();
    await t.on("one-notes", "two-notes");
    await t.typed();
    await t.all.end(t.hub);
    expect([t.saved.has(KEY), t.hub.again]).toEqual([false, undefined]);
    await t.typed();
    await t.off("one-notes");
    // Another game still lives from it.
    expect(t.saved.has(KEY)).toBe(true);
    await t.off("two-notes");
    expect([...t.saved.keys(), ...Object.keys(t.store.state.logins!.again)]).toEqual([]);
  });
});

const PASSWORD = "green lamp under water";
describe("logins in the account, for a second PC", () => {
  const two = async (keep = true) => {
    const server = accountServer(), hoyo = hoyoverse(), a = await pc(hoyo, { server });
    await a.signIn(await make(server.way, "Himeros", PASSWORD));
    await a.on("one-notes", "one-codes", "one-other", "two-notes");
    await a.typed();
    if (keep) await a.all.keepAll(true);
    await a.keeper!.turn();
    const b = await pc(hoyo, { server });
    await b.signIn(await enter(server.way, "Himeros", PASSWORD));
    hoyo.asked.length = a.log.length = b.log.length = 0;
    return { server, hoyo, a, b, both: async () => { await a.keeper!.turn(); await b.keeper!.turn(); await a.keeper!.turn(); expect([a.keeper!.trouble, b.keeper!.trouble]).toEqual(["", ""]); } };
  };
  const inAccount = (t: { store: Store }) => Object.keys(t.store.state.safe ?? {}).sort();
  const ALL = ["one-main_hoyolab", "one-main_hoyolab-again", "one-main_hoyolab-codes", "two-main_hoyolab"];

  it("go there only if the person wants it, and never one that can only be on one PC", async () => {
    const { server, a, b } = await two(false);
    await a.run("one-notes");
    expect([a.store.state.safe, b.store.state.safe]).toEqual([undefined, undefined]);
    await a.all.keepAll(true);
    await a.keeper!.turn(); await b.keeper!.turn();
    expect([inAccount(a), inAccount(b), b.store.state.settings.keepLogins]).toEqual([ALL, ALL, true]);
    const all = server.heard.join("\n");
    for (const word of ["key1", "hoyolab", ...[...a.saved.values()].flatMap((l) => Object.values(l.cookie).filter((v) => v.length > 3))]) expect(all).not.toContain(word);
  });
  it("switch a connection on there without any window, and the key comes along", async () => {
    const { hoyo, a, b } = await two();
    await b.on("one-notes", "one-codes", "two-notes");
    expect(b.log.filter((l) => l.startsWith("open"))).toEqual([]);
    for (const slot of ALL) expect(b.saved.get(slot)).toEqual(a.saved.get(slot));
    expect(b.store.state.connections["two-main/two-notes"]).toMatchObject({ on: true, via: "one-main" });
    hoyo.endAll();
    expect([await b.run("two-notes"), b.hub.again?.over]).toEqual(["", undefined]);
  });
  it("come back to life there with the key, if they ran out while they waited", async () => {
    const { hoyo, b } = await two();
    hoyo.endAll();
    await b.on("one-codes");
    expect([b.log.filter((l) => l.startsWith("open")), await b.run("one-codes")]).toEqual([[], ""]);
  });
  it("leave the window to the person if nothing of it works any more", async () => {
    const { hoyo, b } = await two();
    hoyo.endAll(); hoyo.keys.clear();
    await b.on("one-codes");
    expect([b.log.filter((l) => l.startsWith("open")), await b.run("one-codes"), [...b.saved.keys()].filter((k) => k.endsWith("-next"))]).toEqual([["open one-main_hoyolab"], "", []]);
  });
  it("are of no use without the key of the same account", async () => {
    const { b } = await two();
    b.disk.key = "another key";
    await b.on("one-notes");
    expect(b.log.filter((l) => l.startsWith("open"))).toEqual(["open one-main_hoyolab"]);
  });
  it("bring the newer one of the other PC before anybody is asked for a new one", async () => {
    const { hoyo, a, b, both } = await two();
    await b.on("one-notes", "one-codes");
    hoyo.endAll();
    await a.run("one-codes"); await both();
    hoyo.asked.length = 0;
    expect([await b.run("one-codes"), await b.run("one-notes")]).toEqual(["", ""]);
    expect(hoyo.asked).not.toContain("getBySToken");
    expect(b.codes("one-main_hoyolab-codes")).toBe(a.codes("one-main_hoyolab-codes"));
  });
  it("help a PC that waits for its person, as soon as they signed in on the other one", async () => {
    const { hoyo, a, b, both } = await two();
    await b.on("one-notes");
    await a.all.end(a.hub); await both(); await b.all.end(b.hub); await both();
    hoyo.endAll();
    await b.run("one-notes"); await a.run("one-notes");
    expect([a.trouble("one-notes")?.signIn, b.trouble("one-notes")?.signIn]).toEqual([true, true]);
    await a.connector.openSite(a.hub.uses[0]!.pack, a.hub.uses[0]!.account, "one-notes"); await both();
    await b.connector.tick();
    expect([b.trouble("one-notes"), b.log.filter((l) => l.startsWith("open"))]).toEqual([undefined, []]);
  });
  it("don't wander back and forth when both PCs have one of their own", async () => {
    const { a, b, both } = await two();
    b.disk.key = "";
    await b.on("one-notes");
    b.disk.key = a.disk.key;
    await b.run("one-notes"); await both();
    const { rev } = a.store.state;
    for (let i = 0; i < 3; i++) { await a.run("one-notes"); await b.run("one-notes"); await both(); }
    expect([a.store.state.rev, a.store.state.clashes ?? []]).toEqual([rev, []]);
  });
  it("leave everywhere when the person doesn't want it any more, and what is on a PC stays", async () => {
    const { a, b, both } = await two();
    await b.on("one-notes");
    await b.all.keepAll(false); await both();
    await a.run("one-notes"); await both();
    expect([a.store.state.safe, b.store.state.safe, a.store.state.settings.keepLogins]).toEqual([undefined, undefined, false]);
    expect([await a.run("one-notes"), await b.run("one-notes")]).toEqual(["", ""]);
  });
  it("leave with the connection that is switched off", async () => {
    const { a, both, b } = await two();
    await a.off("two-notes"); await both();
    expect(inAccount(b)).toEqual(ALL.slice(0, 3));
    await a.off("one-notes"); await a.off("one-codes"); await both();
    expect(inAccount(b)).toEqual([]);
  });
  it("are in no backup, and stay when one is brought back or the account goes back a day", async () => {
    const { a, b } = await two(), text = backupText(a.store.state);
    for (const word of ["\"safe\"", "\"logins\"", "hoyolab-again"]) expect(text).not.toContain(word);
    a.store.restore(text);
    await a.store.join((s) => s);
    expect([inAccount(a), a.store.state.settings.keepLogins]).toEqual([ALL, true]);
    await a.keeper!.turn(); await b.keeper!.turn();
    expect(inAccount(b)).toEqual(ALL);
    await b.all.keepAll(false); await b.keeper!.turn();
    await b.keeper!.back("2027-01-01");
    expect([b.store.state.safe, b.store.state.settings.keepLogins]).toEqual([undefined, false]);
  });
});

describe("a copy for the daily check-in", () => {
  const one = async () => {
    const server = accountServer(), t = await pc(hoyoverse(), { server });
    await t.signIn(await make(server.way, "Himeros", PASSWORD));
    await t.on("one-notes", "one-codes", "two-notes");
    await t.typed();
    return { ...t, server, get hub() { return t.hub; }, there: () => [...server.people.values()][0]!.logins };
  };
  it("is left only for what the person chose, and is renewed with the login", async () => {
    const t = await one();
    await t.run("one-notes");
    expect(t.there().size).toBe(0);
    await t.all.leave(t.hub);
    expect([...t.there()]).toEqual([["one-main_hoyolab", expect.objectContaining({ site: "hoyolab", what: ["check-in"], cookies: t.saved.get("one-main_hoyolab")!.cookie })]]);
    t.hoyo.endAll();
    await t.run("one-notes");
    expect(t.there().get("one-main_hoyolab")!.cookies).toEqual(t.saved.get("one-main_hoyolab")!.cookie);
  });
  it("is taken back, and doesn't come again when that was done on another device", async () => {
    const t = await one();
    await t.all.leave(t.hub);
    await t.all.takeBack(t.hub.away!.slot);
    expect(t.there().size).toBe(0);
    await t.all.leave(t.hub);
    t.there().clear();
    t.hoyo.endAll();
    await t.run("one-notes"); await t.run("one-notes");
    expect([t.there().size, t.store.state.logins!.marks["one-main_hoyolab"]?.given]).toEqual([0, undefined]);
  });
  it("goes when the connection is switched off, if need be as soon as the server answers again", async () => {
    const t = await one();
    await t.all.leave(t.hub);
    t.server.away = true;
    await t.off("two-notes"); await t.off("one-notes");
    expect(t.there().size).toBe(1);
    t.server.away = false;
    await t.connector.tick();
    expect([t.there().size, t.store.state.logins!.marks["one-main_hoyolab"]]).toEqual([0, undefined]);
  });
  it("goes over to another game of the same sign-in", async () => {
    const t = await one();
    await t.all.leave(t.hub);
    await t.off("one-notes");
    expect([...t.there().keys()]).toEqual(["two-main_hoyolab"]);
    expect(t.hub.away!.slot).toBe("two-main_hoyolab");
  });
});
