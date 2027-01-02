import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chanceFeatured } from "../app/core/calc";
import { betterOnes, outlook, wantsFrom, wantsOf } from "../app/core/gear";
import { byMonth, chanceCurve, luckOf, pullsFor } from "../app/core/luck";
import { checkPack } from "../app/core/pack";
import { toSay } from "../app/core/reminders";
import { act, newState, readState, type Action } from "../app/core/state";
import type { AppState, GamePack, Owned, Piece, PullRecord } from "../app/core/types";
import { comingUp } from "../app/core/versions";
import { contentOf } from "../app/ui/content";
import { spendFirst } from "../design/screens/Home";
import { resinFor } from "../connections/hoyolab/plan";
import { read } from "../connections/hoyolab/genshin";
import { batteryFor } from "../connections/nanoka";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const pack = load("genshin");
const T = Date.UTC(2026, 11, 28, 12, 0);
const HOUR = 3_600_000, DAY = 24 * HOUR;
const id = "genshin-main";
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), s);
const fresh = run(newState(), { do: "addPack", pack, server: "europe" });
const show = (s: AppState, now = T) => contentOf(s, pack, s.accounts[0]!, now);
const five = pack.banners[0]!.counters[0]!;
const col = pack.collection!;

/** A history with prizes after these many pulls. */
const history = (...prizes: [string, number][]): PullRecord[] => {
  let n = 1000;
  return prizes.flatMap(([name, pulls]) => Array.from({ length: pulls }, (_, i): PullRecord => [String(++n), T - (2000 - n) * HOUR, i === pulls - 1 ? name : "Thing", i === pulls - 1 ? 5 : 3]));
};

describe("luck and odds", () => {
  it("agrees with the chance for a single one", () => {
    const curve = chanceCurve([{ counter: five, since: 41, sure: false, copies: 1 }]);
    for (const n of [1, 30, 49, 80, 139]) expect(curve[n]).toBeCloseTo(chanceFeatured(five, 41, false, n), 9);
    expect(curve.length - 1).toBe(139);
  });
  it("adds up several copies and several banners", () => {
    const one = chanceCurve([{ counter: five, since: 0, sure: false, copies: 1 }]);
    const three = chanceCurve([{ counter: five, since: 0, sure: false, copies: 3 }]);
    expect(three.length - 1).toBe(540);
    expect(three.at(-1)).toBeCloseTo(1, 6);
    expect(three[180]!).toBeLessThan(one[180]!);
    expect(pullsFor(three, 0.5)).toBeGreaterThan(2 * pullsFor(one, 0.5));
    const both = chanceCurve([{ counter: five, since: 0, sure: true, copies: 1 }, { counter: pack.banners[1]!.counters[0]!, since: 0, sure: true, copies: 1 }]);
    expect(both.length - 1).toBe(167); // The weapon is certain by 77 already, because its chance has grown to 100%.
  });
  it("tells good luck from bad luck, and leaves out the first and the guaranteed", () => {
    const luck = (...p: [string, number][]) => luckOf(five, history(...p))!;
    const good = luck(["Furina", 40], ["Yelan", 10], ["Hu Tao", 20]);
    const bad = luck(["Furina", 40], ["Qiqi", 80], ["Hu Tao", 82]);
    expect(good).toMatchObject({ prizes: 2, average: 15, best: 10, worst: 20, tossed: 3, won: 3 });
    expect(bad).toMatchObject({ prizes: 2, tossed: 2, won: 1 });
    expect(good.better).toBeGreaterThan(0.9);
    expect(bad.better).toBeLessThan(0.1);
    expect(good.usual).toBeCloseTo(62.3, 0);
    expect(luckOf(five, history(["Furina", 40]))).toBeNull();
  });
  it("counts pulls by month", () => {
    const m = byMonth([["1", new Date(2026, 11, 2).getTime(), "x", 3], ["2", new Date(2026, 10, 30).getTime(), "x", 3], ["3", new Date(2024, 1, 1).getTime(), "x", 3]], T);
    expect(m.length).toBe(12);
    expect(m.slice(-2).map((x) => x.pulls)).toEqual([1, 1]);
    expect(m.reduce((n, x) => n + x.pulls, 0)).toBe(2);
  });
});

