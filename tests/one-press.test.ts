import { describe, expect, it } from "vitest";
import { sharesIn, staminaIn, STRANGER, surely, uidIn, type Word } from "../app/core/panel";
import { LinkOver, NeedsPerson, type Ask, type Connection, type LoginPlan } from "../app/core/connection";
import { Store, type Host, type TopSeen } from "../app/core/host";
import type { ConnectionDef, GamePack, Risk } from "../app/core/types";
import { Connector, type Choice } from "../app/ui/connections";
import { Everything, type Who } from "../app/ui/everything";
import hoyolab from "../connections/hoyolab";
import { mine, type Role } from "../connections/hoyolab/site";
import { site as genshinSite } from "../connections/hoyolab/genshin";
import genshinRaw from "../games/genshin/game.json";
import silverRaw from "../games/silver-palace/game.json";
import endfieldRaw from "../games/endfield/game.json";

// Everything here is made up: the games, the websites, and who signs in there.

const genshin = genshinRaw as unknown as GamePack;
/** A pretend website. One sign-in on "Hub" serves several games, and its part for codes runs out while the rest goes on. */
const plan = (id: string, game: string, more: Partial<LoginPlan> = {}): LoginPlan => ({
  id, part: id, name: { hub: "Hub", port: "Port", form: "Form" }[id]!, page: `https://${id}.example/${game}`, hosts: [`${id}.example`], cookies: [["base"]], once: { does: "Reads.", wrong: "Breaks." },
  works: async (ask) => (await ask({ method: "GET", url: `https://${id}.example/works`, headers: {} })) === "yes",
  ...(id === "hub" && { whose: async (ask) => (JSON.parse(await ask({ method: "GET", url: "https://hub.example/whose", headers: {} })) as string[]).filter((u) => u.startsWith(game)).map((uid) => ({ uid, name: `Nick ${uid}`, level: Number(uid.at(-1)) * 10 })) }), ...more,
});
const codes = (game: string) => plan("hub", game, { part: "hub-codes", cookies: [["base", "codes"]], runsOut: "Hub ends this part every few days.", works: async (ask) => (await ask({ method: "GET", url: "https://hub.example/codes", headers: {} })) === "yes" });
const order: string[] = [];
const run = (id: string, whose?: LoginPlan["whose"]): Connection["run"] => async ({ ask, memo }) => {
  order.push(id);
  if ((await ask({ method: "GET", url: `https://x.example/${id}`, headers: {} })) === "over") throw new NeedsPerson("It ended.", "sign in");
  memo.set("ran", "yes");
  return whose ? { who: (await whose(ask))[0]! } : {};
};
const modules: Connection[] = ["one", "two"].flatMap((g): Connection[] => [
  { id: `${g}-notes`, everyMinutes: 10, login: plan("hub", g), run: run(`${g}-notes`, plan("hub", g).whose) },
  { id: `${g}-codes`, everyMinutes: 60, login: codes(g), needs: `${g}-list`, forCodes: true, run: run(`${g}-codes`) },
  { id: `${g}-list`, everyMinutes: 60, open: ["x.example"], run: run(`${g}-list`) },
  { id: `${g}-profile`, everyMinutes: 60, open: ["x.example"], needsUid: true, run: run(`${g}-profile`) },
  { id: `${g}-history`, everyMinutes: Infinity, trail: g, open: ["x.example"], readFile: async (text) => { if (text === "over") throw new LinkOver("It ran out."); return {}; } },
  { id: `${g}-ears`, everyMinutes: Infinity, helper: g, readFile: () => ({}) },
  { id: `${g}-file`, everyMinutes: Infinity, readFile: () => ({}) },
  { id: `${g}-screen`, everyMinutes: Infinity, screen: true },
]).concat([
  { id: "three-notes", everyMinutes: 10, login: plan("port", "three"), run: run("three-notes") },
  { id: "four-live", everyMinutes: 10, login: plan("form", "four", { page: "", typed: { fields: [{ name: "email", label: "Email" }, { name: "password", label: "Password", secret: true }], ask: (typed) => ({ ask: { method: "POST", url: "https://form.example", headers: {} }, typed, start: {} }), read: (answer) => { if (answer !== "fine") throw new Error("Wrong password."); } } }), run: run("four-live") },
]);
const def = (id: string, risk: Risk): ConnectionDef => ({ id, name: id, risk, uses: "", sentTo: "", couldGoWrong: "", gives: "", instead: "" });
const game = (id: string): GamePack => ({
  ...genshin, id, name: `Game ${id}`, shortName: undefined, windowTitles: [`Window ${id}`],
  connections: modules.filter((m) => m.id.startsWith(`${id}-`)).map((m) => def(m.id, m.login?.typed || m.helper ? "high" : m.login || m.trail ? "medium" : "low")),
});

interface User { uids: string[] }
const USERS: Record<string, User> = { me: { uids: ["one1", "two1"] }, other: { uids: ["two2"] }, nobody: { uids: [] }, both: { uids: ["one1", "one3"] }, /** Signed in long ago. */ gone: { uids: [] } };

