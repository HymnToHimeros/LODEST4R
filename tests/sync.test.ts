import { readFileSync } from "node:fs";
import { join as path } from "node:path";
import { describe, expect, it } from "vitest";
import { Store, type Host } from "../app/core/host";
import { comeBack, comeIn, enter, erase, invite, make, newCodeFor, newPassword } from "../app/core/sync/account";
import { Keeper, type Ground, type Kept } from "../app/core/sync/keeper";
import { callIt, fromPassword, grouped, keysOf, nameOf, newInvite, newRecovery, open, random, readCode, readPaper, shut, writePaper, wrongName, wrongPassword, type Pieces } from "../app/core/sync/locks";
import { merge, settle, valuesOf } from "../app/core/sync/merge";
import { join, split } from "../app/core/sync/pieces";
import { act, backupText, emptyData, newState, type Action } from "../app/core/state";
import { COUNTED, noMarks } from "../app/core/map";
import type { AccountData, AppState, GamePack } from "../app/core/types";
import { accountServer } from "./account-server";

// Accounts in LODEST4R: what leaves a device is locked, and two devices that change something at the same time both keep it.

const read = (p: string) => JSON.parse(readFileSync(path(__dirname, "../games", p, "game.json"), "utf8")) as GamePack;
const pack = read("genshin"), rail = read("star-rail"), shelf = (id: string) => [pack, rail].find((p) => p.id === id);
const acc = "genshin-main", T = 1_800_000_000_000;
const run = (s: AppState, now: number, ...a: Action[]) => a.reduce((x, y) => act(x, y, now), s);
const start = () => run(newState(), T, { do: "addPack", pack, server: "europe" });

/** One of everything an account can hold. Without one of them this doesn't even build, so nothing new is forgotten. */
const full = (): Required<AccountData> => ({
  ...emptyData(),
  pulls: { "character-event": [["1001", T - 9e6, "Somebody", 5, "Her banner", "won"], ["1002", T - 8e6, "Something", 3]], standard: [["2001", T - 7e6, "A/B 100%", 4]] },
  about: { owned: [{ id: "b", name: "B", rarity: 5, level: 90, rank: 1 }, { id: "a", name: "A", rarity: 4, level: 80, rank: 6, typed: true }], areas: [], needs: [{ id: "n", name: "N", amount: 3, left: 2, typed: true }], events: [{ name: "E", ends: T + 1e6, done: false }], bag: { pieces: [], gear: [], things: { Ore: 3 } } },
  aboutAt: { owned: T - 5, areas: T - 4, events: T - 3, bag: T - 2 },
  goals: [{ id: "g2", name: "G2", level: 90, gear: 90, skills: 9 }, { id: "g1", name: "G1", level: 80, gear: 80, skills: 8 }],
  wants: { "": ["CRIT Rate%"], A: ["HP%"] }, cover: "a", wish: { "character-event/five": 2 }, plan: { until: "2027-02-01", from: ["daily"], extra: 3 }, aim: { name: "Somebody", odds: 0.9 },
  wasted: { resin: { "2026-12-30": 12, "2026-12-31": 4 } }, plays: [{ id: 2, from: T - 20, to: T - 10, signs: ["x"] }, { id: 1, from: T - 90, to: T - 80, signs: ["y"] }],
  counted: { "standard/five": true }, countPending: { "character-event/five": { since: 12, sure: true } }, counters: { "character-event/five": 33, "standard/five": 4 }, guaranteed: { "character-event/five": true },
  stamina: { resin: { value: 120, at: T - 100, source: "typed" } }, pending: { resin: { value: 90, at: T - 50, source: "imported" } }, caps: { original: 200 }, capsRead: { original: true },
  own: { "codes/ABC": 1, "town/rank": 4 }, lists: { echoes: [{ id: "z", name: "Z", n: 1 }, { id: "y", name: "Y", n: 2 }], empty: [] }, typedPieces: [{ id: "p", slot: "s", name: "P", set: "S", rarity: 5, level: 20, main: ["HP", "4,780"], subs: [] }],
  checks: { daily: T - 60, weekly: T - 70 }, counts: { weekly: 2 }, backRead: { daily: true }, wallet: { primogem: 1600 }, walletAt: { primogem: T - 40 }, walletRead: { primogem: true }, walletPending: { primogem: 1700 }, still: true,
  help: [{ from: T - 9e8, until: "2026-12-20", does: ["daily"], to: T - 8e8 }, { from: T - 7e8, until: "", does: ["daily"] }], gains: [{ at: T - 30, id: "code-X", name: "X", by: "code", gives: { primogem: 60 }, sure: "exact" }],
  rounds: { daily: [{ ends: T - 1e6, at: T - 2e6, done: 1, of: 1, by: "me" }, { ends: T + 1e6, at: T - 5, done: 0, of: 1, by: "site" }] }, heard: { at: T - 3, pulls: { standard: 5 } }, noted: [{ at: T - 2, banner: "standard", count: 10 }],
  seen: { primogem: { at: T - 1, months: { "2026-12": 900 } } }, log: { "2026-12": { read: [{ currency: "primogem", amount: 900 }], earned: 40 } }, redeemed: { ABC: { at: T - 6, how: "done", text: "ok" } }, purse: { "2026-12-31": { primogem: 1500 } },
  map: { ...noMarks(), said: { "pin/1": "found", pin2: "want" }, seen: ["pin3"], own: [{ id: "o", sheet: "teyvat", x: 1, y: 2, name: "Mine" }], kinds: { chest: true }, sheets: [{ id: "s", name: "S" }], auto: { follow: true, collect: true }, lay: { teyvat: { s: 1, x: 2, y: 3 } }, last: "teyvat", left: { A: { chest: [1, 4] } }, counted: COUNTED, showFound: true },
});
const rich = (): AppState => {
  const s = run(start(), T, { do: "addPack", pack: rail, server: "europe" }, { do: "settings", change: { style: "emerald", phone: true, link: true } }, { do: "setArt", packId: pack.id, key: "cover", choice: { who: "Somebody", pic: "https://x.test/a.png" } }, { do: "setArt", packId: pack.id, key: "own", choice: { pic: "picture-7" } },
    { do: "connect", accountId: acc, connectionId: pack.connections[0]!.id, warningAccepted: true }, { do: "writeJournal", session: { packId: pack.id, accountId: acc, from: T - 1e7, minutes: 30, note: "nice" } });
  return { ...s, data: { ...s.data, [acc]: full() }, tempo: { [rail.id]: { how: "rest" } }, pace: { "genshin/daily": [9, 11] } };
};
const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as never;

