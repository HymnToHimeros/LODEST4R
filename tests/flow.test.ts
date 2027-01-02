import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { amountsIn, flowOf, helpNow, offsetOf } from "../app/core/flow";
import { savingsLog } from "../app/core/savings";
import { act, newState, type Action } from "../app/core/state";
import type { AppState, GamePack, PullRecord } from "../app/core/types";
import { contentOf } from "../app/ui/content";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const pack = load("genshin"), id = "genshin-main";
/** On the European server (UTC+1) a day begins at 03:00 UTC. */
const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
const run = (s: AppState, now: number, ...todo: Action[]) => todo.reduce((x, a) => act(x, a, now), s);
const fresh = run(newState(), at("2026-12-01"), { do: "addPack", pack, server: "europe" });
const coins = (amount: number): Action => ({ do: "setWallet", accountId: id, currency: "primogems", amount });
const fates = (amount: number): Action => ({ do: "setWallet", accountId: id, currency: "intertwined", amount });
const help = (until: string, does: string[], more = {}): Action => ({ do: "setHelp", accountId: id, help: { until, does, ...more } });
const tick = (itemId: string, count = 1, had?: boolean): Action => ({ do: "check", accountId: id, itemId, count, ...(had && { had }) });
const flow = (s: AppState, now: number, p = pack) => flowOf(p, offsetOf(p, s.accounts[0]!), s.data[s.accounts[0]!.id]!, now);
const have = (s: AppState, now: number) => flow(s, now).wallet.primogems;
const pulls = (n: number, t: number, from = 1): PullRecord[] => Array.from({ length: n }, (_, i) => [String(1000 + from + i), t, "Filler", 3]);
const history = (records: PullRecord[]): Action => ({ do: "importPulls", accountId: id, banner: "character", records });

describe("somebody else plays", () => {
  const s = run(fresh, at("2026-12-01"), coins(1000), help("2026-12-10", ["commissions", "welkin"]));
  it("adds every day once it is over, up to and with the last one, without the program running", () => {
    expect(have(s, at("2026-12-01", 20))).toBe(1000);
    expect(have(s, at("2026-12-02"))).toBe(1150);
    expect(have(s, at("2026-12-04"))).toBe(1450);
    expect(have(s, at("2026-12-11", 2))).toBe(1000 + 9 * 150);
    expect(have(s, at("2026-12-11", 4))).toBe(1000 + 10 * 150);
    expect(have(s, at("2027-02-01"))).toBe(1000 + 10 * 150);
    expect(helpNow(pack, 1, s.data[id]!, at("2026-12-11", 4))).toBeUndefined();
    expect(flow(s, at("2026-12-04")).lines.every((l) => l.sure === "estimated")).toBe(true);
    expect(s.data[id]!.wallet.primogems).toBe(1000);
  });
  it("counts a round when it is over, or on the last day if the help ends before", () => {
    const all = run(s, at("2026-12-01"), help("2026-12-20", ["abyss", "theater"]));
    expect(have(all, at("2026-12-15"))).toBe(1000);
    // The Abyss came round on the 16th. The next one and the Theater end with the help.
    expect(have(all, at("2026-12-17"))).toBe(1800);
    expect(have(all, at("2026-12-22"))).toBe(1000 + 800 + 800 + 1000);
  });
  it("leaves out a round that was done before, and one the person ticked off", () => {
    const had = run(fresh, at("2026-12-01"), coins(1000), tick("abyss", 1, true), help("", ["abyss"]));
    expect(have(had, at("2026-12-17"))).toBe(1000);
    const mine = run(s, at("2026-12-02"), tick("commissions"));
    expect(have(mine, at("2026-12-02", 13))).toBe(1150 + 60);
    expect(have(mine, at("2026-12-03"))).toBe(1000 + 2 * 150);
    expect(have(run(mine, at("2026-12-02", 13), tick("commissions", 0)), at("2026-12-02", 14))).toBe(1150);
  });
  it("keeps what was before when it is changed, turned off or paid less", () => {
    const off = run(s, at("2026-12-04"), { do: "setHelp", accountId: id, help: null });
    expect(have(off, at("2026-12-30"))).toBe(1450);
    const less = run(s, at("2026-12-04"), help("2026-12-10", ["commissions"], { gives: { commissions: 40 } }));
    expect(have(less, at("2026-12-05"))).toBe(1450 + 40);
    // Choosing on the first day is still one agreement.
    expect(run(s, at("2026-12-01", 13), help("2026-12-12", ["welkin"])).data[id]!.help).toHaveLength(1);
  });
  it("starts again from a number that is typed in", () => {
    const now = run(s, at("2026-12-05"), coins(5000));
    expect([have(now, at("2026-12-05", 13)), have(now, at("2026-12-06"))]).toEqual([5000, 5150]);
  });
  it("says so on the page, and doesn't nag about it", () => {
    const now = at("2026-12-04"), c = contentOf(s, pack, s.accounts[0]!, now);
    const item = c.lists.flatMap((l) => l.items).find((i) => i.id === "commissions")!;
    expect(item).toMatchObject({ by: "Somebody else", note: "Somebody else does this", done: 0 });
    expect(c.helper).toMatchObject({ on: true, left: "7", next: "+1,050 Primogems", nextTo: "10 December" });
    expect(c.pulls!.moves!.typed).toBe("1,000 Primogems");
    expect(c.pulls!.moves!.lines.map((l) => [l.name, l.gives])).toEqual([["Blessing of the Welkin Moon", "+270 Primogems"], ["Commissions and Katheryne's reward", "+180 Primogems"]]);
    expect(c.pulls!.banners[0]!.saved).toBe(9);
  });
  it("makes the savings to come larger, but not twice", () => {
    const now = at("2026-12-04");
    const later = (x: AppState) => contentOf(run(x, now, { do: "setPlan", accountId: id, change: { until: "2026-12-14", from: ["commissions"] } }), pack, x.accounts[0]!, now).pulls!.banners[0]!.later!.tries;
    const alone = run(s, now, { do: "setHelp", accountId: id, help: null });
    expect(later(s) - later(alone)).toBe(Math.floor((1450 + 600 + 7 * 90) / 160) - Math.floor((1450 + 600) / 160));
  });
});

