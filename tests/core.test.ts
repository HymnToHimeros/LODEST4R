import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { pieceScore, affordable, chanceFeatured, chanceWithin, chanceOnPull, comesBack, mostPulls, nextReset, resetShare, staminaNow, duration } from "../app/core/calc";
import { checkPack, isNewer } from "../app/core/pack";
import { act, backupText, isOn, newState, readState, viewForApp, visibleLeaks, type Action } from "../app/core/state";
import type { AppState, CounterDef, GamePack, Leak } from "../app/core/types";

const load = (f: string) => JSON.parse(readFileSync(join(__dirname, "..", "games", f), "utf8"));
const pack = (f: string): GamePack => {
  const r = checkPack(load(f));
  if ("problems" in r) throw new Error(r.problems.join(" "));
  return r.pack;
};
const lantern = pack("_test/lantern-reach.json");
const lantern2 = pack("_test/lantern-reach.update.json");
const orchard = pack("_test/iron-orchard.json");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => {
  const p = join(d, f);
  if (["target", "gen", "icons"].includes(f)) return [];
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const genshin = pack("genshin/game.json");
const T = Date.UTC(2026, 11, 27, 18, 0);
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), s);
const acc = "lantern-reach-main";

describe("slotting games in", () => {
  it("accepts every bundled piece, including the template", () => {
    expect(() => pack("_template/game.json")).not.toThrow();
  });
  it("adds, switches off, updates and removes", () => {
    let s = run(newState(), { do: "addPack", pack: lantern }, { do: "addPack", pack: orchard });
    expect(Object.keys(s.packs)).toHaveLength(2);
    s = run(s, { do: "togglePack", packId: "lantern-reach", on: false });
    expect(s.packs["lantern-reach"]!.enabled).toBe(false);
    s = run(s, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 50 }, { do: "updatePack", pack: lantern2 });
    expect(s.packs["lantern-reach"]!.pack.version).toBe("1.1.0");
    expect(s.data[acc]!.stamina.oil!.value).toBe(50);
    s = run(s, { do: "removePack", packId: "lantern-reach", data: "delete" });
    expect(s.packs["lantern-reach"]).toBeUndefined();
    expect(s.data[acc]).toBeUndefined();
    expect(s.packs["iron-orchard"]).toBeDefined();
  });
  it("brings kept data back when a game returns", () => {
    const s = run(newState(), { do: "addPack", pack: lantern }, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 77 },
      { do: "removePack", packId: "lantern-reach", data: "keep" }, { do: "addPack", pack: lantern });
    expect(s.data[acc]!.stamina.oil!.value).toBe(77);
    expect(s.accounts).toHaveLength(1);
  });
  it("won't go back to an older version", () => {
    const s = run(newState(), { do: "addPack", pack: lantern2 });
    expect(act(s, { do: "updatePack", pack: lantern }, T)).toBe(s);
    expect(isNewer("1.10.0", "1.9.9")).toBe(true);
  });
  it("refuses broken pieces with reasons", () => {
    for (const broken of [null, [], {}, { ...lantern, schema: 2 }, { ...lantern, stamina: [{ id: "x", name: "X", cap: 0, secondsPerPoint: 1 }] },
      { ...lantern, checklist: [{ id: "a", name: "A", reset: "nope" }] }, { ...lantern, banners: [] }, { ...lantern, glow: "url(x)" }, { ...lantern, id: "../x" }]) {
      const r = checkPack(broken);
      expect("problems" in r && r.problems.length).toBeGreaterThan(0);
    }
  });
});