describe("cutting what is saved into pieces", () => {
  it("gets back everything an account holds", () => {
    const s = rich(), fresh = run(newState(), T), back = join(fresh, plain(split(s, shelf)), shelf, T);
    const { map, ...d } = back.data[acc]!, { map: was, ...had } = full();
    expect(plain({ ...d, about: { ...d.about, areas: [] } })).toEqual(plain(had));
    // Whatever looks at the screen, and where a map lies over the game, belongs to the PC it was set up on.
    expect(plain(map)).toEqual(plain({ ...was, auto: { follow: false, collect: false }, lay: {}, last: undefined }));
    expect(back.accounts).toEqual(s.accounts);
    expect(back.journal).toEqual(s.journal);
    expect(back.packs[pack.id]).toEqual({ pack, enabled: true });
    expect(back.settings).toEqual({ ...s.settings, link: false, phone: false });
    expect([back.tempo, back.pace, back.art]).toEqual([s.tempo, s.pace, { genshin: { cover: { who: "Somebody", pic: "https://x.test/a.png" } } }]);
  });
  it("changes nothing on the device the pieces came from", () => {
    const s = rich();
    expect(plain(join(s, plain(split(s, shelf)), shelf, T))).toEqual(plain(s));
  });
  it("leaves connections, logins, keys of other apps and leaks out", () => {
    const s = { ...rich(), grants: [{ id: "g", appName: "An app", packIds: [], scopes: [], keyHash: "secret-print" }], leaks: [{ id: "l", packId: pack.id, kind: "k", name: "Leaked", note: "", source: "", fetched: "", version: "" }], live: {} } as AppState;
    const text = JSON.stringify(split(s, shelf));
    for (const word of ["secret-print", "warningAcceptedAt", "Leaked", "picture-7"]) expect(text).not.toContain(word);
  });
  it("carries along a field that only a newer version of LODEST4R has", () => {
    const s = rich();
    (s.data[acc] as unknown as Record<string, unknown>).brandNew = { a: 1 };
    expect(join(newState(), plain(split(s, shelf)), shelf, T).data[acc]).toMatchObject({ brandNew: { a: 1 } });
  });
  it("sends a game along only if it was added from a file", () => {
    const own = { ...pack, id: "my-own", name: "My own" }, s = run(start(), T, { do: "addPack", pack: own });
    const v = split(s, shelf);
    expect([v.self!["packs/genshin"], v.self!["packs/my-own"]]).toEqual([{ on: true }, { on: true, pack: own }]);
    expect(join(newState(), plain(v), shelf, T).packs["my-own"]!.pack.name).toBe("My own");
  });
});