/** A pretend Windows side: browsers that remember who is signed in, saved logins, and a person at the window. */
async function setup(games: string[], { person = () => "me" as string | null, slow = 0, history = "link", windows = true, stuck = false, choose = (c) => c.lends?.[0]!.holder ?? null } = {} as { /** What the person says when they are asked whose sign-in it is. Without anything said they have one account for everything. */ choose?: (c: Choice) => string | null; person?: (site: string, time: number) => string | null; /** How many looks the part for codes comes later. */ slow?: number; history?: string; windows?: boolean; /** The browser doesn't let go of its files. */ stuck?: boolean }) {
  let text: string | null = null, allowed: "yes" | "no" = "no", times = 0;
  const log: string[] = [], asked: string[] = [];
  const browsers = new Map<string, { user: string; codes: boolean; since: number }>(), logins = new Map<string, { user: string; codes: boolean }>();
  let open: { browser: string; looks: number } | null = null, top: (t: TopSeen) => void = () => {}, blind: (why: string) => void = () => {};
  const belongs = (browser: string, key: string) => { const site = browser.split("_")[1]!, part = key.split("_")[1]!; return part === site || part.startsWith(`${site}-`); };
  const host: Host = {
    savePicture: async () => "own:x.png", dropPicture: async () => {}, copy: async () => {}, openPage: async () => {}, load: async () => ({ text, previous: null }), save: async (t) => { text = t; return true; }, onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {}, remind: async () => {}, setLink: async () => {}, kept: async () => "",
    openLogin: async (browser) => { if (open) throw new Error("A window is open already."); open = { browser, looks: 0 }; log.push(`open ${browser}`); },
    lookLogin: async (browser, key, p) => {
      if (!open) return "closed";
      if (open.browser !== browser || !belongs(browser, key)) throw new Error("That login doesn't belong to this window.");
      // Nobody leaves a window open for ever.
      if (++open.looks > 40) { open = null; return "closed"; }
      let who = browsers.get(browser);
      if (!who) {
        if (open.looks < 5) return "waiting";
        const user = person(p.id, ++times);
        if (!user) { open = null; return "closed"; }
        browsers.set(browser, who = { user, codes: true, since: open.looks });
      }
      if (p.cookies[0]!.includes("codes") && open.looks - who.since < slow) return "waiting";
      const old = logins.get(key);
      logins.set(key, { user: who.user, codes: who.codes });
      return old && old.user === who.user && old.codes === who.codes ? "same" : "new";
    },
    closeLogin: async () => { if (open) log.push("close"); open = null; },
    forgetLogin: async (key) => { logins.delete(key); if (!key.endsWith("-new")) log.push(`forget ${key}`); },
    forgetBrowser: async (browser) => { if (stuck) throw new Error("Some of its files are still in use."); browsers.delete(browser); log.push(`erase ${browser}`); },
    signIn: async (key, _plan, typed) => { if (typed.password !== "right") return "no"; logins.set(key, { user: "me", codes: true }); return "fine"; },
    ask: async (key, a: Ask) => {
      const login = logins.get(key);
      asked.push(`${key} ${a.url.split("/").at(-1)}`);
      if (!login) throw new Error("There is no login. Sign in again.");
      if (a.url.endsWith("/works")) return login.user === "gone" ? "no" : "yes";
      if (a.url.endsWith("/whose")) return JSON.stringify(USERS[login.user]!.uids);
      if (a.url.endsWith("/codes") || a.url.endsWith("-codes")) return login.codes ? "yes" : "over";
      return "yes";
    },
    askOpen: async (_hosts, a) => { asked.push(a.url.split("/").at(-1)!); return "yes"; },
    findHistory: async () => { log.push("look for a link"); if (history === "none") throw new Error("No history was opened yet."); return history; },
    startHelper: async () => {}, stopHelper: async () => {}, lookHelper: async () => ({ state: "off", text: "", files: 0 }),
    helperAllowed: async () => allowed, allowHelper: async (on) => { log.push(`windows asks ${on}`); if (!windows) throw new Error("Windows said no."); allowed = on ? "yes" : "no"; },
    watchTop: async (titles) => void log.push(`watch ${titles.join(", ") || "nothing"}`), onTop: (cb, failed) => { [top, blind] = [cb, failed]; },
  };
  const store = new Store(host);
  await store.start();
  const packs = games.map(game);
  await store.do(...packs.map((pack) => ({ do: "addPack" as const, pack, server: "europe" })));
  const connector = new Connector(store, host, (x) => modules.find((m) => m.id === x), async () => {});
  const all = new Everything(connector, store, host), choices: Choice[] = [];
  store.subscribe(() => { const c = connector.choice; if (c && !choices.includes(c)) { choices.push(c); queueMicrotask(() => connector.choose(choose(c))); } });
  const who = (): Who[] => packs.map((pack) => ({ pack, account: store.state.accounts.find((a) => a.packId === pack.id)! }));
  const on = () => Object.keys(store.state.connections).map((k) => k.split("/")[1]!);
  const stands = () => Object.fromEntries(who().flatMap((w) => w.pack.connections.map((d) => { const s = all.stand({ ...w, def: d }); return [d.id, s.fix ? `${s.at}: ${s.fix}` : s.at]; })));
  order.length = 0;
  return { choices, store, connector, all, who, on, stands, log, asked, browsers, logins, seen: (t: TopSeen) => top(t), blind: (why: string) => blind(why), press: (...without: string[]) => all.start(all.ways(who()).filter((g) => !without.includes(g.id))) };
}
/** Waits until the person is asked for something. */
const until = async (ok: () => unknown) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 1)); expect(ok()).toBeTruthy(); };