describe("pulls and savings", () => {
  const s = run(fresh, at("2026-12-01"), coins(3200), fates(2));
  it("takes pulls off, tickets first, and only those made since", () => {
    const now = at("2026-12-05"), after = run(s, now, history([...pulls(30, at("2026-11-20")), ...pulls(10, at("2026-12-04"), 100)]));
    expect(flow(after, now).wallet).toEqual({ primogems: 3200 - 8 * 160, intertwined: 0 });
    expect(after.data[id]!.wallet).toEqual({ primogems: 3200, intertwined: 2 });
  });
  it("counts a pull once, noted by hand and read later", () => {
    const noted = run(s, at("2026-12-04"), { do: "pull", accountId: id, banner: "character", count: 10 });
    expect(have(noted, at("2026-12-04", 13))).toBe(3200 - 8 * 160);
    expect(have(run(noted, at("2026-12-05"), history(pulls(10, at("2026-12-04", 11), 100))), at("2026-12-05"))).toBe(3200 - 8 * 160);
    expect(have(run(noted, at("2026-12-05"), history(pulls(12, at("2026-12-04", 11), 100))), at("2026-12-05"))).toBe(3200 - 10 * 160);
  });
  it("never goes below nothing, and says that something is missing", () => {
    const now = at("2026-12-05"), f = flow(run(s, now, history(pulls(40, at("2026-12-04"), 100))), now);
    expect([f.wallet.primogems, f.short]).toEqual([0, true]);
  });
  it("takes nothing off for free pulls, and can be told to leave the savings alone", () => {
    const now = at("2026-12-05");
    expect(have(run(s, now, history(pulls(5, at("2026-12-04"), 100).map((r) => [r[0], r[1], r[2], r[3], "", "free"]))), now)).toBe(3200);
    const still = run(s, now, history(pulls(7, at("2026-12-04"), 100)), { do: "keepCount", accountId: id, on: false });
    expect(have(run(still, at("2026-12-06"), tick("commissions")), at("2026-12-07"))).toBe(3200 - 5 * 160);
    expect(have(run(run(still, at("2026-12-08"), { do: "keepCount", accountId: id, on: true }), at("2026-12-09"), tick("commissions")), at("2026-12-10"))).toBe(3200 - 5 * 160 + 60);
  });
  it("begins for older savings only from now on", () => {
    const old = structuredClone(s); delete old.data[id]!.walletAt;
    const now = at("2026-12-05"), after = run(old, now, history(pulls(10, at("2026-12-04"), 100)));
    expect(have(after, now)).toBe(3200);
  });
  it("asks when a read number differs, but not when it agrees with the count", () => {
    const now = at("2026-12-05"), after = run(s, now, tick("commissions"));
    const read = (amount: number) => run(after, at("2026-12-05", 14), { do: "importWallet", accountId: id, currency: "primogems", amount }).data[id]!;
    expect(read(3260)).toMatchObject({ wallet: { primogems: 3260 }, walletPending: {} });
    expect(read(9999)).toMatchObject({ wallet: { primogems: 3200 }, walletPending: { primogems: 9999 } });
  });
  it("adds what a redeemed code gave", () => {
    const codes = [{ code: "GIFT", gives: ["Primogem, 60", "Mora, 10,000"] }];
    const now = at("2026-12-05"), after = run(s, now, { do: "importAbout", accountId: id, about: { codes } }, { do: "redeemed", accountId: id, code: "GIFT", what: { how: "done", text: "" } });
    expect(have(after, now)).toBe(3260);
    expect(have(run(after, now, { do: "redeemed", accountId: id, code: "OTHER", what: { how: "had", text: "" } }), now)).toBe(3260);
    expect(amountsIn(load("star-rail"), ["Stellar Jade ×50; Credit ×10000"])).toEqual({ jade: 50 });
  });
});