describe("bringing two devices together", () => {
  const P = (o: Record<string, unknown>, at = 10): Pieces => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [at, v]]));
  const typed = (value: number, at: number) => ({ now: { value, at, source: "typed" } }), imported = (value: number, at: number) => ({ now: { value, at, source: "imported" } });
  const go = (of: string, was: Record<string, unknown> | null, theirs: Record<string, unknown>, mine: Record<string, unknown>, theirAt = 20, mineAt = 30) => {
    const t = Object.fromEntries(Object.entries(theirs).map(([k, v]) => [k, [was && JSON.stringify(was[k]) === JSON.stringify(v) ? 10 : theirAt, v]])) as Pieces;
    const m = merge(of, was ? { version: 1, pieces: P(was) } : undefined, t, mine, () => mineAt, 99);
    return { ...m, is: valuesOf(m.pieces) };
  };
  it("keeps what each of them changed", () => {
    expect(go("now:a", { "own/a": 1, "own/b": 1 }, { "own/a": 2, "own/b": 1 }, { "own/a": 1, "own/b": 3 })).toMatchObject({ is: { "own/a": 2, "own/b": 3 }, news: true, clashes: [] });
    expect(go("now:a", { "own/a": 1 }, { "own/a": 2 }, { "own/a": 1 })).toMatchObject({ is: { "own/a": 2 }, news: false });
  });
  it("throws away what one threw away, unless the other changed it", () => {
    expect(go("now:a", { "own/a": 1, "own/b": 1 }, { "own/b": 1 }, { "own/a": 1 }).is).toEqual({});
    expect(go("now:a", { "own/a": 1, "own/b": 1 }, { "own/b": 5 }, { "own/a": 5 }).is).toEqual({ "own/a": 5, "own/b": 5 });
  });
  it("throws nothing away on a device that is new to the account", () => {
    expect(go("now:a", null, { "own/a": 1 }, { "own/b": 2 })).toMatchObject({ is: { "own/a": 1, "own/b": 2 }, clashes: [] });
  });
  it("lets the newer count where both typed something, and keeps the other answer", () => {
    expect(go("now:a", { "wallet/g": { n: 5, at: 1 } }, { "wallet/g": { n: 7, at: 50 } }, { "wallet/g": { n: 9, at: 40 } })).toMatchObject({ is: { "wallet/g": { n: 7 } }, clashes: [{ of: "now:a", key: "wallet/g", other: { n: 9 }, when: 40 }] });
    expect(go("now:a", { "own/a": 1 }, { "own/a": 2 }, { "own/a": 3 })).toMatchObject({ is: { "own/a": 3 }, clashes: [{ other: 2, when: 20 }] });
  });
  it("lets what was typed count for more than what was read, however new that is", () => {
    const found = { now: { value: 120, at: 40, source: "typed" }, found: { value: 90, at: 60, source: "imported" } };
    expect(go("now:a", {}, { "stamina/s": imported(90, 60) }, { "stamina/s": typed(120, 40) })).toMatchObject({ is: { "stamina/s": found }, clashes: [] });
    expect(go("now:a", {}, { "stamina/s": typed(120, 40) }, { "stamina/s": imported(90, 60) })).toMatchObject({ is: { "stamina/s": found }, clashes: [] });
    expect(go("now:a", {}, { "wallet/g": { n: 160, at: 9, read: true } }, { "wallet/g": { n: 320, at: 5 } }).is).toEqual({ "wallet/g": { n: 320, at: 5, found: 160 } });
    expect(go("now:a", {}, { "count/b": { n: 12, read: true, sure: true } }, { "count/b": { n: 30 } }).is).toEqual({ "count/b": { n: 30, found: { since: 12, sure: true } } });
    expect(go("about:a", {}, { "owned/x": { id: "x", level: 90 } }, { "owned/x": { id: "x", level: 80, typed: true } }, 50, 1).is).toEqual({ "owned/x": { id: "x", level: 80, typed: true } });
  });
  it("keeps a part that only a newer LODEST4R knows", () => {
    const m = merge("now:a", { version: 1, pieces: P({ "future/x": 1, "own/a": 1 }), odd: { "future/x": null } }, P({ "future/x": 1, "own/a": 1 }), { "own/a": 2 }, () => 30, 99);
    expect(valuesOf(m.pieces)).toEqual({ "future/x": 1, "own/a": 2 });
  });
  it("puts a game away on one device alone, unless everything typed for it goes too", () => {
    const was = { "packs/g": { on: true }, "account/a/packId": "g" };
    expect(go("self", was, was, { "account/a/packId": "g" })).toMatchObject({ is: was, news: false });
    expect(go("self", was, was, {}).is).toEqual({});
  });
  it("lets the person choose the other answer afterwards", () => {
    const s = { ...run(start(), T, { do: "own", accountId: acc, key: "town/rank", value: 4 }), clashes: [{ id: "c", of: `now:${acc}`, key: "own/town%2Frank", at: T, other: 7, when: T - 1 }] };
    expect(settle(s, "c", "this", shelf)).toMatchObject({ clashes: [], data: { [acc]: { own: { "town/rank": 4 } } } });
    expect(settle(s, "c", "other", shelf)).toMatchObject({ clashes: [], data: { [acc]: { own: { "town/rank": 7 } } } });
  });
});

describe("the locks", () => {
  it("treats a name the same however it is typed, and refuses weak passwords", () => {
    expect(["Himeros ", "ＨIMEROS", " himeros"].map(nameOf)).toEqual(["himeros", "himeros", "himeros"]);
    expect([wrongName("ab"), wrongName("x".repeat(41)), wrongName("Him")].map(Boolean)).toEqual([true, true, false]);
    expect(["short", "aaaaaaaaaaaa", "1234567890", "password123!", "Himeros2007!"].map((p) => Boolean(wrongPassword(p, "himeros")))).toEqual([true, true, true, true, true]);
    expect(wrongPassword("green lamp under water", "himeros")).toBe("");
  });
  it("works the same out of name and password every time, and nothing of it says what they were", async () => {
    const [a, b, c, d] = await Promise.all([fromPassword("Himeros", "green lamp under water"), fromPassword(" HIMEROS", "green lamp under water"), fromPassword("Himeros", "green lamp under wine"), fromPassword("Himeros2", "green lamp under water")]);
    expect([a.who, a.pass]).toEqual([b.who, b.pass]);
    expect(new Set([a.pass, c.pass, d.pass]).size).toBe(3);
    expect([a.who, a.pass]).toEqual([expect.stringMatching(/^[0-9a-f]{40}$/), expect.stringMatching(/^[A-Za-z0-9_-]{43}$/)]);
  });
  it("still opens every account that was ever made", async () => {
    // Whoever changes these two locks everybody out.
    const { who, pass } = await fromPassword("Himeros", "green lamp under water");
    expect([who, pass]).toEqual(["c8f1f38addcd097153dd19676a3b471b52a56c58", "-LTQhJBrpAd49JqHCYj55Q2h-Ykxa90YXABdI-dMdSs"]);
  });
  it("makes codes that can be read out and typed in sloppily", () => {
    const [r, i] = [newRecovery(), newInvite()];
    expect([grouped(r), grouped(i)]).toEqual([expect.stringMatching(/^(\w{5}-){4}\w{5}$/), expect.stringMatching(/^(\w{4}-){3}\w{4}$/)]);
    expect(readCode(` ${grouped(r).toLowerCase().replace(/0/g, "o").replace(/1/g, "l")} `, "recovery")).toBe(r);
    expect([readCode(i, "recovery"), readCode("", "invite"), readCode(`${i.slice(1)}!`, "invite")]).toEqual([null, null, null]);
  });
  it("opens a paper only as what it is, with the number it has", async () => {
    const [keys, other] = [await keysOf(random(32)), await keysOf(random(32))], name = await callIt(keys, "self"), p = { of: "self", form: 1, pieces: { "own/a": [1, "secret words"] as [number, unknown] } };
    const body = await writePaper(keys, name, 3, p);
    expect(body).not.toContain("secret");
    expect(await readPaper(keys, name, 3, body)).toEqual(p);
    const journal = await callIt(keys, "journal"), changed = `${body.slice(0, 40)}${body[40] === "A" ? "B" : "A"}${body.slice(41)}`;
    expect((await Promise.allSettled([readPaper(other, name, 3, body), readPaper(keys, name, 2, body), readPaper(keys, journal, 3, body), readPaper(keys, name, 3, changed)])).map((x) => x.status)).toEqual(Array(4).fill("rejected"));
    // Even the account itself can't put one paper in the place of another.
    const fake = await shut(keys.paper, `paper/${name}/4`, new Uint8Array([1, 2, 3]));
    await expect(readPaper(keys, name, 4, fake)).rejects.toThrow();
    await expect(open(keys.paper, "keys", body)).rejects.toThrow();
  });
});