describe("one press on everything", () => {
  it("sorts what is off by what it asks of the person", async () => {
    const t = await setup(["one", "three", "four"]);
    expect(t.all.ways(t.who()).map((g) => [g.id, g.way, g.risk, g.parts.length])).toEqual([["hub", "site", "medium", 2], ["port", "site", "medium", 1], ["history", "history", "medium", 1], ["screen", "screen", "low", 1], ["open", "open", "low", 3], ["form", "typed", "high", 1], ["listen", "listen", "high", 1]]);
    expect(t.on()).toEqual([]);
  });
  it("needs one sign-in for games that the person plays with the same account, and keeps a login for each", async () => {
    const t = await setup(["one", "two"]);
    expect(await t.press()).toBe(16);
    expect(t.log.filter((l) => /^(open|close|erase|forget)/.test(l))).toEqual(["erase one-main_hub", "open one-main_hub", "close", "open one-main_hub", "close"]);
    expect(t.choices).toMatchObject([{ site: "Hub", pack: { id: "two" }, lends: [{ holder: "one-main", who: { uid: "two1", name: "Nick two1", level: 10 } }] }]);
    expect([...t.logins.keys()].sort()).toEqual(["one-main_hub", "one-main_hub-codes", "two-main_hub", "two-main_hub-codes"]);
    expect(t.store.state.connections["two-main/two-notes"]).toMatchObject({ on: true, via: "one-main", agreed: true });
    expect(t.store.state.connections["one-main/one-notes"]).not.toHaveProperty("via");
    expect(new Set(Object.values(t.stands()))).toEqual(new Set(["good"]));
    expect([t.all.going, t.all.asks, t.connector.held.size]).toEqual([false, null, 0]);
  });
  it("asks for the lists before the codes, and for a profile once the number is known", async () => {
    const t = await setup(["one"]);
    await t.press();
    expect(order.indexOf("one-list")).toBeLessThan(order.indexOf("one-codes"));
    expect(order.at(-1)).toBe("one-profile");
    // Each of them once.
    expect(new Set(order).size).toBe(order.length);
    expect(t.store.state.accounts[0]!.uid).toBe("one1");
  });
  it("asks Windows once, after everything else, and looks at every game's window", async () => {
    const t = await setup(["one", "two"]);
    await t.press();
    expect(t.log.filter((l) => l.startsWith("windows"))).toEqual(["windows asks true"]);
    expect(t.log.indexOf("windows asks true")).toBeGreaterThan(t.log.indexOf("close"));
    expect(t.log).toContain("watch Window one, Window two");
  });
  it("goes on without what the person leaves out, and says what stayed off and why", async () => {
    const t = await setup(["one", "three", "four"], { person: (site) => (site === "hub" ? null : "me"), windows: false });
    const done = t.press();
    await until(() => t.all.asks?.way === "typed");
    expect(t.stands()["three-notes"]).toMatch(/good|now|next/);
    t.all.typed({ email: "a", password: "wrong" });
    await until(() => t.all.asks?.way === "typed" && t.all.asks.wrong);
    expect(t.all.asks).toMatchObject({ wrong: "Wrong password.", site: "Form" });
    await t.all.skip();
    await done;
    expect(t.stands()).toMatchObject({ "one-notes": "off", "one-codes": "off", "one-list": "good", "three-notes": "good", "four-live": "off", "one-ears": "off" });
    expect([...t.all.stayed.values()]).toEqual(["The window was closed before you were signed in.", "The window was closed before you were signed in.", "You left it out.", "Windows said no."]);
    // Nothing of a login that isn't used is left.
    expect([...t.logins.keys()]).toEqual(["three-main_port"]);
  });
  it("closes the window when the person leaves that one out", async () => {
    const t = await setup(["one"], { person: () => { void t.all.skip(); return null; } });
    await t.press("listen");
    expect(t.log.filter((l) => /^(open|close)/.test(l))).toEqual(["open one-main_hub", "close"]);
    expect(t.stands()).toMatchObject({ "one-notes": "off", "one-list": "good" });
  });
  it("takes what was typed, and never keeps it", async () => {
    const t = await setup(["four"]);
    const done = t.press();
    await until(() => t.all.asks?.way === "typed");
    t.all.typed({ email: "a@b.c", password: "right" });
    await done;
    expect(t.stands()).toEqual({ "four-live": "good" });
    expect(JSON.stringify([t.store.state, t.all.asks, [...t.all.stayed]])).not.toContain("a@b.c");
  });
  it("signs in anew when a part of the login has run out, although the page still looks signed in", async () => {
    const t = await setup(["one"]);
    await t.store.do({ do: "connect", accountId: "one-main", connectionId: "one-notes", warningAccepted: true });
    t.browsers.set("one-main_hub", { user: "me", codes: false, since: 0 });
    await t.press();
    expect(t.log.filter((l) => /^(open|close|erase)/.test(l))).toEqual(["open one-main_hub", "close", "erase one-main_hub", "open one-main_hub", "close"]);
    expect(t.stands()["one-codes"]).toBe("good");
  });
  it("opens an empty page by itself when whoever is signed in there from before is of no use", async () => {
    const t = await setup(["one"]);
    await t.store.do({ do: "connect", accountId: "one-main", connectionId: "one-notes", warningAccepted: true });
    t.browsers.set("one-main_hub", { user: "gone", codes: true, since: 0 });
    await t.press("listen");
    expect(t.log.filter((l) => /^(open|close|erase)/.test(l))).toEqual(["open one-main_hub", "close", "erase one-main_hub", "open one-main_hub", "close"]);
    expect([t.stands()["one-notes"], t.store.notice]).toEqual(["good", ""]);
    // A page that somebody opened to look something up there isn't taken away from them.
    t.browsers.get("one-main_hub")!.user = "gone";
    t.log.length = 0;
    await t.connector.openSite(t.who()[0]!.pack, t.who()[0]!.account, "one-notes");
    expect([t.log, t.store.notice]).toEqual([["open one-main_hub"], "Hub doesn't accept this sign-in any more. Log out in that window and sign in again."]);
  });
  it("says what to do where the sign-in from before can't be erased", async () => {
    const t = await setup(["one"], { stuck: true });
    t.browsers.set("one-main_hub", { user: "gone", codes: true, since: 0 });
    await t.press("listen");
    expect(t.store.notice).toBe("Hub doesn't accept this sign-in any more. Log out in that window and sign in again.");
    expect(t.all.view(t.who()).apart.map((x) => x.text)).toEqual(["The window was closed before you were signed in."]);
  });
  it("waits a moment for a part that comes late instead of asking again", async () => {
    const t = await setup(["one"], { slow: 3 });
    await t.press();
    expect(t.log.filter((l) => l.startsWith("open"))).toHaveLength(1);
    expect(t.stands()["one-codes"]).toBe("good");
  });
  it("does nothing while it is going already", async () => {
    const t = await setup(["four"]);
    const first = t.press();
    await until(() => t.all.asks);
    expect(await t.press()).toBe(0);
    await t.all.skip();
    await first;
  });
});