describe("coming versions", () => {
  it("goes on in the usual rhythm after the last announced day", () => {
    const days = comingUp(pack.versions!, T).map((m) => [m.version, m.what, new Date(m.at).toISOString().slice(0, 10), m.known]);
    expect(days.slice(0, 4)).toEqual([["7.3", "half", "2027-01-05", true], ["7.4", "stream", "2027-01-15", false], ["7.4", "version", "2027-01-27", false], ["7.4", "half", "2027-02-17", false]]);
  });
  it("takes an expected day over the rhythm without calling it announced", () => {
    const from = Date.parse("2026-12-28T00:00:00Z");
    const v = { days: 42, half: 21, stream: 10, list: [{ name: "1", from: "2026-12-23" }, { name: "2", expected: "2027-02-01", stream: "2027-01-20" }, { name: "3" }] };
    const days = comingUp(v, from).map((m) => [m.version, m.what, new Date(m.at).toISOString().slice(0, 10), m.known]);
    expect(days).toContainEqual(["2", "version", "2027-02-01", false]);
    expect(days).toContainEqual(["2", "stream", "2027-01-20", true]);
    expect(days).toContainEqual(["3", "version", "2027-03-15", false]);
    const broken = { ...pack, versions: { ...v, list: [{ name: "1", from: "2026-12-23", expected: "2026-12-24" }] } };
    expect(checkPack(broken)).toHaveProperty("problems");
  });
  it("still knows the next days long after the list has ended, without inventing names", () => {
    const later = comingUp(pack.versions!, T + 400 * DAY);
    expect(later.filter((m) => m.what === "version").length).toBe(2);
    expect(later.every((m) => m.at > T + 400 * DAY && m.version === "" && m.turn < 3)).toBe(true);
  });
});

const piece = (slot: string, main: [string, string], subs: [string, string][], level = 20, set = "Set"): Piece => ({ slot, name: slot, set, rarity: 5, level, main, subs: subs.map(([n, v]) => [n, v, 1]) });

describe("judging pieces", () => {
  it("guesses the stats from what somebody wears, and lets the person overrule it", () => {
    const flower = piece("Flower", ["HP", "4,780"], []);
    expect(wantsFrom(col, [flower])).toBeNull();
    expect(wantsFrom(col, [flower, piece("Sands", ["Elemental Mastery", "187"], [])])).toEqual(["Elemental Mastery", "Energy Recharge%"]);
    expect(wantsFrom(col, [piece("Goblet", ["Pyro DMG Bonus", "46.6%"], []), piece("Sands", ["HP", "46.6%"], [])])).toEqual(["CRIT Rate%", "CRIT DMG%", "HP%"]);
    const about = { owned: [{ id: "a", name: "A", rarity: 5, level: 90, rank: 0, pieces: [piece("Sands", ["HP", "46.6%"], [])] }] };
    expect(wantsOf(col, { about, wants: {} }, "a")).toEqual({ stats: ["HP%"], guessed: true });
    expect(wantsOf(col, { about, wants: { a: ["ATK%"] } }, "a")).toEqual({ stats: ["ATK%"], guessed: false });
  });
  it("sees more in a low piece than in a finished one", () => {
    const subs: [string, string][] = [["CRIT Rate", "3.5%"], ["CRIT DMG", "7.0%"], ["HP", "269"], ["DEF", "21"]];
    const done = outlook(piece("Flower", ["HP", "4,780"], subs), col.firstStats, col)!;
    const young = outlook(piece("Flower", ["HP", "717"], subs, 0), col.firstStats, col)!;
    expect(done.likely).toBe(done.now);
    expect(young.now).toBe(done.now);
    expect(young.likely).toBeGreaterThan(young.now + 0.2);
    expect(young.most).toBeGreaterThan(young.likely);
  });
  it("offers a better one only if it is free, of the same set and has the same main stat", () => {
    const good: [string, string][] = [["CRIT Rate", "10.5%"], ["CRIT DMG", "21%"], ["HP", "269"], ["DEF", "21"]];
    const who: Owned = { id: "a", name: "A", rarity: 5, level: 90, rank: 0, pieces: [piece("Sands", ["ATK", "46.6%"], [["DEF", "21"], ["HP", "269"], ["CRIT Rate", "3.5%"], ["HP", "5%"]])] };
    const same = piece("Sands", ["ATK", "7%"], good, 0);
    expect(betterOnes(who, [same], col.firstStats, col).length).toBe(1);
    expect(betterOnes(who, [{ ...same, who: "B" }, { ...same, set: "Other" }, { ...same, main: ["HP", "7%"] }], col.firstStats, col)).toEqual([]);
  });
});