describe("numbers", () => {
  const oil = lantern.stamina[0]!;
  it("counts stamina forward and stops at the cap", () => {
    const e = { value: 100, at: T, source: "typed" as const };
    expect(staminaNow(oil, e, T + 419_000)!.value).toBe(100);
    expect(staminaNow(oil, e, T + 420_000)!.value).toBe(101);
    expect(staminaNow(oil, e, T + 1e9)!.value).toBe(180);
    expect(staminaNow(oil, { ...e, value: 250 }, T + 1e9)!.value).toBe(250);
    expect(staminaNow(oil, undefined, T)).toBeNull();
  });
  it("finds resets on the server's clock", () => {
    const [day, week] = lantern.resets;
    // 18:00 UTC is 13:00 in the West and already 02:00 on Monday in the East.
    expect(nextReset(day!, -5, T)).toBe(Date.UTC(2026, 11, 28, 9));
    expect(nextReset(day!, 8, T)).toBe(Date.UTC(2026, 11, 27, 20));
    expect(nextReset(week!, 8, T)).toBe(Date.UTC(2026, 11, 27, 20));
    expect(nextReset(week!, -5, T)).toBe(Date.UTC(2026, 11, 28, 9));
    expect(nextReset(week!, -5, Date.UTC(2026, 11, 28, 9))).toBe(Date.UTC(2027, 0, 4, 9));
  });
  it("knows how far through the day it is", () => {
    const day = lantern.resets[0]!;
    expect(resetShare(day, -5, Date.UTC(2026, 11, 28, 9))).toBe(0);
    expect(resetShare(day, -5, Date.UTC(2026, 11, 28, 21))).toBe(0.5);
  });
  it("brings a tick back at the next reset, or after its own wait", () => {
    const at = (c: string) => comesBack(genshin.checklist.find((x) => x.id === c)!, genshin.resets, 1, T);
    expect(at("commissions")).toBe(Date.UTC(2026, 11, 28, 3));
    expect(at("abyss")).toBe(Date.UTC(2027, 0, 16, 3));
    expect(at("theater")).toBe(Date.UTC(2027, 0, 1, 3));
    // The check-in runs on its own clock, whatever the server.
    expect(at("check-in")).toBe(Date.UTC(2026, 11, 28, 16));
    expect(at("expeditions")).toBe(T + 20 * 3_600_000);
  });
  it("crosses a monthly reset cleanly", () => {
    const abyss = genshin.resets.find((r) => r.id === "abyss")!;
    const t = Date.UTC(2027, 0, 16, 3);
    expect(nextReset(abyss, 1, t - 1)).toBe(t);
    expect(nextReset(abyss, 1, t)).toBe(Date.UTC(2027, 1, 16, 3));
    expect(resetShare(abyss, 1, t)).toBe(0);
  });
  it("follows a cycle of any number of days, before and after the day it is counted from", () => {
    const r = { id: "trial", name: "Trial", every: "days" as const, days: 14, from: "2026-12-25", hour: 4 };
    expect(nextReset(r, 1, T)).toBe(Date.UTC(2027, 0, 8, 3));
    expect(nextReset(r, 1, Date.UTC(2027, 0, 8, 3))).toBe(Date.UTC(2027, 0, 22, 3));
    expect(nextReset(r, 1, Date.UTC(2026, 11, 25, 2, 59))).toBe(Date.UTC(2026, 11, 25, 3));
    expect(resetShare(r, 1, Date.UTC(2027, 0, 1, 3))).toBe(0.5);
    const with_ = (x: object) => checkPack({ ...lantern, resets: [...lantern.resets, { ...r, ...x }] });
    expect("pack" in with_({})).toBe(true);
    for (const x of [{ days: 0 }, { from: "soon" }, { from: undefined }]) expect("problems" in with_(x)).toBe(true);
  });
  it("spends stamina without losing the part already ticked", () => {
    let s = act(newState(), { do: "addPack", pack: genshin }, T);
    const a = "genshin-main";
    s = act(s, { do: "typeStamina", accountId: a, staminaId: "resin", value: 100 }, T);
    s = act(s, { do: "spendStamina", accountId: a, staminaId: "resin", amount: 40 }, T + 12 * 60_000);
    expect(staminaNow(genshin.stamina[0]!, s.data[a]!.stamina.resin, T + 12 * 60_000)!.value).toBe(61);
    expect(staminaNow(genshin.stamina[0]!, s.data[a]!.stamina.resin, T + 16 * 60_000)!.value).toBe(62);
    expect(act(s, { do: "spendStamina", accountId: a, staminaId: "resin", amount: 160 }, T + 16 * 60_000)).toBe(s);
  });
  it("works out pull chances", () => {
    const c = lantern.banners[0]!.counters[0]!;
    expect(chanceWithin(c, 0, 1)).toBeCloseTo(0.008);
    expect(chanceWithin(c, 0, 2)).toBeCloseTo(1 - 0.992 ** 2);
    expect(chanceOnPull(c, 66)).toBeCloseTo(0.068);
    expect(chanceWithin(c, 79, 1)).toBe(1);
    expect(chanceWithin(c, 0, 80)).toBe(1);
    expect(chanceWithin(c, 0, 0)).toBe(0);
  });
  it("matches Genshin's published averages", () => {
    // Published: 1.6% for 5-star characters and 1.85% for weapons, counting the guarantee.
    const average = (c: CounterDef) => {
      let left = 1, pulls = 0;
      for (let i = 1; i <= c.hard; i++) { pulls += left; left *= 1 - chanceOnPull(c, i); }
      return 1 / pulls;
    };
    const [character, weapon] = genshin.banners.map((b) => b.counters[0]!);
    expect(average(character!)).toBeCloseTo(0.016, 3);
    expect(average(weapon!)).toBeCloseTo(0.0185, 3);
  });
  it("allows for losing the featured one first", () => {
    const c = genshin.banners[0]!.counters[0]!;
    expect(chanceFeatured(c, 0, false, 1)).toBeCloseTo(0.006 * 0.55);
    expect(chanceFeatured(c, 0, false, 2)).toBeCloseTo(0.0033 + 0.994 * 0.0033 + 0.006 * 0.45 * 0.006, 8);
    expect(chanceFeatured(c, 89, true, 1)).toBe(1);
    expect(chanceFeatured(c, 89, false, 1)).toBeCloseTo(0.55);
    expect(chanceFeatured(c, 0, false, 179)).toBeLessThan(1);
    expect(chanceFeatured(c, 0, false, 180)).toBeCloseTo(1, 10);
    expect(mostPulls(c, 41, false)).toBe(139);
    expect(mostPulls(c, 41, true)).toBe(49);
    expect(affordable(genshin.banners[0]!, { primogems: 1700, intertwined: 5, acquaint: 9 })).toBe(15);
  });
  it("agrees with playing the banner out many times", () => {
    const c = genshin.banners[0]!.counters[0]!;
    let seed = 7;
    const roll = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    let wins = 0;
    const runs = 40_000;
    for (let r = 0; r < runs; r++) {
      let since = 41, sure = false;
      for (let i = 0; i < 70; i++) {
        if (roll() >= chanceOnPull(c, ++since)) continue;
        if (sure || roll() < 0.55) { wins++; break; }
        sure = true;
        since = 0;
      }
    }
    expect(wins / runs).toBeCloseTo(chanceFeatured(c, 41, false, 70), 1.9);
  });
  it("remembers a lost featured one", () => {
    const key = "character/five";
    let s = run(newState(), { do: "addPack", pack: genshin }, { do: "setCounter", accountId: "genshin-main", key, pulls: 70 }, { do: "hit", accountId: "genshin-main", key, featured: false });
    expect(s.data["genshin-main"]).toMatchObject({ counters: { [key]: 0 }, guaranteed: { [key]: true } });
    s = run(s, { do: "hit", accountId: "genshin-main", key, featured: true });
    expect(s.data["genshin-main"]!.guaranteed[key]).toBe(false);
  });
  it("writes times plainly", () => {
    expect(duration(90 * 60_000)).toBe("1h 30m");
    expect(duration(-5)).toBe("0m");
  });
});