describe("one sign-in for several games", () => {
  it("leaves a game off that the sign-in doesn't know, and says so", async () => {
    const t = await setup(["one", "two"], { person: () => "other" });
    await t.press("listen");
    expect(t.choices).toEqual([]);
    expect(t.stands()).toMatchObject({ "one-notes": "off", "two-notes": "good" });
    expect(t.all.stayed.get("one-main/one-notes")).toBe("This Hub sign-in has no Game one account.");
    // The first login was only needed to ask.
    expect([...t.logins.keys()].sort()).toEqual(["two-main_hub", "two-main_hub-codes"]);
  });
  it("never mixes up two accounts", async () => {
    const t = await setup(["one", "two"]);
    await t.store.do({ do: "editAccount", accountId: "two-main", name: "Main", server: "europe", uid: "two9" });
    await t.press("listen");
    expect(t.stands()).toMatchObject({ "one-notes": "good", "two-notes": "off", "two-list": "good" });
    // The first game's sign-in isn't even offered, and the person's own one is only taken over if they say so.
    expect(t.choices).toMatchObject([{ pack: { id: "two" }, other: [{ uid: "two1" }] }]);
    expect(t.all.stayed.get("two-main/two-notes")).toBe("This Hub sign-in belongs to Game two UID two1, but Main has UID two9 here.");
  });
  it("says so when every account of a sign-in is here already", async () => {
    const t = await setup(["one"], { person: () => "both" }), { pack } = t.who()[0]!;
    const third = { id: "one-c", packId: "one", name: "Third", server: "europe" };
    await t.store.do({ do: "editAccount", accountId: "one-main", name: "Main", server: "europe", uid: "one1" }, { do: "addAccount", account: { id: "one-b", packId: "one", name: "Second", server: "europe", uid: "one3" } }, { do: "addAccount", account: third });
    await expect(t.connector.turnOn(pack, third, "one-notes")).rejects.toThrow("All Game one accounts of this Hub sign-in are here already, as Main and Second.");
    await t.store.do({ do: "removeAccount", accountId: "one-b" });
    // Now one of them is free.
    await t.connector.turnOn(pack, third, "one-notes");
    expect(t.on()).toEqual(["one-notes"]);
  });
  it("leaves a game's own sign-in alone if it is somebody else's", async () => {
    const t = await setup(["one", "two"], { person: (_, time) => (time === 1 ? "other" : "me") });
    const [one, two] = t.who() as [Who, Who];
    await t.connector.turnOn(two.pack, two.account, "two-notes");
    await t.connector.run(two.pack, two.account, "two-notes");
    expect(t.store.state.accounts[1]!.uid).toBe("two2");
    await t.connector.turnOn(one.pack, one.account, "one-notes");
    expect(t.log.filter((l) => l.startsWith("open"))).toEqual(["open two-main_hub", "open one-main_hub"]);
    expect([t.logins.get("two-main_hub")!.user, t.logins.get("one-main_hub")!.user]).toEqual(["other", "me"]);
  });
  it("asks for a single switch too whether another game's sign-in is the right one", async () => {
    const t = await setup(["one", "two"]);
    const [one, two] = t.who() as [Who, Who];
    await t.connector.turnOn(one.pack, one.account, "one-notes");
    await t.connector.turnOn(two.pack, two.account, "two-notes");
    // Nobody had to sign in a second time.
    expect(t.log.filter((l) => l.startsWith("open"))).toEqual(["open one-main_hub", "open one-main_hub"]);
    expect(t.store.state.connections["two-main/two-notes"]!.via).toBe("one-main");
  });
  it("renews the part that ran out for all of them with one more sign-in", async () => {
    const t = await setup(["one", "two"]);
    await t.press("listen");
    for (const l of [...t.logins.values(), ...t.browsers.values()]) l.codes = false;
    for (const w of t.who()) await t.connector.run(w.pack, w.account, `${w.pack.id}-codes`).catch(() => {});
    expect(t.stands()).toMatchObject({ "one-codes": "you: sign in", "two-codes": "you: sign in", "one-notes": "good" });
    t.log.length = 0;
    const two = t.who()[1]!;
    await t.connector.openSite(two.pack, two.account, "two-codes");
    expect(t.log).toEqual(["erase one-main_hub", "open one-main_hub", "close"]);
    expect(t.stands()).toMatchObject({ "one-codes": "good", "two-codes": "good" });
  });
  it("asks for each sign-in by itself where every game has its own", async () => {
    const t = await setup(["one", "two"]);
    for (const g of ["one", "two"]) {
      for (const c of ["notes", "codes", "list"]) await t.store.do({ do: "connect", accountId: `${g}-main`, connectionId: `${g}-${c}`, warningAccepted: true });
      t.browsers.set(`${g}-main_hub`, { user: "me", codes: false, since: 0 });
      for (const part of ["hub", "hub-codes"]) t.logins.set(`${g}-main_${part}`, { user: "me", codes: false });
    }
    await t.connector.tick();
    expect(t.all.view(t.who()).waits).toMatchObject([{ fix: "sign in", site: "Hub", parts: [{ def: { id: "one-codes" } }] }, { fix: "sign in", site: "Hub", parts: [{ def: { id: "two-codes" } }] }]);
    t.log.length = 0;
    const two = t.who()[1]!;
    await t.connector.openSite(two.pack, two.account, "two-codes");
    expect(t.log).toEqual(["erase two-main_hub", "open two-main_hub", "close"]);
    expect(t.stands()).toMatchObject({ "one-codes": "you: sign in", "two-codes": "good", "one-notes": "good" });
  });
  it("says so when somebody else signs in there, and keeps what was", async () => {
    const t = await setup(["one", "two"], { person: (_, time) => (time === 1 ? "me" : "other") });
    await t.press("listen");
    for (const l of [...t.logins.values(), ...t.browsers.values()]) l.codes = false;
    const one = t.who()[0]!;
    await t.connector.run(one.pack, one.account, "one-codes").catch(() => {});
    await t.connector.openSite(one.pack, one.account, "one-codes");
    expect(t.store.notice).toBe("This Hub sign-in has no Game one account.");
    expect(t.stands()).toMatchObject({ "one-codes": "you: sign in", "two-notes": "good" });
    // A wrong sign-in never takes the place of the right one, and the next window asks anew.
    expect([...t.logins].map(([key, l]) => `${key} ${l.user}`).sort()).toEqual(["one-main_hub me", "one-main_hub-codes me", "two-main_hub me", "two-main_hub-codes me"]);
    expect(t.browsers.size).toBe(0);
  });
  it("keeps what is saved when somebody else signs in while the website is open for something else", async () => {
    const t = await setup(["one", "two"], { person: (_, time) => (time === 1 ? "me" : "other") });
    await t.press("listen");
    const [one, two] = t.who() as [Who, Who];
    // Logged out there, and in again as somebody else.
    t.browsers.clear();
    await t.connector.openSite(one.pack, one.account, "one-notes");
    expect(t.store.notice).toBe("This Hub sign-in has no Game one account.");
    expect([...t.logins.values()].map((l) => l.user)).toEqual(["me", "me", "me", "me"]);
    await t.connector.run(two.pack, two.account, "two-notes");
    expect(t.stands()).toMatchObject({ "one-notes": "good", "two-notes": "good" });
  });
  it("erases a shared sign-in with the last game that lives from it", async () => {
    const t = await setup(["one", "two"]);
    await t.press("listen");
    const [one, two] = t.who() as [Who, Who];
    t.log.length = 0;
    await t.connector.forgetAll(one.pack, [one.account]);
    await t.store.do({ do: "removeAccount", accountId: one.account.id });
    expect(t.log.filter((l) => l.startsWith("erase"))).toEqual([]);
    // Its own name is gone, and everything of the other one still works and can be renewed.
    await t.connector.openSite(two.pack, two.account, "two-notes").catch(() => {});
    await t.connector.turnOff(two.pack, two.account, "two-notes");
    expect(t.log.filter((l) => l.startsWith("erase"))).toEqual([]);
    await t.connector.turnOff(two.pack, two.account, "two-codes");
    expect(t.log.at(-1)).toBe("erase one-main_hub");
    expect(t.logins.size).toBe(0);
  });
  it("still says why something stayed off, and switches everything off, when a browser holds on to its files", async () => {
    const t = await setup(["one", "three"], { person: (site) => (site === "port" ? null : "me"), stuck: true });
    await t.press();
    expect(t.all.view(t.who()).apart.map((x) => x.text)).toEqual(["The window was closed before you were signed in."]);
    await t.all.off(t.who());
    expect([t.on(), t.logins.size, t.store.notice]).toEqual([[], 0, "The login is erased. Some of its files are still in use."]);
  });
  it("switches everything off in every account, also in one that nobody is looking at", async () => {
    const t = await setup(["one"]), { pack } = t.who()[0]!;
    await t.store.do({ do: "addAccount", account: { id: "one-b", packId: "one", name: "Second", server: "europe" } });
    for (const account of t.store.state.accounts) await t.connector.turnOn(pack, account, "one-list");
    expect(t.on()).toHaveLength(2);
    await t.all.off(t.who());
    expect(t.on()).toEqual([]);
  });
  it("switches everything off again and leaves no login behind", async () => {
    const t = await setup(["one", "two", "three"]);
    await t.press();
    await t.all.off(t.who());
    expect([t.on(), t.logins.size, t.browsers.size]).toEqual([[], 0, 0]);
    expect(t.log.at(-1)).not.toBe("watch Window one, Window two");
    expect(t.log).toContain("watch nothing");
    expect(t.log.filter((l) => l === "windows asks false")).toHaveLength(1);
  });
});