/** A device with a store of its own. What it keeps stays when it is started anew. */
function device(server: ReturnType<typeof accountServer>, first: AppState = newState()) {
  const disk = { text: JSON.stringify(first), notes: new Map<string, string>(), kept: null as Kept | null };
  const host = { load: async () => ({ text: disk.text, previous: null }), save: async (t: string, base: number) => { if ((JSON.parse(disk.text) as AppState).rev !== base) return false; disk.text = t; return true; }, onOtherSave: () => {} } as unknown as Host;
  const ground: Ground = { way: server.way, keep: async (k) => { disk.kept = structuredClone(k); }, kept: async () => structuredClone(disk.kept), note: async (of, t) => void (t === null ? disk.notes.delete(of) : disk.notes.set(of, t)), notes: async () => Object.fromEntries(disk.notes) };
  const it = { disk, store: null as unknown as Store, keeper: null as unknown as Keeper, async begin() { it.store = new Store(host); await it.store.start(); it.keeper = new Keeper(it.store, ground, shelf); await it.keeper.open(); return it; }, do: (...a: Action[]) => it.store.do(...a), turn: () => it.keeper.turn(), get d() { return it.store.state.data[acc]!; } };
  return it.begin();
}
const P1 = "green lamp under water", P2 = "seven quiet doors";

