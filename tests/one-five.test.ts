import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { awayOf } from "../app/core/away";
import { asideKey, firstOf } from "../app/core/first";
import { runKey } from "../app/core/calc";
import { curveOf, habitOf, sourcesOf, wantable, wayTo, wishesOf } from "../app/core/goal";
import { reportOf } from "../app/core/report";
import { act, emptyData, newState, readState, type Action } from "../app/core/state";
import type { AppState, GamePack } from "../app/core/types";
import { lostSince } from "../app/core/waste";
import { contentOf } from "../app/ui/content";
import { awayView } from "../app/ui/plus";
import { topOf } from "../design/screens/First";
import type { Game } from "../design/screens/types";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const pack = load("genshin");
// A Monday noon. The day in the game ends at 03:00 on Tuesday in universal time.
const T = Date.UTC(2026, 11, 28, 12, 0), HOUR = 3_600_000, DAY = 24 * HOUR, id = "genshin-main";
const run = (s: AppState, t: number, ...a: Action[]) => a.reduce((x, y) => act(x, y, t), s);
const fresh = (t = T) => run(newState(), t, { do: "addPack", pack, server: "europe" });
const show = (s: AppState, now = T) => contentOf(s, pack, s.accounts[0]!, now);
const data = (s: AppState) => s.data[id] ?? emptyData();
const with_ = (s: AppState, change: (d: ReturnType<typeof data>) => void) => { const c = structuredClone(s); change((c.data[id] ??= emptyData())); return c; };
const primos = (amount: number): Action => ({ do: "setWallet", accountId: id, currency: "primogems", amount });

describe("what comes first", () => {
  const list = (s: AppState, now = T) => firstOf(pack, s.accounts[0]!, data(s), now);
  it("puts full Resin before everything else, and says so once", () => {
    const s = run(fresh(T - 40 * HOUR), T - 40 * HOUR, { do: "typeStamina", accountId: id, staminaId: "resin", value: 200 });
    const all = list(s);
    expect(all[0]).toMatchObject({ id: "stamina-resin", when: "day" });
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    expect(all.map((x) => x.worth)).toEqual(all.map((x) => x.worth).toSorted((a, b) => b - a));
  });
  it("keeps quiet about Resin that has a long way to go", () => {
    expect(list(run(fresh(), T, { do: "typeStamina", accountId: id, staminaId: "resin", value: 10 })).some((x) => x.id === "stamina-resin")).toBe(false);
  });
  it("puts a day that ends tonight before fifteen small steps with days to go", () => {
    const waves = load("wuthering-waves"), s = run(newState(), T, { do: "addPack", pack: waves, server: waves.servers[0]!.id });
    const all = firstOf(waves, s.accounts[0]!, s.data[s.accounts[0]!.id] ?? emptyData(), T);
    expect(all[0]!.when).toBe("day");
    expect(all.find((x) => x.count === 15)!.worth).toBeLessThan(all.find((x) => x.id === "activity")!.worth);
  });
  it("drops what is ticked, and brings it back the next day", () => {
    const s = run(fresh(), T, { do: "check", accountId: id, itemId: "commissions", count: 1 });
    expect(list(s).some((x) => x.id === "commissions")).toBe(false);
    expect(list(s, T + DAY).some((x) => x.id === "commissions")).toBe(true);
  });
  it("puts something aside until its round is over", () => {
    const x = list(fresh()).find((y) => y.id === "battle-pass")!;
    const s = run(fresh(), T, { do: "own", accountId: id, key: asideKey(x.id), value: x.ends });
    expect(list(s).find((y) => y.id === x.id)?.aside).toBe(true);
    expect(list(s, x.ends + HOUR).find((y) => y.id === x.id)?.aside).toBeUndefined();
  });
  it("warns before the one somebody saves for leaves", () => {
    const s = with_(run(fresh(), T, primos(16000), { do: "setAim", accountId: id, aim: { name: "Furina" } }), (d) => { d.about.running = [{ name: "A banner", ends: T + 2 * DAY, prizes: ["Furina"] }]; });
    expect(list(s).find((x) => x.what === "banner")).toMatchObject({ when: "week" });
    expect(list(with_(s, (d) => { d.about.running![0]!.ends = T + 20 * DAY; })).some((x) => x.what === "banner")).toBe(false);
  });
  it("gives no game more than two of three places while another one has something", () => {
    const x = (game: string, n: number) => ({ n, game: { content: { id: game } } as Game });
    expect(topOf([x("a", 9), x("a", 8), x("a", 7), x("b", 1)]).map((y) => y.n)).toEqual([9, 8, 1]);
    expect(topOf([x("a", 9), x("a", 8), x("a", 7)]).map((y) => y.n)).toEqual([9, 8, 7]);
  });
});