describe("an account of its own for each game", () => {
  // Three emails: what "me" has in the second game isn't what this person plays there.
  const own = (site: string, time: number) => ({ 1: "me", 2: "other" })[time] ?? "third";
  /** How 1.0.0 left it: the second game took the first one's sign-in without asking, and was filled from it. */
  const old = async (more: Parameters<typeof setup>[1] = {}) => {
    let was = true;
    const same = (c: Choice) => c.lends?.[0]!.holder ?? null, t = await setup(["one", "two"], { person: (_, time) => (time === 1 ? "me" : "other"), ...more, choose: (c) => (was ? same : more.choose ?? same)(c) });
    await t.press("listen");
    was = false;
    for (const c of ["notes", "codes"]) delete t.store.state.connections[`two-main/two-${c}`]!.agreed;
    t.log.length = t.choices.length = 0;
    return t;
  };
  const users = (t: Awaited<ReturnType<typeof setup>>) => Object.fromEntries([...t.logins].map(([k, l]) => [k, l.user]));

  it("is asked for one after the other, by name, each on an empty page", async () => {
    const t = await setup(["one", "two", "three"], { person: own, choose: () => "" }), steps: string[] = [];
    t.store.subscribe(() => { const { asks, step, steps: of } = t.all, s = asks?.way === "site" && `${asks.site} ${asks.parts[0]!.pack.id} ${step}/${of}`; if (s && steps.at(-1) !== s) steps.push(s); });
    await t.press();
    expect(steps).toEqual(["Hub one 1/4", "Hub two 2/4", "Port three 3/4"]);
    expect(t.log.filter((l) => /^(open|erase)/.test(l))).toEqual(["erase one-main_hub", "open one-main_hub", "erase two-main_hub", "open two-main_hub", "open three-main_port"]);
    expect(users(t)).toMatchObject({ "one-main_hub": "me", "one-main_hub-codes": "me", "two-main_hub": "other", "two-main_hub-codes": "other" });
    expect(t.store.state.accounts.map((a) => a.uid)).toEqual(["one1", "two2", undefined]);
    expect(t.store.state.connections["two-main/two-notes"]).not.toHaveProperty("via");
    expect(t.all.view(t.who()).waits).toEqual([]);
  });
  it("can be left out when it is asked whose it is, and the rest goes on", async () => {
    const t = await setup(["one", "two", "three"], { choose: () => null });
    await t.press("listen");
    expect(t.stands()).toMatchObject({ "one-notes": "good", "two-notes": "off", "three-notes": "good" });
    expect(t.all.stayed.get("two-main/two-notes")).toBe("You left it out.");
    expect(t.log.filter((l) => l.startsWith("open two"))).toEqual([]);
  });
  it("is asked about once where 1.0.0 just took another game's", async () => {
    const t = await old(), waits = () => t.all.view(t.who()).waits.map((w) => [w.fix, w.parts.map((p) => p.def.id)]);
    expect(waits()).toEqual([["whose", ["two-notes", "two-codes"]]]);
    await t.connector.agree(t.who()[1]!.account, "hub");
    expect([waits(), t.log]).toEqual([[], []]);
  });
  it("takes the wrong one's place, and only what that one said is gone", async () => {
    const t = await old({ choose: () => "" }), two = t.who()[1]!, id = "two-main", data = () => t.store.state.data[id]!, now = Date.now();
    const daily = genshin.checklist.filter((c) => c.reset), [banner] = genshin.banners;
    expect(t.store.state.accounts[1]).toMatchObject({ uid: "two1", name: "Nick two1", level: 10 });
    await t.store.do(
      // Typed.
      { do: "typeStamina", accountId: id, staminaId: "resin", value: 33 }, { do: "check", accountId: id, itemId: daily[0]!.id, count: 1 }, { do: "addOwned", accountId: id, owned: { id: "mine", name: "Mine", rarity: 5, level: 90, rank: 0 } }, { do: "typeLog", accountId: id, month: "2027-01", what: "earned", pulls: 7 },
      // Read.
      { do: "importStamina", accountId: id, staminaId: "resin", value: 190, at: now }, { do: "importDone", accountId: id, itemId: daily[1]!.id, count: 9, by: "two-notes" }, { do: "importWallet", accountId: id, currency: "primogems", amount: 16000 },
      { do: "importAbout", accountId: id, about: { owned: [{ id: "theirs", name: "Theirs", rarity: 5, level: 1, rank: 0 }], events: [{ name: "E", ends: now + 9e8, done: true }], codes: [{ code: "ABC", gives: [] }], bag: { pieces: [] } as never } },
      { do: "importEarned", accountId: id, months: { "2027-01": [{ currency: "primogems", amount: 999 }] } }, { do: "redeemed", accountId: id, code: "ABC", what: { how: "done", text: "" } },
      // From the game itself.
      { do: "importPulls", accountId: id, banner: banner!.id, records: [["1", 1, "x", 5]] },
    );
    expect(await t.connector.another(two.pack, two.account, "two-notes")).toBe(true);
    expect(t.log.filter((l) => /^(open|erase)/.test(l))).toEqual(["erase two-main_hub", "open two-main_hub"]);
    expect(users(t)).toEqual({ "one-main_hub": "me", "one-main_hub-codes": "me", "two-main_hub": "other", "two-main_hub-codes": "other" });
    expect([t.browsers.get("one-main_hub")!.user, t.store.state.accounts[0]!.uid]).toEqual(["me", "one1"]);
    expect(t.store.state.accounts[1]).toMatchObject({ uid: "two2", name: "Nick two2", level: 20 });
    const d = data();
    expect([d.stamina.resin, d.pending, d.checks[daily[0]!.id] !== undefined, d.checks[daily[1]!.id], d.about.owned!.map((o) => o.id), d.about.events, d.about.codes, d.about.bag !== undefined]).toMatchObject([{ value: 33, source: "typed" }, {}, true, undefined, ["mine"], undefined, [{ code: "ABC" }], true]);
    expect([d.log, d.redeemed, d.own["codes/ABC"], d.wallet.primogems, d.pulls[banner!.id]!.length]).toEqual([{ "2027-01": { earned: 7 } }, {}, undefined, undefined, 1]);
    expect(t.all.view(t.who()).waits).toEqual([]);
    expect(t.stands()).toMatchObject({ "two-notes": "good", "two-codes": "good", "one-notes": "good" });
    expect(t.store.notice).toBe("Game two has the other Hub sign-in now, with UID two2.");
  });
  it("keeps a name that the person gave", async () => {
    const t = await old({ choose: () => "" }), two = t.who()[1]!;
    await t.store.do({ do: "editAccount", accountId: "two-main", name: "My own", server: "europe" });
    await t.connector.another(two.pack, two.account, "two-notes");
    expect(t.store.state.accounts[1]).toMatchObject({ uid: "two2", name: "My own" });
  });
  it("changes nothing when the window is closed, or when that game isn't in there either", async () => {
    for (const [user, says] of [[null, ""], ["nobody", "This Hub sign-in has no Game two account."]] as const) {
      const t = await old({ person: (_, time) => (time === 1 ? "me" : user) }), two = t.who()[1]!, before = JSON.stringify([t.store.state.accounts, t.store.state.data, t.store.state.connections, users(t)]);
      expect(await t.connector.another(two.pack, two.account, "two-notes").then((ok) => (ok ? "changed" : ""), (e: Error) => e.message)).toBe(says);
      expect(JSON.stringify([t.store.state.accounts, t.store.state.data, t.store.state.connections, users(t)])).toBe(before);
      expect(t.browsers.has("two-main_hub")).toBe(false);
    }
  });
  it("leaves the sign-in to the others when the game it is named after gets another one", async () => {
    const t = await setup(["one", "two"], { person: (_, time) => (time === 1 ? "me" : "both") }), one = t.who()[0]!;
    await t.press("listen");
    await t.store.do({ do: "editAccount", accountId: "one-main", name: "Main", server: "europe", uid: "one9" });
    await t.connector.another(one.pack, one.account, "one-notes");
    expect(users(t)).toEqual({ "one-main_hub": "both", "one-main_hub-codes": "both", "two-main_hub": "me", "two-main_hub-codes": "me" });
    expect([...t.browsers].map(([k, b]) => `${k} ${b.user}`)).toEqual(["one-main_hub me", "one-main-2_hub both"]);
    // Both can sign in anew, each on a page of its own, and nobody is asked whether that is right.
    expect(t.all.view(t.who()).waits).toEqual([]);
    for (const l of [...t.logins.values(), ...t.browsers.values()]) l.codes = false;
    for (const w of t.who()) await t.connector.run(w.pack, w.account, `${w.pack.id}-codes`).catch(() => {});
    t.log.length = 0;
    await t.connector.openSite(one.pack, one.account, "one-codes");
    expect(t.log.filter((l) => l.startsWith("open"))).toEqual(["open one-main-2_hub"]);
  });
  it("helps whoever switched everything off and finds the wrong number still there", async () => {
    const t = await old({ choose: () => "" });
    await t.all.off(t.who());
    expect(t.store.state.accounts[1]!.uid).toBe("two1");
    await t.press("listen");
    expect(t.choices.at(-1)).toMatchObject({ pack: { id: "two" }, other: [{ uid: "two2" }] });
    expect(t.store.state.accounts[1]!.uid).toBe("two2");
    expect(t.stands()).toMatchObject({ "two-notes": "good", "two-codes": "good" });
  });
  it("never lets anything in that somebody else's sign-in says", async () => {
    const t = await old(), two = t.who()[1]!;
    // The number was put right on another PC of theirs.
    await t.store.do({ do: "editAccount", accountId: "two-main", name: "Main", server: "europe", uid: "two2" });
    await expect(t.connector.run(two.pack, two.account, "two-notes")).rejects.toThrow("This Hub sign-in belongs to Game two UID two1, but Main has UID two2 here.");
    expect(t.all.view(t.who()).waits.map((w) => [w.fix, w.text])).toEqual([["whose", "This Hub sign-in belongs to Game two UID two1, but Main has UID two2 here."]]);
    await t.connector.openSite(two.pack, two.account, "two-notes");
    expect([t.stands()["two-notes"], t.store.state.accounts[1]!.uid]).toEqual(["good", "two2"]);
  });
});