describe("an account on several devices", () => {
  const two = async () => {
    const server = accountServer(), pc = await device(server, start()), me = await make(server.way, "Himeros", P1);
    await pc.keeper.come(me);
    await pc.do({ do: "typeStamina", accountId: acc, staminaId: pack.stamina[0]!.id, value: 120 }, { do: "setWallet", accountId: acc, currency: pack.currencies[0]!.id, amount: 1600 });
    await pc.turn();
    const { code } = await invite(pc.keeper.line!, pc.keeper.name, pc.keeper.data!), phone = await device(server);
    await phone.keeper.come(await comeIn(server.way, code), true);
    await phone.turn();
    return { server, pc, phone, me };
  };
  const [resin, gems] = [pack.stamina[0]!.id, pack.currencies[0]!.id];

  it("brings everything to a phone that comes in with a code, and nothing readable to the server", async () => {
    const { server, pc, phone } = await two();
    expect([phone.keeper.trouble, pc.keeper.trouble]).toEqual(["", ""]);
    expect(phone.d).toEqual(pc.d);
    expect([phone.store.state.accounts, Object.keys(phone.store.state.packs)]).toEqual([pc.store.state.accounts, ["genshin"]]);
    const all = server.heard.join("\n");
    for (const word of ["himeros", "Himeros", P1, "genshin", "1600", resin, gems]) expect(all).not.toContain(word);
    // The phone can't read the key out again, and hands out no codes.
    expect(phone.keeper.data).toBeUndefined();
  });
  it("carries changes both ways, and asks for nothing twice", async () => {
    const { server, pc, phone } = await two();
    await phone.do({ do: "spendStamina", accountId: acc, staminaId: resin, amount: 20 });
    await pc.do({ do: "setWallet", accountId: acc, currency: gems, amount: 1760 });
    expect([pc.keeper.waiting, phone.keeper.waiting]).toEqual([true, true]);
    await phone.turn(); await pc.turn(); await phone.turn();
    expect([pc.d.stamina[resin]!.value, phone.d.wallet[gems], pc.store.state.clashes ?? []]).toEqual([100, 1760, []]);
    expect([pc.keeper.waiting, phone.keeper.waiting]).toEqual([false, false]);
    const puts = server.asked.papers_put, { rev } = pc.store.state;
    await pc.turn(); await phone.turn(); await pc.turn();
    expect([server.asked.papers_put, pc.store.state.rev]).toEqual([puts, rev]);
  });
  it("loses nothing when another device is faster", async () => {
    const { server, pc, phone } = await two();
    await pc.do({ do: "own", accountId: acc, key: "town/rank", value: 4 });
    await phone.do({ do: "own", accountId: acc, key: "town/other", value: 5 });
    server.first = () => phone.turn();
    await pc.turn(); await phone.turn();
    for (const x of [pc, phone]) expect(x.d.own).toMatchObject({ "town/rank": 4, "town/other": 5 });
  });
  it("goes on without the internet, and sets both answers side by side afterwards", async () => {
    const { server, pc, phone } = await two();
    server.away = true;
    await phone.do({ do: "setWallet", accountId: acc, currency: gems, amount: 2000 });
    await phone.turn();
    expect([phone.keeper.trouble, phone.keeper.waiting, phone.d.wallet[gems]]).toEqual([expect.stringContaining("can't be reached"), true, 2000]);
    // Closed and opened again in between.
    await phone.begin();
    await new Promise((r) => setTimeout(r, 5));
    await pc.do({ do: "setWallet", accountId: acc, currency: gems, amount: 3000 });
    server.away = false;
    await pc.turn(); await phone.turn(); await pc.turn();
    for (const x of [pc, phone]) {
      expect(x.d.wallet[gems]).toBe(3000);
      expect(x.store.state.clashes).toMatchObject([{ key: `wallet/${gems}`, other: { n: 2000 } }]);
    }
    await phone.store.join((s) => ({ ...settle(s, s.clashes![0]!.id, "other", shelf), rev: s.rev + 1 }));
    await phone.turn(); await pc.turn();
    expect([pc.d.wallet[gems], pc.store.state.clashes ?? []]).toEqual([2000, []]);
  });
  it("never takes an emptied or damaged save for something thrown away", async () => {
    const { pc, phone } = await two();
    pc.disk.text = JSON.stringify(newState());
    await pc.begin(); await pc.turn(); await phone.turn();
    for (const x of [pc, phone]) expect(x.d.wallet[gems]).toBe(1600);
  });
  it("takes a restored backup for the person's own wish, on every device", async () => {
    const { pc, phone } = await two(), copy = backupText(pc.store.state);
    await pc.do({ do: "setWallet", accountId: acc, currency: gems, amount: 5 }, { do: "own", accountId: acc, key: "town/rank", value: 4 });
    await pc.turn();
    pc.store.restore(copy);
    await pc.turn(); await phone.turn();
    expect([phone.d.wallet[gems], phone.d.own]).toEqual([1600, {}]);
  });
  it("takes an account that was removed away everywhere, with all that was typed for it", async () => {
    const { pc, phone, server } = await two();
    await pc.do({ do: "addAccount", account: { id: "genshin-2", packId: pack.id, name: "Second", server: "asia" } }, { do: "own", accountId: "genshin-2", key: "town/rank", value: 9 });
    await pc.turn(); await phone.turn();
    expect(phone.store.state.data["genshin-2"]!.own).toEqual({ "town/rank": 9 });
    await pc.do({ do: "removeAccount", accountId: "genshin-2" });
    await pc.turn(); await phone.turn(); await pc.turn();
    for (const x of [pc, phone]) expect([x.store.state.accounts.map((a) => a.name), x.store.state.data["genshin-2"]]).toEqual([["Main"], undefined]);
    // Throwing something away is locked as well, so that the server can't make it up.
    expect([...[...server.people.values()][0]!.papers.values()].filter((p) => p.body === null)).toEqual([]);
  });
  it("brings together what a second PC held already, and says where both differ", async () => {
    const { server, pc } = await two(), other = await device(server, run(start(), Date.now() - 1e8, { do: "setWallet", accountId: acc, currency: gems, amount: 77 }, { do: "own", accountId: acc, key: "town/rank", value: 2 }));
    await other.keeper.come(await enter(server.way, " HIMEROS", P1));
    await other.turn(); await pc.turn();
    for (const x of [pc, other]) expect([x.d.wallet[gems], x.d.own, x.store.state.clashes]).toMatchObject([1600, { "town/rank": 2 }, [{ key: `wallet/${gems}`, other: { n: 77 } }]]);
  });
  it("says so when another device signed this one out, and keeps everything that is here", async () => {
    const { server, pc, phone } = await two();
    const came = await newPassword(server.way, "Himeros", P1, P2);
    await pc.keeper.renew(came.session);
    await phone.turn(); await pc.turn();
    expect([phone.keeper.name, phone.keeper.thrownOut, phone.d.wallet[gems], phone.disk.kept]).toEqual(["", true, 1600, null]);
    expect([pc.keeper.trouble, pc.keeper.name]).toEqual(["", "Himeros"]);
    await expect(enter(server.way, "Himeros", P1)).rejects.toThrow("don't belong together");
    // Signed in again, it goes on where it stopped.
    await phone.do({ do: "own", accountId: acc, key: "town/rank", value: 8 });
    await phone.keeper.come(await enter(server.way, "Himeros", P2), true);
    await phone.turn(); await pc.turn();
    expect([pc.d.own, pc.store.state.clashes ?? []]).toEqual([{ "town/rank": 8 }, []]);
  });
  it("knows what is only here, so that signing out on a phone loses nothing", async () => {
    const { server, phone } = await two(), only = () => phone.keeper.changed();
    expect(only()).toBe(false);
    // Whether this phone lets others look belongs to it alone.
    await phone.do({ do: "settings", change: { link: true } });
    expect([phone.keeper.waiting, only()]).toEqual([true, false]);
    await phone.do({ do: "own", accountId: acc, key: "town/rank", value: 8 });
    expect(only()).toBe(true);
    server.away = true; await phone.turn();
    expect(only()).toBe(true);
    server.away = false; await phone.turn();
    expect(only()).toBe(false);
    // Put back to what it was before anybody asked, it is no news either.
    await phone.do({ do: "own", accountId: acc, key: "town/rank", value: 9 }); expect(only()).toBe(true);
    await phone.do({ do: "own", accountId: acc, key: "town/rank", value: 8 }); expect(only()).toBe(false);
  });
  it.each([[false, 0], [true, expect.any(Number)]])("says when something never got to the account before another device signed this one out (%s)", async (typed, since) => {
    const { server, pc, phone } = await two();
    if (typed) await phone.do({ do: "own", accountId: acc, key: "town/rank", value: 8 });
    await pc.keeper.renew((await newPassword(server.way, "Himeros", P1, P2)).session);
    await phone.turn();
    expect([phone.keeper.thrownOut, phone.keeper.unsent]).toEqual([true, since]);
    expect(Boolean(phone.keeper.unsent)).toBe(typed);
  });
  it("lets somebody back in with the recovery code, and a new one takes its place", async () => {
    const { server, pc, me } = await two(), back = await comeBack(server.way, "himeros", me.recovery, P2);
    expect([...back.data]).toEqual([...me.data]);
    await pc.turn();
    expect(pc.keeper.thrownOut).toBe(true);
    const next = await newCodeFor(server.way, "Himeros", P2);
    await expect(comeBack(server.way, "Himeros", me.recovery, P1)).rejects.toThrow("don't belong together");
    expect([...(await comeBack(server.way, "Himeros", next, P1)).logins!]).toEqual([...me.logins!]);
  });
  it("erases everything on the server, and leaves what is on the device", async () => {
    const { server, pc } = await two();
    await erase(server.way, "Himeros", P1);
    await pc.turn();
    expect([server.people.size, server.sessions.size, pc.keeper.thrownOut, pc.d.wallet[gems]]).toEqual([0, 0, true, 1600]);
    await pc.keeper.come(await make(server.way, "Himeros", P2));
    await pc.turn();
    expect([pc.keeper.trouble, [...server.people.values()][0]!.papers.size > 0]).toEqual(["", true]);
  });
  it("refuses an older copy that the server may pass off as the newest", async () => {
    const { server, pc } = await two(), papers = [...server.people.values()][0]!.papers, old = new Map([...papers].map(([k, v]) => [k, { ...v }]));
    await pc.do({ do: "setWallet", accountId: acc, currency: gems, amount: 1 });
    await pc.turn();
    for (const [k, v] of old) papers.set(k, v);
    await pc.turn();
    expect([pc.keeper.trouble, pc.d.wallet[gems]]).toEqual([expect.stringContaining("older"), 1]);
  });
});