describe("what was really seen", () => {
  const month = (amount: number): Action => ({ do: "importEarned", accountId: id, months: { "2026-12": [{ currency: "primogems", amount }] } });
  const s = run(run(fresh, at("2026-12-01"), coins(1000), help("", ["commissions"])), at("2026-12-02", 1), month(500));
  it("puts the game's own record in place of every guess between two readings", () => {
    const t = run(s, at("2026-12-05"), month(900));
    expect(flow(t, at("2026-12-05")).lines.map((l) => l.by)).toEqual(["record"]);
    expect(have(t, at("2026-12-05"))).toBe(1400);
    // After the reading the guesses go on, until the next one.
    expect(have(t, at("2026-12-07"))).toBe(1400 + 120);
    const u = run(t, at("2026-12-07"), month(1000));
    expect(have(u, at("2026-12-07"))).toBe(1500);
    expect(u.data[id]!.gains!.filter((g) => g.by === "record")).toHaveLength(1);
  });
  it("goes on into the next month, but not over a gap", () => {
    const into = run(s, at("2027-01-02"), { do: "importEarned", accountId: id, months: { "2026-12": [{ currency: "primogems", amount: 700 }], "2027-01": [{ currency: "primogems", amount: 90 }] } });
    expect(have(into, at("2027-01-02"))).toBe(1000 + 200 + 90);
    const gap = run(s, at("2027-02-02"), { do: "importEarned", accountId: id, months: { "2027-02": [{ currency: "primogems", amount: 60 }] } });
    expect(gap.data[id]!.gains!.some((g) => g.by === "record")).toBe(false);
  });
  it("adds an event when it is seen done, and one that ran out while somebody saw to them", () => {
    const ends = at("2026-12-10"), pays = { currency: "primogems", amount: 420 };
    const events = (done: boolean): Action => ({ do: "importAbout", accountId: id, about: { events: [{ name: "Fair", ends, done, ...(!done && { pays }) }] } });
    const t = run(run(fresh, at("2026-12-01"), coins(1000)), at("2026-12-02"), events(false));
    expect(have(run(t, at("2026-12-03"), events(true)), at("2026-12-03"))).toBe(1420);
    expect(have(t, at("2026-12-11"))).toBe(1000);
    const seen = run(t, at("2026-12-02"), help("", ["events"]));
    expect(have(seen, at("2026-12-11"))).toBe(1420);
    expect(have(run(seen, at("2026-12-12"), { do: "importAbout", accountId: id, about: { events: [] } }), at("2026-12-12"))).toBe(1420);
  });
  it("doesn't add what the account shows as done if it may be in the savings already", () => {
    const done = (from: number): Action => ({ do: "importDone", accountId: id, itemId: "abyss", count: 1, watch: { from } });
    const t = run(fresh, at("2026-12-01"), coins(1000));
    expect(have(run(t, at("2026-12-02"), done(at("2026-11-30"))), at("2026-12-02"))).toBe(1000);
    expect(have(run(t, at("2026-12-02"), done(at("2026-12-01", 13))), at("2026-12-02"))).toBe(1800);
  });
});

describe("the months", () => {
  it("remember what was counted before a new number was typed in", () => {
    let s = run(fresh, at("2026-11-30"), coins(1600), help("", ["commissions"]));
    s = run(s, at("2026-12-30"), coins(5000));
    const rows = savingsLog(pack, s.data[id]!, at("2026-12-31"), 1);
    expect(rows.map((r) => [r.month, r.left?.pulls])).toEqual([["2026-11", 10], ["2026-12", 31]]);
    expect(s.data[id]!.purse!["2026-12-20"]!.primogems).toBe(1600 + 20 * 60);
  });
  it("hold in every game: each reward is something that comes back", () => {
    for (const g of ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"]) {
      const p = load(g), t = at("2026-12-01"), a = `${p.id}-main`;
      let s = run(newState(), t, { do: "addPack", pack: p });
      expect(s.accounts).toHaveLength(1);
      const coin = p.banners[0]!.pays[0]!.currency, does = p.rewards!.map((r) => r.id);
      s = run(s, t, { do: "setWallet", accountId: a, currency: coin, amount: 0 }, { do: "setHelp", accountId: a, help: { until: "2026-12-31", does } });
      const f = flow(s, at("2027-01-02"), p);
      expect(new Set(f.lines.map((l) => l.id))).toEqual(new Set(does.filter((x) => x !== "events")));
      const each = p.rewards!.find((r) => p.checklist.some((c) => c.id === r.id))!;
      expect(f.lines.filter((l) => l.id === each.id)).toHaveLength(31);
    }
  });
});