describe("the way to somebody", () => {
  const way = (s: AppState, now = T) => wayTo(pack, s.accounts[0]!, data(s), now);
  const aim: Action = { do: "setAim", accountId: id, aim: { name: "Furina" } };
  it("says nothing until somebody is chosen, and offers whoever is here", () => {
    const s = with_(run(fresh(), T, primos(1600)), (d) => { d.about.running = [{ name: "A banner", ends: T + 9 * DAY, prizes: ["Furina"] }]; });
    expect(show(s).pulls!.way).toBeUndefined();
    expect(show(s).pulls!.aims!.running.map((r) => r.name)).toEqual(["Furina"]);
  });
  it("needs what the odds say, and fewer for even odds", () => {
    const s = run(fresh(), T, primos(1600), aim), w = way(s)!;
    expect(w).toMatchObject({ saved: 10, most: 180 });
    expect(w.need).toBeGreaterThan(90);
    expect(way(run(s, T, { do: "setAim", accountId: id, aim: { name: "Furina", odds: 0.5 } }))!.need).toBeLessThan(w.need);
    expect(way(run(s, T, { do: "setAim", accountId: id, aim: { name: "Furina", odds: 1 } }))!.need).toBe(180);
  });
  it("counts what comes in until the day, and only what is left on", () => {
    const s = run(fresh(), T, primos(1600), aim, { do: "setPlan", accountId: id, change: { until: "2027-01-31" } }), w = way(s)!;
    expect(w.kept).toBeGreaterThan(w.saved);
    expect(w.all).toBeGreaterThanOrEqual(w.kept);
    const off = way(run(s, T, { do: "setPlan", accountId: id, change: { without: w.sources.map((x) => x.id) } }))!;
    expect(off.all).toBe(off.saved);
  });
  it("counts dailies once, whether a helper does them or not", () => {
    const s = fresh(), until = T + 10 * DAY;
    const mine = sourcesOf(pack, 1, data(s), T, until).filter((x) => /commissions/.test(x.id));
    const h = run(s, T, { do: "setHelp", accountId: id, help: { until: "2027-01-01", does: ["commissions"] } });
    const both = sourcesOf(pack, 1, data(h), T, until).filter((x) => /commissions/.test(x.id));
    expect(both.map((x) => x.kind).sort()).toEqual(["help", "keeps"]);
    expect(both.reduce((n, x) => n + x.times!, 0)).toBe(mine.reduce((n, x) => n + x.times!, 0));
  });
  it("knows that Stygian Onslaught opens late, and that three levels hold everything", () => {
    const one = (s: AppState, t: number) => sourcesOf(pack, 1, data(s), t, t + 20 * DAY).find((x) => x.id === "stygian" || x.id === "stygian-later");
    expect(one(fresh(), T)).toMatchObject({ kind: "once", gives: { primogems: 450 }, ends: Date.UTC(2027, 0, 26, 3) });
    expect(one(fresh(), Date.UTC(2026, 11, 20))).toMatchObject({ kind: "keeps" });
    expect(firstOf(pack, fresh().accounts[0]!, data(fresh()), Date.UTC(2026, 11, 20)).some((x) => x.id === "stygian")).toBe(false);
    const at = (done: number) => one(with_(fresh(), (d) => { d.about.trials = [{ name: "Stygian Onslaught", ends: T + 9 * DAY, done, of: 6, unit: "levels" }]; }), T);
    expect(at(1)!.gives.primogems).toBeCloseTo(300);
    expect(at(4)?.kind).not.toBe("once");
  });
  it("takes a lazy habit into account once it is known", () => {
    let s = fresh(T - 10 * DAY);
    for (const back of [10, 8, 6, 4, 2]) s = run(s, T - back * DAY, { do: "check", accountId: id, itemId: "commissions", count: 1 });
    expect(habitOf(pack, 1, data(s), "commissions", T)).toEqual({ done: 5, of: 10 });
  });
  it("begins again with one copy for somebody new, and keeps the copies for the same one", () => {
    const s = run(fresh(), T, aim, { do: "setWish", accountId: id, key: "character/five", copies: 3 });
    expect(data(run(s, T, { do: "setAim", accountId: id, aim: { name: "Furina", odds: 0.5 } })).wish).toEqual({ "character/five": 3 });
    expect(data(run(s, T, { do: "setAim", accountId: id, aim: { name: "Nahida" }, key: "character/five" })).wish).toEqual({ "character/five": 1 });
  });
  it("is certain and short of nothing with enough saved", () => {
    const v = show(run(fresh(), T, primos(180 * 160), aim)).pulls!.way!;
    expect(v).toMatchObject({ state: "yes", short: 0, chances: { now: "100%" } });
    expect(v.line).toContain("enough");
  });
});