/** Somebody with fresh eyes found each of these on 2 January 2027. */
describe("what must not get lost", () => {
  const [gems] = [pack.currencies[0]!.id], banner = pack.banners[0]!.id, pause = () => new Promise((r) => setTimeout(r, 5)), set = (value: number, key = "x/1"): Action => ({ do: "own", accountId: acc, key, value });
  type Device = Awaited<ReturnType<typeof device>>;
  const pcs = async (second: AppState = newState()) => {
    const server = accountServer(), a = await device(server, start());
    await a.keeper.come(await make(server.way, "Himeros", P1));
    await a.do({ do: "setWallet", accountId: acc, currency: gems, amount: 1600 }); await a.turn();
    const more = async (s: AppState) => { const d = await device(server, s); await d.keeper.come(await enter(server.way, "Himeros", P1)); await d.turn(); return d; };
    const b = await more(second);
    await a.turn();
    return { server, a, b, more, me: [...server.people.values()][0]! };
  };
  const others = (d: Device) => (d.store.state.clashes ?? []).map((c) => [c.key, c.other]);
  const one = (uid: string, name: string, pull: string) => run(start(), T, { do: "editAccount", accountId: acc, name, server: "europe", uid }, { do: "importPulls", accountId: acc, banner, records: [[pull, T - 9e6, "Somebody", 5]] }, { do: "connect", accountId: acc, connectionId: pack.connections[0]!.id, warningAccepted: true });

  it("keeps two game accounts apart that only happen to be called the same here", async () => {
    const { a, more } = await pcs();
    await a.do({ do: "editAccount", accountId: acc, name: "Main", server: "europe", uid: "700000001" }, { do: "importPulls", accountId: acc, banner, records: [["1001", T, "Her", 5]] }); await a.turn();
    const d = await more(one("800000002", "Asia one", "9009"));
    await a.turn();
    for (const x of [a, d]) {
      expect(x.store.state.accounts.map((y) => [y.name, y.uid])).toEqual([["Main", "700000001"], ["Asia one", "800000002"]]);
      const [first, second] = x.store.state.accounts.map((y) => x.store.state.data[y.id]!.pulls[banner]!.map(([id]) => id));
      expect([first, second]).toEqual([["1001"], ["9009"]]);
    }
    // The saved login belongs to the second one, so nothing may ask with it in the name of the first.
    expect([Object.keys(d.store.state.connections), d.store.notice]).toEqual([[], expect.stringContaining("Asia one")]);
  });
  it("still takes the same game account on two PCs for one", async () => {
    const { a, more } = await pcs();
    await a.do({ do: "editAccount", accountId: acc, name: "Main", server: "europe", uid: "700000001" }); await a.turn();
    const d = await more(one("700000001", "My Genshin", "9009"));
    expect(d.store.state.accounts.length).toBe(1);
    expect(others(d)).toEqual([]);
    expect(d.store.state.accounts[0]!.name).toBe("My Genshin");
  });
  it("keeps every answer when two devices disagree about the same thing again and again", async () => {
    const { a, b } = await pcs();
    for (const [v, w] of [[10, 20], [30, 40]] as const) { await a.do(set(v)); await pause(); await b.do(set(w)); await a.turn(); await b.turn(); await a.turn(); }
    expect([a.d.own["x/1"], others(a)]).toEqual([40, [["own/x%2F1", 10], ["own/x%2F1", 30]]]);
    expect(others(b)).toEqual(others(a));
  });
  it.each([[403, "<html>blocked</html>"], [401, '{"message":"Invalid API key"}'], [400, '{"error_code":"validation_failed"}'], [429, "{}"]])("doesn't take a %i from something in between for being signed out", async (status, text) => {
    const { server, b } = await pcs();
    await b.do(set(4));
    (b.keeper.line as unknown as { session: { until: number } }).session.until = 0;
    server.between = (path) => (path.includes("refresh_token") ? { status, text } : undefined);
    await b.turn();
    expect([b.keeper.thrownOut, b.keeper.name, b.keeper.waiting]).toEqual([false, "Himeros", true]);
    server.between = undefined; await b.turn();
    expect([b.keeper.trouble, b.keeper.waiting]).toEqual(["", false]);
  });
  it("brings an account back that was removed elsewhere while somebody typed something for it here", async () => {
    const { a, b } = await pcs();
    await b.do(set(9)); await a.do({ do: "removeAccount", accountId: acc }); await a.turn(); await b.turn(); await a.turn();
    for (const x of [a, b]) expect([x.d.own["x/1"], x.d.wallet[gems], x.store.state.accounts.length]).toEqual([9, 1600, 1]);
    expect(b.store.notice).toContain("removed on another device");
  });
  it("lets it go when only the game's own numbers moved here", async () => {
    const { a, b } = await pcs(), gone: string[][] = [];
    b.keeper.dropped = (_, ids) => void gone.push(ids);
    await b.do({ do: "importStamina", accountId: acc, staminaId: pack.stamina[0]!.id, value: 20 } as Action); await a.do({ do: "removeAccount", accountId: acc }); await a.turn(); await b.turn();
    expect([b.store.state.accounts.length, gone]).toEqual([0, [[acc]]]);
  });
  it("leaves a game away that was taken off this PC, and its numbers stay", async () => {
    const { a, b } = await pcs();
    await a.do({ do: "removePack", packId: pack.id, data: "keep" }); await a.turn(); await b.turn(); await a.turn();
    expect([Object.keys(a.store.state.packs), a.d.wallet[gems], Object.keys(b.store.state.packs)]).toEqual([[], 1600, [pack.id]]);
    await a.do({ do: "addPack", pack, server: "europe" }); await a.turn();
    expect([Object.keys(a.store.state.packs), a.d.wallet[gems]]).toEqual([[pack.id], 1600]);
  });
  it("goes back to an earlier day with everything, also with what wasn't there yet", async () => {
    const { a, b, me } = await pcs();
    me.morning.clear();
    await a.do({ do: "importPulls", accountId: acc, banner, records: [["1001", T, "Wrong", 5]] }, { do: "setWallet", accountId: acc, currency: gems, amount: 7 }, { do: "map", accountId: acc, change: { map: "saw", ids: ["p1"] } as never }); await a.turn();
    await a.keeper.back("2027-01-02"); await b.turn();
    for (const x of [a, b]) expect([x.d.wallet[gems], x.d.pulls[banner] ?? [], x.d.map?.seen ?? []]).toEqual([1600, [], []]);
  });
  it("stays signed in where the password was changed, whatever is being sent at that moment", async () => {
    const { server, a } = await pcs();
    const going = a.keeper.hold(async () => { const came = await newPassword(server.way, "Himeros", P1, P2); await a.do(set(1)); await a.turn(); return came.session; });
    await going; await a.turn();
    expect([a.keeper.name, a.keeper.thrownOut, a.keeper.trouble]).toEqual(["Himeros", false, ""]);
  });
  it("takes a plan nobody touched for no answer at all", async () => {
    const plan = { until: "2027-02-01", extra: 3 }, { b } = await pcs(run(start(), T, { do: "setPlan", accountId: acc, change: plan }));
    expect([b.d.plan, others(b)]).toMatchObject([plan, []]);
    const x = await pcs(); await x.a.do({ do: "setPlan", accountId: acc, change: plan }); await x.a.turn();
    const c = await x.more(start());
    expect([c.d.plan, others(c)]).toMatchObject([plan, []]);
  });
  it("asks nobody to choose between two things they never typed differently on two devices", async () => {
    const { server, a, b } = await pcs();
    // The answer to what was sent got lost, and then something else is typed on the same PC.
    await a.do(set(2000)); server.between = (path) => (path.includes("papers_put") ? { status: 0, text: "", after: true } : undefined); await a.turn(); server.between = undefined;
    await pause(); await a.do(set(3000)); await a.turn();
    expect([a.d.own["x/1"], others(a)]).toEqual([3000, []]);
    // Two PCs read the same monthly record of the game, one a little later.
    const read = (amount: number) => ({ do: "importEarned", accountId: acc, months: { "2027-01": [{ currency: gems, amount }] } }) as Action;
    await b.turn(); await a.do(read(900)); await pause(); await b.do(read(960)); await a.turn(); await b.turn();
    expect(others(b)).toEqual([]);
  });
  it("takes an older copy of the saved file for older, and not for the person's wish", async () => {
    const { a, b } = await pcs(), old = a.disk.text;
    await a.do(set(2)); await a.turn(); await b.turn();
    a.disk.text = old; await a.begin(); await a.turn(); await b.turn();
    for (const x of [a, b]) expect(x.d.own["x/1"]).toBe(2);
    // And from there it goes on as always.
    await a.begin(); await b.do({ do: "removeAccount", accountId: acc }); await b.turn(); await a.turn();
    expect(a.store.state.accounts).toEqual([]);
  });
  it("lets the account count where this device lost its note of what both agreed on", async () => {
    const { a, b } = await pcs();
    await a.do(set(1)); await a.turn(); await b.turn();
    b.disk.notes.delete(`now:${acc}`);
    await a.do(set(2)); await a.turn(); await pause(); await b.begin(); await b.turn();
    expect([b.d.own["x/1"], others(b)]).toEqual([2, [["own/x%2F1", 1]]]);
  });
  it("is helped by signing out and in when the account holds something older, as it says", async () => {
    const { server, a, me } = await pcs(), old = new Map([...me.papers].map(([k, v]) => [k, { ...v }]));
    await a.do(set(1)); await a.turn(); for (const [k, v] of old) me.papers.set(k, v);
    await a.turn(); expect(a.keeper.trouble).toContain("older");
    await a.keeper.out(); await a.keeper.come(await enter(server.way, "Himeros", P1)); await a.turn();
    expect([a.keeper.trouble, a.d.own["x/1"]]).toEqual(["", 1]);
  });
  it("takes no locked logins along once they were switched off, whoever still adds one", async () => {
    const { a, b } = await pcs(), login = { at: 1, mark: "m", text: "LOCKED", via: acc };
    await a.do({ do: "settings", change: { keepLogins: true } }); await a.turn(); await b.turn();
    await a.do({ do: "safeLogin", slot: `${acc}_x`, is: login }); await b.do({ do: "settings", change: { keepLogins: false } });
    for (const x of [b, a, b, a]) await x.turn();
    expect([a.store.state.settings.keepLogins, a.store.state.safe, b.store.state.safe]).toEqual([false, undefined, undefined]);
    for (const x of [a, b]) expect(x.disk.notes.get("self")).not.toContain("LOCKED");
  });
  it("writes nothing down any more once somebody signed out, and sends first what is on its way", async () => {
    const { server, b } = await pcs();
    let go!: () => void;
    const gate = new Promise<void>((r) => { go = r; }), { way } = b.keeper.ground;
    (b.keeper.line as unknown as { way: typeof way }).way = async (p, x, h) => { const r = await server.way(p, x, h); if (p.includes("papers_put")) await gate; return r; };
    await b.do(set(4)); const first = b.turn(); await pause();
    // Whoever asks again meanwhile waits for the same answer.
    let done = false; const second = b.turn().then(() => { done = true; }); await pause(); expect(done).toBe(false);
    await b.keeper.out(true); b.disk.notes.clear(); go(); await first; await second;
    expect([b.disk.notes.size, b.keeper.name, b.keeper.trouble]).toEqual([0, "", ""]);
  });
  it("believes no server that says everything was thrown away", async () => {
    const { a, me } = await pcs();
    await a.do(set(5)); await a.turn();
    for (const p of me.papers.values()) Object.assign(p, { version: p.version + 1, body: null });
    await a.turn();
    expect([a.store.state.accounts.length, a.d.own["x/1"], a.d.wallet[gems]]).toEqual([1, 5, 1600]);
    expect(a.keeper.trouble).not.toBe("");
  });
});

