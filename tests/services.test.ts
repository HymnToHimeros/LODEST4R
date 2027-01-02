import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { flowOf, offsetOf } from "../app/core/flow";
import { daysOf, lastDay, servicesOf } from "../app/core/services";
import { act, newState, type Action } from "../app/core/state";
import type { AppState, GamePack } from "../app/core/types";
import { contentOf } from "../app/ui/content";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack, id = "genshin-main";
/** On the European server (UTC+1) a day begins at 03:00 UTC. */
const at = (day: string, hour = 12) => Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`);
const run = (s: AppState, now: number, ...todo: Action[]) => todo.reduce((x, a) => act(x, a, now), s);
const fresh = run(newState(), at("2026-10-01"), { do: "addPack", pack, server: "europe" });
const help = (begin: string | undefined, until: string, does = ["commissions"], who = "Mika"): Action => ({ do: "setHelp", accountId: id, help: { who, until, does, ...(begin && { begin }) } });
const past = (was: number | undefined, begin: string, until: string): Action => ({ do: "pastHelp", accountId: id, was, help: { begin, until, does: ["commissions"] } });
const all = (s: AppState, now: number) => servicesOf(pack, offsetOf(pack, s.accounts[0]!), s.data[id]!, now);
const page = (s: AppState, now: number) => contentOf(s, pack, s.accounts[0]!, now).helper!;

describe("how long somebody looks after an account", () => {
  const now = at("2026-12-29");
  it("counts days with both ends included", () => {
    expect([daysOf("2026-11-08", "2027-01-06"), lastDay("2026-11-08", 60), lastDay("2026-11-08", 1)]).toEqual([60, "2027-01-06", "2026-11-08"]);
  });
  it("takes a service that began long before it was typed in", () => {
    const s = run(fresh, now, help("2026-11-08", "2027-01-06"));
    expect(all(s, now)).toMatchObject([{ who: "Mika", begin: "2026-11-08", until: "2027-01-06", state: "now", total: 60, done: 51, left: 9 }]);
    expect(page(s, now)).toMatchObject({ on: true, begin: "2026-11-08", until: "2027-01-06", today: "2026-12-29", service: { days: "8 November 2026 to 6 January 2027" }, earlier: [] });
    // The day of the game changes at 04:00 on the server, not at midnight.
    expect(all(s, at("2027-01-07", 2))[0]).toMatchObject({ state: "now", done: 59, left: 1 });
    expect(all(s, at("2027-01-07", 3))[0]).toMatchObject({ state: "over", done: 60, left: 0 });
  });
  it("says that nobody looked before, and counts only what was really seen", () => {
    const s = run(run(run(fresh, now, help("2026-11-08", "2027-01-06")), now, { do: "importDone", accountId: id, itemId: "commissions", count: 1, by: "hoyolab-notes" }), now);
    const later = all(s, at("2026-12-30"))[0]!;
    expect(later.seen).toEqual({ done: 1, missed: 0, unknown: 51 });
  });
  it("adds nothing to savings that were typed in after those days", () => {
    const s = run(fresh, now, { do: "setWallet", accountId: id, currency: "primogems", amount: 1000 }, help("2026-11-08", "2027-01-06"));
    const have = (t: number) => flowOf(pack, offsetOf(pack, s.accounts[0]!), s.data[id]!, t).wallet.primogems;
    expect([have(now + 1000), have(at("2026-12-30"))]).toEqual([1000, 1060]);
  });
  it("stays one service when its tasks, name or last day change", () => {
    let s = run(fresh, at("2026-11-08"), help(undefined, "2027-01-06"));
    s = run(s, at("2026-12-01"), help(undefined, "2027-01-06", ["commissions", "bosses"]));
    s = run(s, now, help(undefined, "2027-01-10", ["commissions", "bosses"], "Ren"));
    expect(all(s, now)).toMatchObject([{ who: "Ren", begin: "2026-11-08", until: "2027-01-10", total: 64 }]);
    // Another first day moves the whole of it, and what was done is kept.
    s = run(s, now, help("2026-11-01", "2027-01-10", ["commissions", "bosses"], "Ren"));
    expect(all(s, now)).toMatchObject([{ begin: "2026-11-01", total: 71 }]);
  });
  it("runs from the press on, also on a page that was drawn a blink before it", () => {
    const s = run(fresh, now, help(undefined, "2027-01-06"));
    expect(all(s, now - 40)).toMatchObject([{ state: "now", total: 9, done: 0, left: 9 }]);
  });
  it("can be planned, and called off", () => {
    const s = run(fresh, now, help("2027-01-10", "2027-01-19"));
    expect(all(s, now)).toMatchObject([{ state: "ahead", total: 10, done: 0, left: 10 }]);
    expect(page(s, now).on).toBe(true);
    expect(all(run(s, now, { do: "setHelp", accountId: id, help: null }), now)).toEqual([]);
  });
  it("keeps the services that are over, and takes earlier ones typed in", () => {
    let s = run(fresh, now, help("2026-11-08", ""), past(undefined, "2026-06-01", "2026-06-30"));
    expect(page(s, now).earlier).toMatchObject([{ total: 30, days: "1 June 2026 to 30 June 2026" }]);
    expect(all(s, now).at(-1)).toMatchObject({ state: "now", done: 51 });
    // One that isn't over yet is no earlier one.
    expect(all(run(s, now, past(undefined, "2026-12-20", "2026-12-29")), now)).toHaveLength(2);
    s = run(s, now, { do: "setHelp", accountId: id, help: null });
    expect(page(s, now + 1000)).toMatchObject({ on: false, begin: "", until: "", earlier: [{ until: "2026-12-29" }, { until: "2026-06-30" }] });
    s = run(s, now, { do: "pastHelp", accountId: id, was: all(s, now + 1000)[0]!.from, help: null });
    expect(all(s, now + 1000)).toHaveLength(1);
  });
  it("never lets two services cover the same days", () => {
    const s = run(fresh, now, help("2026-11-08", "2027-01-06"), past(undefined, "2026-10-01", "2026-10-20"));
    for (const [from, to] of [["2026-12-01", "2026-12-10"], ["2026-11-01", "2026-11-08"], ["2026-10-20", "2026-10-25"]] as const) expect(all(run(s, now, past(undefined, from, to)), now)).toEqual(all(s, now));
    // Days that only touch each other are fine.
    expect(all(run(s, now, past(undefined, "2026-10-21", "2026-11-07")), now)).toHaveLength(3);
    // Nor may the first day be moved into the one before.
    expect(all(run(s, now, help("2026-10-15", "2027-01-06")), now)).toEqual(all(s, now));
    expect(page(run(s, now, past(undefined, "2026-12-01", "2026-12-10")), now).on).toBe(true);
  });
  it("goes on as the same service when it is begun again with the same first day", () => {
    const end: Action = { do: "setHelp", accountId: id, help: null };
    let s = run(fresh, now, help("2026-11-08", "2027-01-06"), end);
    // The page looks at the clock only now and then, but sees at once that it is over.
    expect(page(s, now - 2000)).toMatchObject({ on: false, earlier: [{ until: "2026-12-29" }] });
    s = run(s, now + 60_000, help("2026-11-08", "2027-01-06"));
    expect(all(s, now + 60_000)).toMatchObject([{ state: "now", begin: "2026-11-08", total: 60, done: 51 }]);
    // Begun again as of today, it is a new one, and taking the old one away leaves it alone.
    s = run(run(s, now + 120_000, end), now + 180_000, help("2026-12-29", "2027-01-06"));
    const [old, going] = all(s, now + 180_000);
    expect([old!.state, going!.state, going!.total]).toEqual(["over", "now", 9]);
    s = run(s, now + 180_000, { do: "pastHelp", accountId: id, was: old!.from, help: null });
    expect(all(s, now + 180_000)).toMatchObject([{ state: "now", total: 9 }]);
  });
});
