import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chanceFeatured } from "../app/core/calc";
import { byDay } from "../app/core/journal";
import { checkPack } from "../app/core/pack";
import { pullOnce, type Stand } from "../app/core/rehearse";
import { choresOf, learn, lengthOf, planRoute } from "../app/core/route";
import { pace, savingsLog } from "../app/core/savings";
import { act, emptyData, newState, readState, type Action } from "../app/core/state";
import type { AppState, Chore, GamePack, PullRecord } from "../app/core/types";
import { readGenshin, readStarRail, readZenless } from "../connections/hoyolab/diary";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
const pack = load("genshin");
const T = new Date(2026, 11, 28, 12).getTime();
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const id = "genshin-main";
const run = (s: AppState, t: number, ...a: Action[]) => a.reduce((x, y) => act(x, y, t), s);
const fresh = run(newState(), T, { do: "addPack", pack, server: "europe" });

const chore = (c: Partial<Chore> & { id: string }): Chore => ({ packId: "a", accountId: "a-main", what: "item", name: c.id, why: "", minutes: 5, count: 1, worth: 10, ends: T + DAY, ...c });

describe("the route for the time there is", () => {
  it("never takes longer than there is, with every start counted", () => {
    const starts = { a: 2, b: 3 };
    const all = [chore({ id: "x" }), chore({ id: "y", minutes: 8, worth: 14 }), chore({ id: "z", packId: "b", minutes: 4, worth: 30 }), chore({ id: "w", packId: "b", minutes: 12, worth: 9 }), chore({ id: "out", minutes: 1, worth: 3, outside: true })];
    for (let m = 1; m <= 60; m++) expect(lengthOf(planRoute(all, starts, m), starts)).toBeLessThanOrEqual(m);
    expect(planRoute(all, starts, 8).map((c) => c.id)).toEqual(["out", "z"]);
    expect(planRoute(all, starts, 60)).toHaveLength(5);
  });
  it("finds the best there is, compared with trying everything", () => {
    const starts = { a: 2, b: 3 };
    let seed = 5; const rnd = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    const all = Array.from({ length: 9 }, (_, i) => chore({ id: `c${i}`, packId: i % 2 ? "a" : "b", minutes: 1 + rnd(9), worth: 1 + rnd(20) }));
    const worth = (list: Chore[]) => list.reduce((n, c) => n + c.worth, 0);
    for (const m of [6, 13, 21, 30]) {
      let best = 0;
      for (let bits = 0; bits < 512; bits++) { const pick = all.filter((_, i) => bits & (1 << i)); if (lengthOf(pick, starts) <= m) best = Math.max(best, worth(pick)); }
      expect(worth(planRoute(all, starts, m))).toBe(best);
    }
  });
  it("goes first where something is lost soonest, and puts the same thing together", () => {
    const steps = planRoute([chore({ id: "late", ends: T + 9 * DAY }), chore({ id: "run", packId: "b", ends: T + HOUR }), chore({ id: "run", packId: "b", ends: T + HOUR })], {}, 60);
    expect(steps.map((c) => [c.id, c.count, c.minutes])).toEqual([["run", 2, 10], ["late", 1, 5]]);
  });
  it("offers what is open, and not what is done", () => {
    const s = run(fresh, T, { do: "typeStamina", accountId: id, staminaId: "resin", value: 200 });
    const names = (x: AppState) => choresOf(pack, x.accounts[0]!, x.data[id]!, {}, T).map((c) => c.id);
    expect(names(s)).toContain("stamina-resin");
    expect(names(s)).toContain("commissions");
    const ticked = run(s, T, { do: "check", accountId: id, itemId: "commissions", count: pack.checklist.find((c) => c.id === "commissions")!.times ?? 1 });
    expect(names(ticked)).not.toContain("commissions");
  });
  it("learns how long somebody takes, but not from a phone call in between", () => {
    const c = chore({ id: "x", count: 2, minutes: 10 });
    expect(learn({}, c, 16)).toEqual({ "a/x": [8] });
    expect(learn({}, c, 200)).toEqual({});
    expect(learn({ "a/x": [1, 2, 3, 4, 5, 6, 7] }, c, 10)["a/x"]).toHaveLength(7);
  });
  it("ticks a step off, but leaves a number a connection reads alone", () => {
    const step = (c: Partial<Chore> & { id: string }) => ({ ...chore(c), packId: "genshin", accountId: id });
    const route = { began: T, minutes: 20, at: 0, since: T, steps: [step({ id: "stamina-resin", what: "stamina", spends: 20, count: 2 }), step({ id: "check-in" })] };
    const typed = run(fresh, T, { do: "typeStamina", accountId: id, staminaId: "resin", value: 100 }, { do: "route", route });
    const one = run(typed, T, { do: "step", how: "yes" });
    expect(one.data[id]!.stamina.resin!.value).toBe(60);
    const two = run(one, T, { do: "step", how: "yes" });
    expect([two.data[id]!.checks["check-in"], two.route!.ended]).toEqual([T, T]);
    const read = run(fresh, T, { do: "importStamina", accountId: id, staminaId: "resin", value: 100, at: T }, { do: "route", route }, { do: "step", how: "yes" });
    expect(read.data[id]!.stamina.resin!.value).toBe(100);
    expect(run(typed, T, { do: "step", how: "left" }).data[id]!.stamina.resin!.value).toBe(100);
  });
  it.each(GAMES)("knows how long things take: %s", (game) => {
    const p = load(game);
    expect(checkPack(p)).toHaveProperty("pack");
    expect(p.time).toBeDefined();
    const broken = { ...p, time: { ...p.time, start: "soon" } };
    expect(checkPack(broken)).not.toHaveProperty("pack");
  });
});