describe("reminders", () => {
  const on = run(fresh, { do: "settings", change: { reminders: { on: true, stamina: true, hours: 1, daily: true, ending: true, away: false, left: false } } }, { do: "typeStamina", accountId: id, staminaId: "resin", value: 194 });
  it("stay quiet until they are switched on", () => {
    expect(toSay(fresh, T)).toEqual({ messages: [], said: [] });
  });
  it("say something once, and again only after it has gone away", () => {
    const first = toSay(on, T);
    expect(first.messages).toEqual([{ title: "Genshin Impact", text: "Resin is full in 48m." }]);
    const told = run(on, { do: "told", keys: first.said });
    expect(toSay(told, T + 2 * HOUR).messages).toEqual([]);
    const spent = run(told, { do: "spendStamina", accountId: id, staminaId: "resin", amount: 160 });
    const calm = toSay(spent, T);
    expect(calm.said).toEqual([]);
    expect(toSay(run(spent, { do: "told", keys: calm.said }), T + 27 * HOUR).messages.length).toBe(1);
  });
  it("mention what is still open and what ends", () => {
    const s = run(on, { do: "importAbout", accountId: id, about: { events: [{ name: "Fair", ends: T + 5 * HOUR, done: false }, { name: "Old", ends: T + 5 * HOUR, done: true }], trials: [{ name: "Tower", ends: T + 9 * HOUR, done: 30, of: 36, unit: "stars" }] } });
    expect(toSay(s, T).messages[0]!.text).toBe("Resin is full in 48m.\nFair ends in 5h 0m.\nTower ends in 9h 0m, 30 of 36 stars.");
    // Europe's day ends at 03:00 UTC.
    expect(toSay(run(fresh, { do: "settings", change: { reminders: { ...on.settings.reminders } } }), Date.UTC(2026, 11, 29, 1, 0)).messages).toEqual([{ title: "Genshin Impact", text: "Commissions and Katheryne's reward still open, 2h 0m left." }]);
  });
});

