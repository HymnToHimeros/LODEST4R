import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { Host } from "../app/core/host";
import { Store } from "../app/core/host";
import { act, newState, type Action } from "../app/core/state";
import type { GamePack } from "../app/core/types";
import { actionsFor } from "../app/ui/content";
import { openGames } from "../app/ui/games";
import { Playing } from "../app/ui/playing";
import { wholeOf } from "../app/ui/whole";
import { marksOf, rowsOf } from "../design/screens/whole/Calendar";
import { everything, search } from "../design/screens/whole/index-of";
import { place } from "../design/screens/whole/night";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const pack = load("genshin");
const T = new Date(2026, 11, 28, 12).getTime(), MIN = 60_000, DAY = 86_400_000;
const id = "genshin-main";
const start = (...a: Action[]) => [{ do: "addPack", pack, server: "europe" } as Action, ...a].reduce((s, x) => act(s, x, T), newState());
const host = (more: Partial<Host> = {}): Host => ({ load: async () => ({ text: null, previous: null }), save: async () => true, onOtherSave: () => {}, ...more }) as unknown as Host;
const open = async (s = start(), more: Partial<Host> = {}) => {
  const h = host({ load: async () => ({ text: JSON.stringify(s), previous: null }), ...more });
  const store = new Store(h);
  await store.start();
  const games = () => openGames(store, store.state, T);
  return { store, h, games, whole: () => wholeOf(store, h, store.state, games(), T) };
};

describe("the pages of all games", () => {
  it("plans within the time and leaves out what was put aside", async () => {
    const { whole } = await open();
    const { route } = whole();
    const all = route.plan(60, []);
    expect(all.steps.length).toBeGreaterThan(1);
    expect(all.minutes).toBeLessThanOrEqual(60);
    expect(route.plan(60, [all.steps[0]!.id]).steps.some((s) => s.id === all.steps[0]!.id)).toBe(false);
  });
  it("shows a sky, a calendar, savings and a journal for an account that has nothing yet", async () => {
    const { whole } = await open();
    const w = whole();
    expect(w.sky()[0]!.stars).toEqual([]);
    expect(w.calendar().lanes).toHaveLength(1);
    expect(w.savings()[0]!.game.content.id).toBe("genshin");
    expect(w.journal().sessions).toEqual([]);
  });
  it("never lays two names of the calendar over each other", () => {
    const items = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, kind: "event" as const, name: "x", note: "", at: T + (i % 14) * 3 * DAY, runs: true, sure: "Exact" }));
    const rows = rowsOf(marksOf(items), T, 42).all;
    for (const a of rows) for (const b of rows) if (a !== b && a.row === b.row && !a.flip && !b.flip) expect(Math.abs(a.at - b.at)).toBeGreaterThanOrEqual(9);
  });
  it("draws the same sky for the same pulls", async () => {
    const { games } = await open();
    const parts = [{ game: games()[0]!, stars: Array.from({ length: 20 }, (_, i) => ({ name: `${i}`, at: i, pulls: 10, hard: 90 })), dust: 5, one: "a", many: "b" }];
    const sky = place(parts, 1600, 900);
    expect(place(parts, 1600, 900)).toEqual(sky);
    expect(sky.every((s) => s.x > 0 && s.x < 1600 && s.y > 0 && s.y < 900)).toBe(true);
  });
});

describe("a rehearsal", () => {
  it("starts at the real count, keeps the promise of the pity, and saves nothing", async () => {
    const { store } = await open();
    const saved = JSON.stringify(store.state);
    for (const b of pack.banners) {
      const r = actionsFor(store, pack, id).rehearse!(`${b.id}/${b.counters[0]!.id}`)!;
      let s = r.stand, dry = 0;
      for (let i = 0; i < 3000; i++) { const x = r.pull(s); s = x.next; dry = x.hit ? 0 : dry + 1; expect(dry).toBeLessThan(b.counters[0]!.hard); }
    }
    expect(JSON.stringify(store.state)).toBe(saved);
  });
});

describe("the search", () => {
  it("finds by any part of a name, the closest first, and knows the way there", async () => {
    const { store, games } = await open();
    actionsFor(store, pack, id).addPerson({ name: "Raiden Shogun", level: 90, rank: 0, rarity: 5 });
    await vi.waitFor(() => expect(games()[0]!.content.roster!.people.length).toBe(1));
    const all = everything(games(), [{ id: "savings", name: "Savings" }]);
    expect(search(all, "shog")[0]).toMatchObject({ name: "Raiden Shogun", page: "people" });
    expect(search(all, "  sàvings ")[0]).toMatchObject({ page: "savings" });
    expect(search(all, "")).toEqual([]);
    expect(search(all, "qqqq")).toEqual([]);
  });
});

describe("noticing that somebody plays", () => {
  it("counts only the time the game is in front, not a sleeping computer", async () => {
    let at = 0;
    const { store, h } = await open(start(), { seen: async () => ({ since: 0, titles: { [pack.windowTitles[0]!]: at } }) });
    const soon = vi.fn();
    const p = new Playing(store, h, { soon });
    for (let m = 0; m <= 30; m += 0.5) { at = T + m * MIN; await p.tick(at); }
    // Two hours of sleep, still in front afterwards.
    at = T + 150 * MIN; await p.tick(at);
    // Then another window for ten minutes.
    for (let m = 151; m < 161; m++) await p.tick(T + m * MIN);
    const total = store.state.journal!.reduce((n, s) => n + s.minutes, 0);
    expect(total).toBeGreaterThan(28);
    expect(total).toBeLessThan(33);
    expect(soon).toHaveBeenCalled();
  });
  it("writes nothing when no game was in front", async () => {
    const { store, h } = await open(start(), { seen: async () => ({ since: 0, titles: {} }) });
    const p = new Playing(store, h, { soon: () => {} });
    for (let m = 0; m < 10; m++) await p.tick(T + m * MIN);
    expect(store.state.journal ?? []).toEqual([]);
  });
});