describe("how each one is doing", () => {
  it("only waits for the person where nobody else can help", async () => {
    const t = await setup(["one"], { history: "none" });
    await t.press("hub", "listen");
    expect(t.stands()).toEqual({ "one-notes": "off", "one-codes": "off", "one-list": "good", "one-profile": "you: uid", "one-history": "you: history", "one-ears": "off", "one-file": "good", "one-screen": "good" });
    await t.store.do({ do: "editAccount", accountId: "one-main", name: "Main", server: "europe", uid: "one1" });
    // It is asked as soon as the number is there.
    await t.connector.tick();
    expect(order.at(-1)).toBe("one-profile");
    expect(t.stands()["one-profile"]).toBe("good");
  });
  it("doesn't send anybody anywhere for a history that was read before", async () => {
    const t = await setup(["one"], { history: "over" });
    await t.press("hub", "listen");
    expect(t.stands()["one-history"]).toBe("you: history");
    await t.store.do({ do: "importPulls", accountId: "one-main", banner: genshin.banners[0]!.id, records: [["1", 1, "x", 5]] });
    expect(t.stands()["one-history"]).toBe("good");
  });
  it("tells everything that waits for the same thing in one line, and what helps most first", async () => {
    const t = await setup(["one", "two"], { history: "none", windows: false });
    await t.press("listen");
    for (const w of t.who()) await t.connector.turnOn(w.pack, w.account, `${w.pack.id}-ears`).catch(() => {});
    for (const w of t.who()) await t.store.do({ do: "editAccount", accountId: w.account.id, name: "Main", server: "europe", uid: "" });
    // The part for codes ends in both games.
    for (const l of t.logins.values()) l.codes = false;
    await t.connector.tick(Date.now() + 3 * 3_600_000);
    const view = t.all.view(t.who());
    expect(view.waits.map((w) => [w.fix, w.site, w.parts.map((p) => p.def.id)])).toEqual([
      ["sign in", "Hub", ["one-codes", "two-codes"]], ["allow", undefined, ["one-ears", "two-ears"]], ["history", undefined, ["one-history", "two-history"]],
    ]);
    expect([view.on, view.parts.length, view.apart, view.wrong]).toEqual([16, 16, [], []]);
    // One press there helps both.
    const first = view.waits[0]!.parts[0]!;
    await t.connector.openSite(first.pack, first.account, first.def.id);
    expect(t.all.view(t.who()).waits.map((w) => w.fix)).toEqual(["allow", "history"]);
  });
  it("says why something stayed off, and what is tried again by itself", async () => {
    const t = await setup(["one", "three"], { person: (site) => (site === "port" ? null : "me"), windows: false });
    await t.press();
    const [one] = t.who() as [Who];
    t.connector.trouble.set("one-main/one-list", { text: "The website couldn't be reached.", signIn: false });
    t.blind("No language to read with.");
    const view = t.all.view(t.who()), short = (of: { text: string; parts: { def: { id: string } }[] }[]) => of.map((x) => [x.text, x.parts.map((p) => p.def.id)]);
    expect(short(view.apart)).toEqual([["Windows said no.", ["one-ears"]], ["The window was closed before you were signed in.", ["three-notes"]]]);
    expect(short(view.wrong)).toEqual([["The website couldn't be reached.", ["one-list"]], ["The screen can't be read here. No language to read with.", ["one-screen"]]]);
    expect([view.on, view.waits]).toEqual([7, []]);
    // What is switched off on purpose needs no reason.
    await t.connector.turnOff(one.pack, one.account, "one-list");
    expect(t.all.view(t.who()).apart).toHaveLength(2);
  });
  it("asks in one place about every number that was typed before, and replaces none of them by itself", async () => {
    const t = await setup(["one", "two"]), asks = () => t.all.view(t.who()).waits.find((w) => w.fix === "numbers"), of = (id: string) => t.store.state.data[`${id}-main`]!;
    const read = () => t.store.do(
      { do: "importStamina", accountId: "one-main", staminaId: "resin", value: 143, at: Date.now() },
      { do: "importWallet", accountId: "two-main", currency: "primogems", amount: 12340 },
      { do: "importCount", accountId: "two-main", key: "weapon/five", found: { since: 34 } },
    );
    await t.store.do({ do: "typeStamina", accountId: "one-main", staminaId: "resin", value: 12 }, { do: "setWallet", accountId: "two-main", currency: "primogems", amount: 50 }, { do: "setCounter", accountId: "two-main", key: "weapon/five", pulls: 7 });
    await read();
    // As long as nothing is on in a game, nobody is told anything about it here.
    expect(asks()).toBeUndefined();
    await t.press("hub", "listen");
    expect([asks()!.says, asks()!.parts.map((p) => p.account.id)]).toEqual([["143 Original Resin in Game one", "12,340 Primogems in Game two", "34 wishes since the last 5-star weapon in Game two"], ["one-main", "two-main"]]);
    expect([of("one").stamina.resin!.value, of("two").wallet.primogems, of("two").counters["weapon/five"]]).toEqual([12, 50, 7]);
    await t.all.settle(asks()!.parts);
    expect(asks()).toBeUndefined();
    expect([of("one").stamina.resin, of("two").wallet.primogems, of("two").counters["weapon/five"]]).toMatchObject([{ value: 143, source: "imported" }, 12340, 34]);
    // From then on they come in without a question.
    await t.store.do({ do: "importStamina", accountId: "one-main", staminaId: "resin", value: 150, at: Date.now() });
    expect([of("one").stamina.resin!.value, asks()]).toEqual([150, undefined]);
    // A count can be right and still miss that the next one is certain, and several banners have a prize of the same name.
    await t.store.do({ do: "setCounter", accountId: "two-main", key: "character/five", pulls: 1 }, { do: "setCounter", accountId: "two-main", key: "standard/five", pulls: 9 },
      { do: "importCount", accountId: "two-main", key: "character/five", found: { since: 1, sure: true } }, { do: "importCount", accountId: "two-main", key: "standard/five", found: { since: 1 } });
    expect(asks()!.says).toEqual(["a guaranteed 5-star character next in Game two", "1 wish since the last 5-star on Standard in Game two"]);
    await t.all.settle(asks()!.parts);
    expect([of("two").guaranteed["character/five"], of("two").counters["standard/five"], asks()]).toEqual([true, 1, undefined]);
  });
  it("asks a website once, however many want to know", async () => {
    const t = await setup(["one"]);
    const one = t.who()[0]!;
    await t.connector.turnOn(one.pack, one.account, "one-list");
    await Promise.all([t.connector.run(one.pack, one.account, "one-list"), t.connector.run(one.pack, one.account, "one-list"), t.connector.tick()]);
    expect(order.filter((x) => x === "one-list")).toHaveLength(1);
  });
});