describe("rules that don't bend", () => {
  const on: Action = { do: "connect", accountId: acc, connectionId: "practice-login", warningAccepted: true };
  const base = run(newState(), { do: "addPack", pack: lantern });
  it("keeps connections off until their own warning is accepted", () => {
    expect(isOn(base, acc, "practice-login")).toBe(false);
    expect(isOn(run(base, { ...on, warningAccepted: false }), acc, "practice-login")).toBe(false);
    expect(isOn(run(base, on), acc, "practice-login")).toBe(true);
  });
  it("never turns one on by updating, restoring or re-adding", () => {
    expect(isOn(run(base, { do: "updatePack", pack: lantern2 }), acc, "practice-login")).toBe(false);
    expect(isOn(readState(backupText(run(base, on)))!, acc, "practice-login")).toBe(false);
    expect(isOn(run(base, on, { do: "removePack", packId: "lantern-reach", data: "keep" }, { do: "addPack", pack: lantern }), acc, "practice-login")).toBe(false);
  });
  it("asks before an import replaces something typed", () => {
    const imp: Action = { do: "importStamina", accountId: acc, staminaId: "oil", value: 120, at: T };
    const s = run(base, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 60 }, imp);
    expect(s.data[acc]!.stamina.oil!.value).toBe(60);
    expect(run(s, { do: "settlePending", accountId: acc, staminaId: "oil", take: "import" }).data[acc]!.stamina.oil!.value).toBe(120);
    expect(run(s, { do: "settlePending", accountId: acc, staminaId: "oil", take: "mine" }).data[acc]!.stamina.oil!.value).toBe(60);
  });
  it("takes the next point for the same number, as nobody types in how far it was", () => {
    const half = T + lantern.stamina[0]!.secondsPerPoint * 500, typed = run(base, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 60 });
    const read = (value: number) => act(typed, { do: "importStamina", accountId: acc, staminaId: "oil", value, at: half }, half).data[acc]!;
    expect(read(61)).toMatchObject({ stamina: { oil: { value: 61, source: "imported" } }, pending: {} });
    expect([62, 59].map((n) => [read(n).stamina.oil!.source, read(n).pending.oil?.value])).toEqual([["typed", 62], ["typed", 59]]);
    // What stands still doesn't get there by itself.
    const full = run(base, { do: "typeStamina", accountId: acc, staminaId: "oil", value: lantern.stamina[0]!.cap });
    expect(act(full, { do: "importStamina", accountId: acc, staminaId: "oil", value: lantern.stamina[0]!.cap + 1, at: half }, half).data[acc]!.stamina.oil!.source).toBe("typed");
  });
  it("asks before an import replaces typed savings or a typed counter", () => {
    const [banner] = lantern.banners;
    const key = `${banner!.id}/${banner!.counters[0]!.id}`;
    const currency = banner!.pays[0]!.currency;
    const found: Action[] = [{ do: "importWallet", accountId: acc, currency, amount: 900 }, { do: "importCount", accountId: acc, key, found: { since: 12 } }];
    // Nothing typed: it just comes in, and may change again.
    let s = run(base, ...found, { do: "importWallet", accountId: acc, currency, amount: 700 });
    expect([s.data[acc]!.wallet[currency], s.data[acc]!.counters[key]]).toEqual([700, 12]);
    s = run(base, { do: "setWallet", accountId: acc, currency, amount: 50 }, { do: "setCounter", accountId: acc, key, pulls: 3 }, ...found);
    expect(s.data[acc]).toMatchObject({ wallet: { [currency]: 50 }, walletPending: { [currency]: 900 }, counters: { [key]: 3 }, countPending: { [key]: { since: 12 } } });
    expect(run(s, { do: "settleWallet", accountId: acc, currency, take: "mine" }).data[acc]).toMatchObject({ wallet: { [currency]: 50 }, walletPending: {} });
    expect(run(s, { do: "settleWallet", accountId: acc, currency, take: "import" }).data[acc]).toMatchObject({ wallet: { [currency]: 900 }, walletPending: {} });
    // Things the game doesn't have are ignored.
    expect(act(base, { do: "importWallet", accountId: acc, currency: "nope", amount: 1 }, T)).toBe(base);
  });
  it("hides leaks everywhere unless switched on", () => {
    const leaks = load("_test/leaks.json") as Leak[];
    const s = run(base, { do: "setLeaks", leaks });
    expect(visibleLeaks(s)).toHaveLength(0);
    expect(visibleLeaks(run(s, { do: "settings", change: { showLeaks: true } }))).toHaveLength(2);
  });
  it("shows a connected app only what it was granted", () => {
    const s = run(base, on, { do: "addPack", pack: orchard }, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 5 },
      { do: "setLeaks", leaks: load("_test/leaks.json") }, { do: "settings", change: { showLeaks: true } },
      { do: "grant", grant: { id: "g", appName: "Tool", packIds: ["lantern-reach"], keyHash: "x", scopes: ["stamina"] } });
    const v = viewForApp(s, "g")!;
    expect(v.games.map((g) => g.id)).toEqual(["lantern-reach"]);
    expect(v.leaks).toHaveLength(0);
    expect(JSON.stringify(v)).not.toMatch(/practice-login|connections|checklist|savings/);
    expect(viewForApp(run(s, { do: "revoke", grantId: "g" }), "g")).toBeNull();
  });
  it("takes out a piece from an older version but keeps what was typed", () => {
    const s = run(base, { do: "typeStamina", accountId: acc, staminaId: "oil", value: 9 });
    const old = JSON.parse(JSON.stringify(s));
    delete old.packs["lantern-reach"].pack.pullWords;
    delete old.data[acc].wallet;
    const back = readState(JSON.stringify(old))!;
    expect(back.packs).toEqual({});
    expect(back.data[acc]).toMatchObject({ stamina: { oil: { value: 9 } }, wallet: {} });
  });
  it("refuses a damaged save", () => {
    expect(readState("{")).toBeNull();
    expect(readState("{}")).toBeNull();
  });
  it("keeps the parts of the design apart, and apart from the code", () => {
    const root = join(__dirname, "..");
    // Windows writes folders with a backslash.
    const place = (p: string) => relative(root, p).replaceAll("\\", "/");
    const imports = (dir: string) => walk(join(root, dir)).filter((f) => /\.tsx?$/.test(f)).flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(/(?:from|import|glob[^(]*\()\s*"(\.[^"]+)"/g)].map((m) => ({ from: place(f), to: place(join(dirname(f), m[1]!)) })));
    const wrong = [
      // The design never reaches into the code or the games.
      ...imports("design").filter((i) => !i.to.startsWith("design/")),
      // Screens don't know any skin or sample. A skin knows only the shape it has to fill.
      ...imports("design/screens").filter((i) => !i.to.startsWith("design/screens/")),
      ...imports("design/skins").filter((i) => i.from !== "design/skins/index.ts" && i.to !== "design/screens/types" && !i.to.startsWith(dirname(i.from) + "/")),
      // The app may wear the design, but never its samples.
      ...imports("app").filter((i) => /^design\/(samples|preview|map\/(sample|preview))/.test(i.to)),
      // The map screens stand alone, and so do their sums.
      ...imports("design/map").filter((i) => !i.from.startsWith("design/map/preview/") && !i.to.startsWith("design/map/")),
      // The base's rules know nothing about how anything looks.
      ...imports("app/core").filter((i) => !i.to.startsWith("app/core/")),
    ];
    expect(wrong).toEqual([]);
  });
  it("keeps every game's name out of the base", () => {
    const names = /genshin|star ?rail|zenless|wuthering|endfield|silver palace|hoyo|lantern reach|iron orchard|\bresin\b/i;
    const root = join(__dirname, "..", "app");
    const hits = walk(root).filter((f) => /\.(tsx?|rs|html|css)$/.test(f) && names.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});

describe("scoring a piece", () => {
  const best = { "CRIT Rate%": 4, "CRIT DMG%": 8, "HP%": 5, HP: 300 };
  const piece = (main: [string, string], ...subs: [string, string, number][]) => ({ slot: "", name: "", set: "", rarity: 5, level: 20, main, subs });
  it("counts only wanted extra stats, against the best one possible", () => {
    // Two wanted stats: one roll each at the start and five more, so seven good rolls are perfect.
    expect(pieceScore(piece(["HP", "4,780"], ["CRIT Rate", "8.0%", 0], ["CRIT DMG", "12.0%", 0], ["HP", "300", 0]), ["CRIT Rate%", "CRIT DMG%"], best)).toBeCloseTo(3.5 / 7);
    expect(pieceScore(piece(["CRIT Rate", "31.1%"], ["CRIT DMG", "48.0%", 0]), ["CRIT Rate%", "CRIT DMG%"], best)).toBe(1);
    expect(pieceScore(piece(["HP", "1,000"], ["HP", "300", 0]), ["HP%"], best)).toBe(0);
    expect(pieceScore(piece(["HP", "1,000"]), [], best)).toBeNull();
  });
});