describe("while nobody looked", () => {
  const last = T - 20 * HOUR;
  const away = (s: AppState, now = T) => awayView(s, [{ pack, account: s.accounts[0]! }], now);
  it("only begins after three hours, and lasts until it was read", () => {
    const s = act(newState(), { do: "visit" }, T);
    expect(act(s, { do: "visit" }, T + 2 * HOUR).visit).toEqual({ last: T + 2 * HOUR });
    const back = act(s, { do: "visit" }, T + 5 * HOUR);
    expect(back.visit).toEqual({ last: T + 5 * HOUR, from: T });
    expect(act(back, { do: "visit" }, T + 6 * HOUR).visit!.from).toBe(T);
    expect(act(back, { do: "caughtUp" }, T + 6 * HOUR).visit!.from).toBeUndefined();
    expect(readState(JSON.stringify(back))!.visit).toEqual(back.visit);
  });
  it("tells that Resin ran full and how much is lost", () => {
    const s = run(fresh(last), last, { do: "typeStamina", accountId: id, staminaId: "resin", value: 190 });
    const { news } = awayOf(pack, s.accounts[0]!, data(s), last, T);
    // 10 more take 80 minutes, the rest of the 20 hours is 140 points.
    expect(news).toEqual([expect.objectContaining({ kind: "full", n: 140, bad: true })]);
    expect(away({ ...s, visit: { last: T, from: last } })!.line).toMatch(/ran full/);
  });
  it("adds up what somebody else did, and stays quiet where nothing happened", () => {
    const s = run(fresh(last), last, primos(1000), { do: "setHelp", accountId: id, help: { until: "", who: "Mika", does: ["commissions"] } });
    expect(away({ ...s, visit: { last: T, from: last } })!.games[0]!.news).toEqual([expect.objectContaining({ text: expect.stringContaining("Mika did"), gives: "+60 Primogems", sure: "Estimated" })]);
    expect(away({ ...fresh(last), visit: { last: T, from: last } })).toBeUndefined();
    expect(away(s)).toBeUndefined();
  });
  it("names gift codes and leaks that turned up meanwhile, but no code that was used and no leak for who wants none", () => {
    const at = (h: number) => new Date(last + h * HOUR).toISOString(), code = (name: string, since: string, more = {}) => ({ id: name, name, gives: [], since, ...more });
    const live = { [pack.id]: {
      at: T, stamps: {}, codes: [code("OLD", at(-1)), code("USED", at(1)), code("OVER", at(1), { until: at(3) }), code("NEW1", at(2)), code("NEW2", at(5))],
      newcomers: [{ id: "c-1", name: "Pingmo", kind: "character" as const, version: "7.4", about: [], since: at(4) }],
      leaks: [{ id: "x/1", name: "A map", kind: "World", note: "", at: at(1), url: "", since: at(1) }],
    } };
    const s = { ...run(fresh(last), last, { do: "own", accountId: id, key: "codes/USED", value: 1 }), visit: { last: T, from: last }, live };
    const shown = (showLeaks: boolean) => away({ ...s, settings: { ...s.settings, showLeaks } })!;
    expect(shown(false).line).toBe("2 new gift codes");
    expect(shown(false).games[0]!.news).toEqual([expect.objectContaining({ text: "2 new gift codes", note: "NEW1, NEW2" })]);
    expect(shown(true).games[0]!.news.map((x) => x.text)).toEqual(["2 new gift codes", "Pingmo turned up in the test version", "A new leak"]);
  });
});