describe("many changes on many devices", () => {
  // Always the same throw of the dice, so that a failure can be looked at again.
  const dice = (seed: number) => () => { seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648; return seed / 2_147_483_648; };
  it.each([1, 2, 3, 4, 5, 6])("ends the same everywhere, and keeps the last word of everything (%i)", async (seed) => {
    const roll = dice(seed), pick = <X>(l: X[]) => l[Math.floor(roll() * l.length)]!, server = accountServer(), secrets = { data: random(32) };
    // Without a password this once, because the sums for it are slow on purpose.
    const person = { pass: "p", proof: "", locks: {}, papers: new Map(), logins: new Map(), morning: new Map() };
    server.people.set("me", person);
    const all = [await device(server, start()), await device(server), await device(server)];
    for (const [i, x] of all.entries()) {
      server.sessions.set(`s${i}`, { who: "me", password: true });
      await x.keeper.come({ name: "me", session: { token: `s${i}`, again: "", until: Date.now() + 9e6 }, ...secrets });
      await x.turn();
    }
    const last = new Map<string, number>();
    let n = 0;
    for (let i = 0; i < 120; i++) {
      const x = pick(all), what = roll();
      if (what < 0.55) {
        const key = `town/${Math.floor(roll() * 12)}`, value = ++n;
        last.set(key, value);
        await x.do({ do: "own", accountId: acc, key, value });
        // Every change has a moment of its own.
        await new Promise((r) => setTimeout(r, 2));
      } else if (what < 0.65) await x.do({ do: "setGoal", accountId: acc, goal: { id: `g${Math.floor(roll() * 6)}`, name: "G", level: ++n, gear: 1, skills: 1 } });
      else if (what < 0.7) await x.do({ do: "removeGoal", accountId: acc, id: `g${Math.floor(roll() * 6)}` });
      else if (what < 0.75) await x.begin();
      else if (what < 0.8) { server.away = true; await x.turn(); server.away = false; }
      else await x.turn();
      // It is written down when something was changed, as it is every few seconds while nobody answers.
      for (const y of all) await y.keeper.tick(y.keeper.waiting ? Date.now() + 5000 : 0).catch(() => {});
    }
    for (let i = 0; i < 3; i++) for (const x of all) await x.turn();
    const [a, b, c] = all.map((x) => JSON.parse(JSON.stringify({ ...x.store.state, rev: 0, active: 0, sync: 0 })));
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(all.map((x) => x.keeper.trouble)).toEqual(["", "", ""]);
    for (const [key, value] of last) expect([key, all[0]!.d.own[key]]).toEqual([key, value]);
    // And once everything is the same, nobody sends anything any more.
    const puts = server.asked.papers_put;
    for (const x of all) await x.turn();
    expect(server.asked.papers_put).toBe(puts);
  });
});