describe("what the pages get", () => {
  it("puts a challenge in one place, with the real end if the account says it", () => {
    const c = show(fresh);
    expect(c.challenges!.map((x) => x.id)).toEqual(["abyss", "theater", "stygian"]);
    expect(c.lists.flatMap((l) => l.items).some((i) => i.id === "abyss")).toBe(false);
    const s = run(fresh, { do: "importAbout", accountId: id, about: { trials: [{ name: "Spiral Abyss: Some Moon", ends: T + 3 * HOUR, done: 30, of: 36, unit: "stars" }] } });
    expect(show(s).challenges![0]).toMatchObject({ id: "abyss", name: "Spiral Abyss", left: "3h 0m", done: 30 });
    expect(show(s).timers.find((t) => t.name === "Spiral Abyss")!.left).toBe("3h 0m");
  });
  it("saves for one of the first banner until something else is chosen", () => {
    const s = run(fresh, { do: "setWallet", accountId: id, currency: "primogems", amount: 16_000 });
    expect(show(s).pulls!.wish).toMatchObject({ items: [{ id: "character/five", copies: 1 }, { id: "weapon/five", copies: 0 }, { id: "chronicled/five", copies: 0 }], most: 180, now: { pulls: 100 } });
    const none = run(s, { do: "setWish", accountId: id, key: "character/five", copies: 0 });
    expect(show(none).pulls!.wish).toMatchObject({ curve: [], marks: [] });
    // Eight days of commissions and a new Imaginarium Theater on the first.
    expect(show(s).pulls!.ahead![0]).toMatchObject({ iso: "2027-01-05", sure: "Announced", pulls: 109 });
  });
  it("adds up what goals cost, and says what isn't in it", () => {
    const s = run(fresh, { do: "importAbout", accountId: id, about: { needs: [{ id: "1", name: "Book", amount: 9, left: 9, each: 40 }, { id: "2", name: "Flower", amount: 9, left: 9 }] } });
    expect(show(s).planner!.effort).toMatchObject({ amount: "360", days: 2, daily: "180", left: expect.stringContaining("1 material isn't") });
  });
  it("counts what is left in chests only where the map was used", () => {
    const base = run(fresh, { do: "setArea", accountId: id, name: "Here", share: 0.5 }, { do: "setArea", accountId: id, name: "There", share: 0 });
    const s = structuredClone(base);
    s.data[id]!.map = { left: { Here: { "Exquisite Chest": [100, 200], "Common Chest": [50, 60] }, There: { "Exquisite Chest": [900, 900] } } } as never;
    expect(show(base).backlog!.chests).toBeUndefined();
    expect(show(s).backlog!.chests).toMatchObject({ pulls: 3, worth: "600 Primogems" });
    // The two oldest regions give less.
    const old = run(fresh, { do: "setArea", accountId: id, name: "Mondstadt", share: 0.5 });
    const there = structuredClone(old);
    there.data[id]!.map = { left: { Mondstadt: { "Exquisite Chest": [100, 200], "Common Chest": [50, 60] } } } as never;
    expect(show(there).backlog!.chests).toMatchObject({ pulls: 1, worth: "200 Primogems" });
  });
  it("says what to spend before a break, and what ends within a week", () => {
    const resin = (value: number) => show(run(fresh, { do: "typeStamina", accountId: id, staminaId: "resin", value })).energies[0]!;
    // 8 minutes a point: 60 come back in 8 hours.
    expect(spendFirst(resin(150), 8)).toBe(10);
    expect(spendFirst(resin(140), 8)).toBe(0);
    expect(spendFirst(resin(200), 8)).toBe(60);
    expect(spendFirst(show(fresh).energies[0]!, 8)).toBe(0);
    const s = run(fresh, { do: "importAbout", accountId: id, about: { events: [{ name: "Fine Event", ends: T + 3 * DAY, done: false }, { name: "Done Event", ends: T + 3 * DAY, done: true }, { name: "Far Event", ends: T + 9 * DAY, done: false }] } });
    expect(show(s).soon!.filter((x) => x.what.endsWith("Event"))).toMatchObject([{ what: "Fine Event", left: "3d 0h" }]);
  });
  it("says how far a region is by the marks alone, and where most is left", () => {
    const s = structuredClone(run(fresh, { do: "map", accountId: id, change: { map: "forgetSeen" } }));
    s.data[id]!.map = { left: { "First, 1": { "Exquisite Chest": [10, 40] }, Second: { "Common Chest": [200, 200] }, Far: { "Common Chest": [9, 9] } }, within: { "First, 1": "World", Second: "World" } } as never;
    const got = show(s).backlog!;
    expect(got.areas).toEqual([{ name: "World", share: 1 - 210 / 240, full: false, note: "30 of 240 marked on your map" }]);
    expect(got.chests).toEqual({ pulls: 2, amount: 450, worth: "450 Primogems", best: [{ name: "Second", worth: "400 Primogems" }, { name: "First, 1", worth: "50 Primogems" }] });
    // A number typed in for the same region wins.
    expect(show(run(s, { do: "setArea", accountId: id, name: "World", share: 0.4 })).backlog!.areas).toMatchObject([{ name: "World", share: 0.4, typed: true }]);
  });
});