describe("Resin that is lost", () => {
  it("is counted on the day it was lost, once", () => {
    const s = run(fresh(T - 2 * DAY), T - 2 * DAY, { do: "typeStamina", accountId: id, staminaId: "resin", value: 200 });
    expect(Object.values(lostSince(pack, s.accounts[0]!, data(s), "resin", T)).reduce((a, b) => a + b, 0)).toBe(360);
    const spent = run(s, T, { do: "typeStamina", accountId: id, staminaId: "resin", value: 0 });
    expect(data(spent).wasted!.resin).toEqual({ "2026-12-26": 112, "2026-12-27": 180, "2026-12-28": 68 });
    expect(data(run(spent, T + HOUR, { do: "typeStamina", accountId: id, staminaId: "resin", value: 5 })).wasted).toEqual(data(spent).wasted);
  });
});

describe("the account manager's report", () => {
  const begin = T - 6 * DAY;
  const reset = (back: number) => Date.UTC(2026, 11, 29 - back, 3, 0);
  const seen = (back: number, done: number, hours = 1) => ({ ends: reset(back), at: reset(back) - hours * HOUR, done, of: 1, by: "hoyolab" });
  const s = with_(run(fresh(begin), begin, { do: "setHelp", accountId: id, help: { until: "2027-01-10", who: "Mika", does: ["commissions", "bosses", "events"] } }), (d) => {
    // Done, seen open an hour before the end, seen open long before it, and not looked at.
    d.rounds = { commissions: [seen(4, 0, 15), seen(3, 0), seen(2, 1), seen(1, 1)] };
    d.about.events = [{ name: "Fair", ends: T + 3 * DAY, done: false }, { name: "Over", ends: T + DAY, done: true }];
    d.about.needs = [{ id: "n", name: "A book", amount: 9, left: 4, from: "A domain" }];
  });
  const r = reportOf(pack, s.accounts[0]!, data(s), T)!;
  it("tells done from missed from unknown, and leaves out the days before", () => {
    expect(r.days).toHaveLength(1);
    expect(r.days[0]!.marks.map((m) => m.state)).toEqual([...Array(7).fill("none"), "unknown", "unknown", "unknown", "missed", "done", "done", "open"]);
    expect(r.days[0]).toMatchObject({ done: 2, of: 3 });
    expect(r.dates.at(-1)).toBe("2026-12-28");
    expect(r.rounds.map((x) => x.id)).toEqual(["bosses"]);
  });
  it("says so in words", () => {
    expect(show(s).report).toMatchObject({ who: "Mika", verdict: "1 thing missed" });
    expect(show(s).report!.more).toContain("2 of 3");
  });
  it("writes a list with everything they need and what they must not spend", () => {
    const { letter } = show(s).report!;
    for (const x of ["Hi Mika", "10 January", "Every day\n- Commissions", "Weekly bosses at half Resin, 3 times", "Fair", "A book (4 to go, A domain)", "Please don't spend any Primogems", "wishes"]) expect(letter).toContain(x);
    expect(letter).not.toContain("Over,");
  });
  it("stays for a while after they stop, without a list, and is not there without anybody", () => {
    const off = run(s, T, { do: "setHelp", accountId: id, help: null });
    expect(show(off, T + DAY).report).toMatchObject({ letter: "" });
    expect(show(off, T + 20 * DAY).report).toBeUndefined();
    expect(show(fresh()).report).toBeUndefined();
  });
  it("works in every game", () => {
    for (const g of ["star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"]) {
      const p = load(g); let x = act(newState(), { do: "addPack", pack: p, server: p.servers[0]!.id }, T - 5 * DAY);
      const a = x.accounts[0]!;
      x = act(x, { do: "setHelp", accountId: a.id, help: { until: "", does: p.checklist.map((c) => c.id) } }, T - 5 * DAY);
      const c = contentOf(x, p, a, T);
      expect(c.report!.rows.length, g).toBeGreaterThan(0);
      expect(c.report!.letter, g).toContain(p.name);
      expect(c.first!.length, g).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("what there will be by a day", () => {
  it("is one sum everywhere, and Silver Palace has it too", () => {
    const silver = load("silver-palace");
    const s = run(newState(), T, { do: "addPack", pack: silver, server: silver.servers[0]!.id });
    const c = contentOf(s, silver, s.accounts[0]!, T);
    expect(c.pulls!.aims).toBeDefined();
    const pulls = c.pulls!.ahead!.flatMap((a) => (a.pulls === undefined ? [] : [a.pulls]));
    // 50 a day and 50 with a Shot a week: it has to grow, and not by more than that.
    expect(pulls).toEqual(pulls.toSorted((a, b) => a - b));
    expect(pulls.at(-1)).toBeGreaterThan(pulls[0]!);
    const days = (Date.parse(c.pulls!.ahead!.findLast((a) => a.pulls !== undefined)!.iso) - T) / DAY;
    expect(pulls.at(-1)).toBeLessThanOrEqual(Math.ceil((days + 1) * 50 / 160 + (days / 7 + 1) * 50 / 160));
    const aimed = run(s, T, { do: "setAim", accountId: s.accounts[0]!.id, aim: { name: "Red Rose", odds: 1 }, key: c.pulls!.aims!.key });
    // Version 1.1 is a short one, so its second half can't be three days before 1.2.
    expect(c.pulls!.ahead!.find((a) => a.name === "Version 1.1" && a.what === "second half")!.iso).toBe("2027-02-06");
    // No lost chance here, so a hundred pulls are certain.
    expect(contentOf(aimed, silver, aimed.accounts[0]!, T).pulls!.way).toMatchObject({ name: "Red Rose", need: 100 });
  });
});

describe("the chance on a later banner", () => {
  const field = load("endfield");
  const [b] = field.banners, c = b!.counters.find((x) => x.featured)!;
  const at = `${b!.id}/${c.id}`;
  const s = structuredClone(run(newState(), T, { do: "addPack", pack: field, server: field.servers[0]!.id }));
  const mine = s.accounts[0]!, d = (s.data[mine.id] ??= emptyData());
  d.counters[at] = 41;
  d.counters[runKey(b!)] = 100;
  const running = [{ name: "Banner", ends: T + 5 * DAY, prizes: ["Now"] }];
  const aimed = (name: string) => ({ ...d, about: { ...d.about, running }, aim: { name, odds: 1 } });
  it("begins again where it only counts on one banner", () => {
    expect(wayTo(field, mine, aimed("Now"), T, {})!.need).toBe(20);
    expect(wayTo(field, mine, aimed("Later"), T, {})!.need).toBe(120);
    // The count towards any 6-star goes along, so it is likelier than from nothing.
    expect(wayTo(field, mine, aimed("Later"), T, {})!.chance(99)).toBeCloseTo(0.71, 1);
  });
  it("says certain once it is", () => {
    for (const g of ["silver-palace", "wuthering-waves", "endfield", "genshin"]) {
      const p = load(g), n = run(newState(), T, { do: "addPack", pack: p, server: p.servers[0]!.id });
      expect(curveOf(p, wishesOf(n.data[n.accounts[0]!.id] ?? emptyData(), wantable(p))).at(-1), g).toBe(1);
    }
  });
});