describe("the journal", () => {
  const played = (from: number, minutes: number): Action => ({ do: "played", packId: "genshin", from, to: from + minutes * MIN, minutes });
  it("joins what lies close together, and says what a time of playing brought", () => {
    const own = (level: number) => ({ do: "importAbout" as const, accountId: id, about: { owned: [{ id: "1", name: "Somebody", rarity: 5, level, rank: 0 }] } });
    let s = run(fresh, T, own(70), { do: "typeStamina", accountId: id, staminaId: "resin", value: 160 }, played(T, 10));
    s = run(s, T + 25 * MIN, played(T + 15 * MIN, 10));
    expect(s.journal).toHaveLength(1);
    expect(s.journal![0]!.minutes).toBe(20);
    s = run(s, T + 26 * MIN, own(80), { do: "typeStamina", accountId: id, staminaId: "resin", value: 3 });
    expect(run(s, T + 30 * MIN, { do: "settleJournal" })).toBe(s);
    s = run(s, T + 3 * HOUR, { do: "settleJournal" });
    expect(s.journal![0]!.was).toBeUndefined();
    expect(s.journal![0]!.got).toEqual(expect.arrayContaining([{ kind: "level", name: "Somebody", from: 70, to: 80, sure: "exact" }, expect.objectContaining({ kind: "spent", n: 160, sure: "estimated" })]));
    s = run(s, T + 5 * HOUR, played(T + 5 * HOUR, 5));
    expect(s.journal).toHaveLength(2);
    expect(byDay(s.journal!, T + 6 * HOUR, 3).map((d) => d.minutes)).toEqual([{}, {}, { genshin: 25 }]);
  });
  it("keeps what was written by hand, and forgets a removed account", () => {
    const s = run(fresh, T, { do: "writeJournal", session: { packId: "genshin", accountId: id, from: T - DAY, minutes: 30, note: "Finally" } });
    expect(readState(JSON.stringify(s))!.journal).toMatchObject([{ minutes: 30, note: "Finally", typed: true }]);
    expect(run(s, T, { do: "dropJournal", id: s.journal![0]!.id }).journal).toEqual([]);
  });
});