describe("a HoYoLAB sign-in", () => {
  const roles: Role[] = [{ game_uid: "800000001", region: "os_asia", game_biz: "hk4e_global" }, { game_uid: "700000001", region: "os_euro", game_biz: "hk4e_global" }, { game_uid: "1", region: "prod_official_eur", game_biz: "hkrpg_global" }];
  const ask = async () => JSON.stringify({ retcode: 0, data: { list: roles } });
  it("knows which accounts of each game belong to it", async () => {
    const of = async (id: string) => hoyolab.find((m) => m.id === id)!.login!.whose!(ask);
    expect([await of("hoyolab-notes"), await of("hoyolab-redeem"), await of("star-rail-notes"), await of("zenless-notes")]).toEqual([[{ uid: "800000001" }, { uid: "700000001" }], [{ uid: "800000001" }, { uid: "700000001" }], [{ uid: "1" }], []]);
  });
  it("reads the account whose number stands here, and puts the server right", async () => {
    expect(await mine(genshinSite, ask, "europe")).toMatchObject({ role: { game_uid: "700000001" }, moved: {} });
    expect(await mine(genshinSite, ask, "europe", "800000001")).toMatchObject({ role: { game_uid: "800000001" }, moved: { server: "asia" } });
    // A number it doesn't know says nothing.
    expect(await mine(genshinSite, ask, "europe", "700000009")).toMatchObject({ role: { game_uid: "700000001" } });
    // Nobody plays on the server picked here: the one that has come furthest is meant, unless it is another account here.
    expect(await mine(genshinSite, ask, "america")).toMatchObject({ role: { game_uid: "800000001" }, moved: { server: "asia" } });
    expect(await mine(genshinSite, ask, "america", undefined, ["800000001"])).toMatchObject({ role: { game_uid: "700000001" }, moved: { server: "europe" } });
    await expect(mine(genshinSite, ask, "europe", undefined, ["800000001", "700000001"])).rejects.toThrow("is here already");
  });
});

/** Words as Windows gives them, by their left edge, top and height. */
const words = (...all: [x: number, y: number, h: number, t: string][]): Word[] => all.map(([x, y, h, t], n) => ({ t, x, y, w: t.length * h * 0.5, h, n }));
// Where things stand on a real 1920 x 1080 picture of Silver Palace.
const shown = (t: string, more: Partial<TopSeen> = {}): TopSeen => ({ title: "Silver Palace", words: words([1582, 48, 24, t]), again: words([1581, 48, 25, t]), foot: words([46, 1052, 18, "UID:3600895147"], [262, 1052, 18, "108ms"]), width: 1920, height: 1080, ...more });