describe("what the account says about things that take a while", () => {
  const notes = { current_resin: 1, max_resin: 200, resin_recovery_time: "95520", remain_resin_discount_num: 3, resin_discount_num_limit: 3, is_extra_task_reward_received: false } as never as Parameters<typeof read>[0];
  it("reads expeditions, the transformer and the realm", () => {
    const got = read({ ...notes, expeditions: [{ remained_time: "60" }, { remained_time: "7200" }], transformer: { obtained: true, recovery_time: { Day: 1, Hour: 2, Minute: 0, Second: 0, reached: false } }, max_home_coin: 2400, home_coin_recovery_time: "3600" }, 480, T);
    expect(got.back).toEqual([{ itemId: "expeditions", at: T + 2 * HOUR }, { itemId: "transformer", at: T + 26 * HOUR }, { itemId: "realm", at: T + HOUR }]);
    expect(read(notes, 480, T).back).toBeUndefined();
  });
  it("brings them back at that moment, but never touches a tick made by hand", () => {
    const back = (s: AppState, at: number) => run(s, { do: "importBack", accountId: id, itemId: "expeditions", at });
    const item = (s: AppState, now = T) => show(s, now).lists.flatMap((l) => l.items).find((i) => i.id === "expeditions")!;
    const s = back(fresh, T + 2 * HOUR);
    expect(item(s)).toMatchObject({ done: 1, note: "ready in 2h 0m" });
    expect(item(s, T + 2 * HOUR + 1).done).toBe(0);
    expect(item(back(s, T)).done).toBe(0);
    const mine = run(fresh, { do: "check", accountId: id, itemId: "expeditions", count: 1 });
    expect(back(mine, T + HOUR)).toBe(mine);
    expect(back(mine, T)).toBe(mine);
  });
});

describe("what one material costs", () => {
  it("weighs three of a kind as one of the next", () => {
    expect(resinFor(104303)! / resinFor(104301)!).toBeCloseTo(9);
    expect(resinFor(104371)).toBeCloseTo(resinFor(104301)!);
    expect(resinFor(113003)).toBe(12.5);
    expect(resinFor(100021)).toBeUndefined();
    expect(batteryFor("100130")! / batteryFor("100110")!).toBeCloseTo(9);
    expect(batteryFor("110001")).toBeUndefined();
  });
});

it("opens an older save and refuses a broken list of versions", () => {
  const { reminders: _, ...settings } = fresh.settings;
  expect(readState(JSON.stringify({ ...fresh, settings }))!.settings.reminders.on).toBe(false);
  for (const g of ["genshin", "star-rail", "zenless"]) expect(checkPack(load(g))).toHaveProperty("pack");
  expect(checkPack({ ...pack, versions: { ...pack.versions, list: [{ name: "1.0" }] } })).toHaveProperty("problems");
});

describe("What the pages need to be read at a glance", () => {
  it("says where somebody stands on the way to a goal, and leaves out what nobody knows", () => {
    let s = act(fresh, { do: "addOwned", accountId: id, owned: { id: "typed-ann", name: "Ann", rarity: 5, level: 70, rank: 0 } }, T);
    s = act(s, { do: "setGoal", accountId: id, goal: { id: "typed-ann", name: "Ann", level: 90, gear: 90, skills: 9 } }, T);
    expect(show(s).planner!.goals[0]!.steps).toEqual([{ name: "Level", now: 70, to: 90 }]);
  });

  it("shows a week only when something is tied to a day", () => {
    const need = (days?: number[]) => act(fresh, { do: "addNeed", accountId: id, need: { name: "Book", amount: 4, left: 4, ...(days && { days }) } }, T);
    expect(show(need()).planner!.week).toBeUndefined();
    const { week, groups } = show(need([1, 4, 0])).planner!;
    expect(week!.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(week!.filter((d) => d.today)).toHaveLength(1);
    expect(groups[0]!.items[0]!.on).toEqual([1, 4, 0]);
  });
});