describe("the savings log", () => {
  const month = (s: AppState, m: string, t = T) => savingsLog(pack, s.data[id]!, t).find((x) => x.month === m);
  const pulls = (n: number, at: number, first = 1): PullRecord[] => Array.from({ length: n }, (_, i): PullRecord => [String(first * 1000 + i), at + i * 1000, "Thing", 3]);
  const wallet = (primogems: number): Action => ({ do: "setWallet", accountId: id, currency: "primogems", amount: primogems });
  const day = (m: number, d: number) => new Date(2026, m - 1, d, 12).getTime();

  it("works out what came in from the savings and the pulls", () => {
    let s = run(fresh, day(10, 31), wallet(1600));
    s = run(s, day(11, 29), wallet(4800), { do: "importPulls", accountId: id, banner: "character", records: pulls(20, day(11, 10)) });
    s = run(s, day(12, 20), wallet(8000));
    expect(month(s, "2026-11")).toMatchObject({ earned: { pulls: 40, sure: "estimated", by: "savings" }, spent: { pulls: 20 }, left: { pulls: 30, sure: "estimated" } });
    expect(month(s, "2026-12")).toMatchObject({ earned: { pulls: 20 }, spent: { pulls: 0 }, left: { pulls: 50, sure: "exact" } });
  });
  it("takes the game's own record over that, and a typed number over both", () => {
    let s = run(fresh, day(11, 30), wallet(0));
    s = run(s, T, wallet(3200), { do: "importEarned", accountId: id, months: { "2026-12": [{ currency: "primogems", amount: 4000, parts: [["Daily", 3200], ["Events", 800]] }] } });
    expect(month(s, "2026-12")!.earned).toEqual({ pulls: 25, sure: "exact", by: "record", parts: [{ name: "Daily", pulls: 20 }, { name: "Events", pulls: 5 }] });
    s = run(s, T, { do: "typeLog", accountId: id, month: "2026-12", what: "earned", pulls: 33 });
    expect(month(s, "2026-12")!.earned).toMatchObject({ pulls: 33, by: "typed" });
    // Reading it again changes nothing that was typed.
    s = run(s, T, { do: "importEarned", accountId: id, months: { "2026-12": [{ currency: "primogems", amount: 160 }] } });
    expect(month(s, "2026-12")!.earned!.pulls).toBe(33);
    s = run(s, T, { do: "typeLog", accountId: id, month: "2026-12", what: "earned", pulls: null });
    expect(month(s, "2026-12")!.earned!.pulls).toBe(1);
  });
  it("walks back through months nobody looked at", () => {
    const s = run(fresh, T, wallet(1600), { do: "importPulls", accountId: id, banner: "character", records: [...pulls(5, day(10, 5)), ...pulls(10, day(12, 5), 2)] }, { do: "importEarned", accountId: id, months: { "2026-11": [{ currency: "primogems", amount: 1600 }], "2026-12": [{ currency: "primogems", amount: 800 }] } });
    expect(month(s, "2026-11")!.left).toEqual({ pulls: 15, sure: "estimated" });
    expect(month(s, "2026-10")!.left).toEqual({ pulls: 5, sure: "estimated" });
    expect(pace(savingsLog(pack, s.data[id]!, T), T)).toBe(10);
  });
  it("counts tickets of their own apart", () => {
    const s = run(fresh, T, { do: "importPulls", accountId: id, banner: "standard", records: pulls(7, day(12, 5)) });
    expect(month(s, "2026-12")).toMatchObject({ spent: { pulls: 0 }, apart: 7 });
  });
  it("says nothing where nothing is known", () => {
    expect(savingsLog(pack, fresh.data[id] ?? emptyData(), T)).toEqual([{ month: "2026-12", apart: 0 }]);
  });
  it("reads the three monthly records", () => {
    expect(readGenshin({ month_data: { current_primogems: 900, group_by: [{ action: "Events", num: 600 }, { action: "Mail", num: 0 }] } })).toEqual([{ currency: "primogems", amount: 900, parts: [["Events", 600]] }]);
    expect(readGenshin({ month_data: null })).toEqual([]);
    expect(readStarRail({ month_data: { current_hcoin: 500, current_rails_pass: 3, group_by: [{ action: "x", action_name: "Daily", num: 500 }] } })).toEqual([{ currency: "jade", amount: 500, parts: [["Daily", 500]] }, { currency: "special-pass", amount: 3, name: "Passes of both kinds" }]);
    expect(readZenless({ month_data: { list: [{ data_type: "PolychromesData", count: 700 }, { data_type: "MatserTapeData", count: 2 }], income_components: [{ action: "shiyu_rewards", num: 700 }] } })).toMatchObject([{ currency: "polychromes", amount: 700, parts: [["Shiyu Defense", 700]] }, { amount: 2 }]);
  });
  it.each(["genshin", "star-rail", "zenless"])("names money the game has: %s", (game) => {
    const p = load(game);
    const have = p.currencies.map((c) => c.id);
    const all = [...readGenshin({ month_data: { current_primogems: 1 } }), ...readStarRail({ month_data: { current_hcoin: 1, current_rails_pass: 1 } }), ...readZenless({ month_data: { list: [{ data_type: "PolychromesData", count: 1 }, { data_type: "MatserTapeData", count: 1 }] } })];
    expect(all.filter((e) => have.includes(e.currency)).length).toBe(game === "genshin" ? 1 : 2);
  });
});

describe("rehearsing", () => {
  it("follows the same chances as the sums", () => {
    const c = pack.banners[0]!.counters[0]!;
    let seed = 11; const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [since, sure, n] of [[0, false, 80], [60, true, 20], [30, false, 120]] as const) {
      let got = 0;
      for (let i = 0; i < 6000; i++) {
        let s: Stand = { since, sure, run: 0, had: false };
        for (let k = 0; k < n; k++) { const r = pullOnce(c, s, luck); s = r.next; if (r.hit?.won) { got++; break; } }
      }
      expect(Math.abs(got / 6000 - chanceFeatured(c, since, sure, n))).toBeLessThan(0.03);
    }
  });
  it("gives the featured one for certain by the last pull", () => {
    const c = pack.banners[0]!.counters[0]!;
    let s: Stand = { since: c.hard - 1, sure: true, run: 0, had: false };
    expect(pullOnce(c, s, () => 0.999999).hit).toEqual({ pulls: c.hard, won: true, sure: true });
    s = pullOnce(c, { ...s, sure: false }, () => 0.999999).next;
    expect(s).toMatchObject({ since: 0, sure: true });
  });
});
