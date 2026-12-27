import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { act, newState, type Action } from "../app/core/state";
import type { AppState, GamePack, Leak } from "../app/core/types";
import { contentOf } from "../app/ui/content";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const T = Date.UTC(2026, 11, 27, 18, 0);
const HOUR = 3_600_000;
const id = "genshin-main";
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), s);
const fresh = run(newState(), { do: "addPack", pack, server: "europe" });
const show = (s: AppState, now = T) => contentOf(s, pack, s.accounts[0]!, now);
const item = (c: ReturnType<typeof show>, name: string) => c.lists.flatMap((l) => l.items).find((i) => i.id === name)!;

describe("what the screens are given", () => {
  it("says so when nothing has been typed in", () => {
    const c = show(fresh);
    expect(c.energies[0]).toMatchObject({ now: null, full: "" });
    expect(c.pulls!.banners.map((b) => b.since)).toEqual([0, 0, 0]);
    expect(c.next).toEqual([]);
    // Parts that don't exist yet are left out, not shown empty.
    expect([c.team, c.trials]).toEqual([undefined, undefined]);
    expect(c.backlog).toMatchObject({ pulls: null, areas: [], events: [] });
    expect(c.roster!.people).toEqual([]);
  });
  it("counts resin up and puts the moment it is full on the list", () => {
    const s = run(fresh, { do: "typeStamina", accountId: id, staminaId: "resin", value: 124 });
    expect(show(s).energies[0]).toMatchObject({ now: 124, full: "10h 8m", sure: "Estimated" });
    expect(show(s).next).toMatchObject([{ what: "Resin is full" }]);
    expect(show(s, T + 16 * 60_000).energies[0]!.now).toBe(126);
    expect(show(s, T + 11 * HOUR).energies[0]).toMatchObject({ now: 200, full: "" });
  });
  it("brings ticks back at the right reset", () => {
    const s = run(fresh, ...["commissions", "bosses", "expeditions"].map((itemId) => ({ do: "check" as const, accountId: id, itemId, count: itemId === "bosses" ? 2 : 1 })));
    // Europe resets at 03:00 UTC. This is a Sunday, so the week turns over too.
    const before = show(s, Date.UTC(2026, 11, 28, 2, 59));
    const after = show(s, Date.UTC(2026, 11, 28, 3, 0));
    expect([item(before, "commissions").done, item(before, "bosses").done]).toEqual([1, 2]);
    expect([item(after, "commissions").done, item(after, "bosses").done]).toEqual([0, 0]);
    expect(item(after, "expeditions").done).toBe(1);
    expect(item(show(s, T + 20 * HOUR), "expeditions").done).toBe(0);
  });
  it("works out wishes from what was saved", () => {
    const s = run(fresh,
      { do: "setWallet", accountId: id, currency: "primogems", amount: 1700 },
      { do: "setWallet", accountId: id, currency: "intertwined", amount: 5 },
      { do: "setCounter", accountId: id, key: "character/five", pulls: 41 });
    const [character, weapon, standard] = show(s).pulls!.banners;
    expect(character).toMatchObject({ since: 41, saved: 15, tries: 15, most: 139, mostCost: "22,240 Primogems", chanceSure: "Estimated", sure: false });
    expect(weapon!.saved).toBe(15);
    expect(standard!.saved).toBe(10);
    expect(standard!.sure).toBeUndefined();
  });
  it("shows no leak when leaks are switched off", () => {
    const leak: Leak = { id: "x", packId: "genshin", kind: "Character", name: "Someone", note: "", source: "Test", fetched: "today", version: "9.9" };
    const s = run(fresh, { do: "setLeaks", leaks: [leak] }, { do: "settings", change: { showLeaks: true } });
    expect(show(s).leaks).toHaveLength(1);
    expect(show(run(s, { do: "settings", change: { showLeaks: false } })).leaks).toEqual([]);
  });
});