describe("the number at the top of the game's screen", () => {
  it("finds every one with the right maximum", () => {
    expect(sharesIn(words([1260, 20, 30, "18/30"], [1580, 20, 30, "85/240"]), 240, 1920, 1080)).toEqual([{ value: 85, x: expect.closeTo(0.846, 2) }]);
    expect(sharesIn(words([1580, 48, 24, "300/240"], [1800, 48, 24, "12211"]), 240, 1920, 1080).map((s) => s.value)).toEqual([300]);
    // The stroke taken for a letter. A one in its place could just as well be a sum of money.
    expect([staminaIn(words([1580, 48, 24, "85l240"]), 240, 1080), staminaIn(words([1580, 48, 24, "851240"]), 240, 1080), staminaIn(words([1580, 48, 24, "0711240"]), 240, 1080)]).toEqual([85, null, 71]);
    expect(staminaIn(words([1580, 300, 24, "85/240"]), 240, 1080)).toBeNull();
  });
  it("believes only what two readings agree on", () => {
    expect(surely([{ value: 143, x: 0.8 }, { value: 20, x: 0.9 }], [{ value: 148, x: 0.8 }, { value: 20, x: 0.9 }])).toEqual([{ value: 20, x: 0.9 }]);
  });
  it("tells whose account it is from the lowest line", () => {
    const foot = (t: string) => words([46, 1052, 18, t]);
    expect(uidIn(foot("UID:3600895147"), ["3600895147", "700000001"])).toBe("3600895147");
    expect(uidIn(foot("UlD: 36OO895l41"), ["3600895147"])).toBe("3600895147");
    expect(uidIn(foot("UID:8123456789"), ["3600895147"])).toBe(STRANGER);
    expect([uidIn(foot("108ms"), ["3600895147"]), uidIn([], ["3600895147"]), uidIn(foot("UID:3600895147"), [])]).toEqual([undefined, undefined, undefined]);
  });

  const silver = silverRaw as unknown as GamePack, endfield = endfieldRaw as unknown as GamePack;
  async function play(pack: GamePack, id: string) {
    const t = await setup([]);
    modules.push({ id, everyMinutes: Infinity, screen: true });
    await t.store.do({ do: "addPack", pack, server: pack.servers[0]!.id });
    const account = t.store.state.accounts[0]!;
    await t.connector.turnOn(pack, account, id);
    const settled = async (s: TopSeen) => { t.seen(s); await new Promise((r) => setTimeout(r, 5)); return t.store.state.data[account.id]; };
    return { ...t, account, show: settled, data: () => t.store.state.data[account.id]! };
  }
  it("fills in both staminas of a game that no website tells anything about", async () => {
    const t = await play(silver, "silver-palace-screen");
    expect(t.log).toEqual([`watch ${silver.windowTitles.join(", ")}`]);
    expect((await t.show(shown("143/240")))!.stamina).toEqual({ vitality: { value: 143, at: expect.any(Number), source: "imported" } });
    expect((await t.show(shown("276/300")))!.stamina).toMatchObject({ vitality: { value: 143 }, "free-time": { value: 276, source: "imported" } });
    // More than the maximum is possible after an item.
    expect((await t.show(shown("300/240")))!.stamina.vitality).toMatchObject({ value: 300 });
    expect(t.connector.shown(t.account, "vitality")).toMatchObject({ value: 300, of: 240 });
  });
  it("lets a number go that was read two ways", async () => {
    const t = await play(silver, "silver-palace-screen");
    expect(await t.show(shown("143/240", { again: words([1581, 48, 25, "148/240"]) }))).toBeUndefined();
  });
  it("keeps the minutes until the next point when nothing changed, and asks before a typed number goes", async () => {
    const t = await play(silver, "silver-palace-screen");
    await t.show(shown("143/240"));
    const before = t.data().stamina.vitality;
    await t.show(shown("143/240"));
    expect(t.data().stamina.vitality).toEqual(before);
    await t.store.do({ do: "typeStamina", accountId: t.account.id, staminaId: "vitality", value: 50 });
    await t.show(shown("143/240"));
    expect(t.data()).toMatchObject({ stamina: { vitality: { value: 50, source: "typed" } }, pending: { vitality: { value: 143 } } });
    // Once both say the same there is nothing to ask any more.
    await t.show(shown("50/240"));
    expect(t.data()).toMatchObject({ stamina: { vitality: { value: 50, source: "imported" } }, pending: {} });
  });
  it("doesn't take its own bar for the game", async () => {
    const t = await play(silver, "silver-palace-screen");
    const bar = { words: words([1180, 12, 20, "100/300"], [1582, 48, 24, "143/240"]), again: words([1180, 12, 20, "100/300"], [1582, 48, 24, "143/240"]) };
    expect((await t.show(shown("", bar)))!.stamina).not.toHaveProperty("free-time");
  });
  it("leaves another account's number alone", async () => {
    const t = await play(silver, "silver-palace-screen");
    await t.store.do({ do: "editAccount", accountId: t.account.id, name: "Main", server: "europe", uid: "9876543210" });
    await t.show(shown("143/240"));
    expect([t.store.state.data[t.account.id]?.stamina.vitality, t.connector.strangers.has("silver-palace")]).toEqual([undefined, true]);
    await t.store.do({ do: "editAccount", accountId: t.account.id, name: "Main", server: "europe", uid: "3600895147" });
    await t.show(shown("143/240"));
    expect([t.data().stamina.vitality!.value, t.connector.strangers.size]).toEqual([143, 0]);
  });
  it("waits for a maximum that grows with the account", async () => {
    const t = await play(endfield, "endfield-screen");
    const seen = shown("150/216", { title: "Endfield", foot: [] });
    expect(await t.show(seen)).toBeUndefined();
    const sanity = () => t.all.view([{ pack: endfield, account: t.account }]).waits.map((w) => [w.fix, w.text]);
    expect(sanity()).toEqual([["cap", "Your highest Sanity grows with your account, so it has to be known first."]]);
    await t.store.do({ do: "setCap", accountId: t.account.id, staminaId: "sanity", cap: 216 });
    expect((await t.show(seen))!.stamina.sanity).toMatchObject({ value: 150 });
    expect(sanity()).toEqual([]);
  });
  it("tells Windows again only when something changed, and rests for an hour when it can't read", async () => {
    const t = await play(silver, "silver-palace-screen");
    await t.connector.tick();
    expect(t.log).toHaveLength(1);
    t.blind("No language to read with.");
    await t.connector.tick();
    expect([t.connector.blind, t.log.length]).toEqual(["No language to read with.", 1]);
    await t.connector.tick(Date.now() + 61 * 60_000);
    expect(t.log).toHaveLength(2);
    await t.connector.turnOff(silver, t.account, "silver-palace-screen");
    expect(t.log.at(-1)).toBe("watch nothing");
  });
  it("believes the screen more than a website that is behind", async () => {
    const t = await play(silver, "silver-palace-screen");
    let told = 200;
    modules.push({ id: "silver-palace-file", everyMinutes: 0, open: [], run: async () => ({ stamina: [{ staminaId: "vitality", value: told, at: Date.now() }] }) });
    await t.connector.turnOn(silver, t.account, "silver-palace-file");
    await t.show(shown("140/240"));
    await t.connector.run(silver, t.account, "silver-palace-file");
    expect(t.data().stamina.vitality!.value).toBe(140);
    // Less than that was spent since, so it is news.
    told = 110;
    await t.connector.run(silver, t.account, "silver-palace-file");
    expect(t.data().stamina.vitality!.value).toBe(110);
  });
});
