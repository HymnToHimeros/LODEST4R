import { describe, expect, it, vi } from "vitest";
import { Store, type FoundGame, type Host } from "../app/core/host";
import { leftOpen } from "../app/core/left";
import { toSay } from "../app/core/reminders";
import { act, emptyData, newState, readState } from "../app/core/state";
import { givesUp, matters, restUntil, tempoOf } from "../app/core/tempo";
import type { AppState, GamePack } from "../app/core/types";
import { firstViews } from "../app/ui/plus";
import { during, Photos } from "../app/ui/photos";
import { compare, Starts } from "../app/ui/starts";
import { stepNow } from "../app/ui/whole";
import genshin from "../games/genshin/game.json";
import starRail from "../games/star-rail/game.json";

const MINUTE = 60_000, HOUR = 60 * MINUTE;
const NOW = Date.parse("2026-12-29T18:00:00Z");
const pack = genshin as unknown as GamePack;
const start = () => act(act(newState(), { do: "addPack", pack, server: "europe" }, NOW), { do: "addPack", pack: starRail as unknown as GamePack }, NOW);
const accountOf = (s: AppState, id = pack.id) => s.accounts.find((a) => a.packId === id)!;

describe("starting a game", () => {
  const found = (x: Partial<FoundGame> = {}): FoundGame => ({ by: "game", path: "C:/x.exe", maker: "The launcher", version: "7.3.0", photos: false, ...x });
  async function desk(parts: Partial<Host> = {}, where: FoundGame = found()) {
    let text = JSON.stringify(start());
    const startGame = vi.fn(async (_: string, through: boolean) => (through ? "maker" : where.by!) as string);
    const host = { load: async () => ({ text, previous: null }), save: async (t: string) => { text = t; return true; }, onOtherSave: () => {}, findGame: async () => where, startGame, newestGame: async () => ({ now: "7.3.0", soon: null }), ...parts } as unknown as Host;
    const store = new Store(host);
    await store.start();
    const starts = new Starts(store, host);
    await starts.look([pack.id]);
    await starts.check(NOW);
    return { store, starts, startGame };
  }

  it("goes from ready to starting to running and back", async () => {
    const { starts, startGame } = await desk();
    expect(starts.view(pack)).toMatchObject({ state: "ready", label: "Start" });
    starts.view(pack)!.go();
    expect(starts.view(pack)!.state).toBe("starting");
    // A second press while it starts does nothing.
    await starts.start(pack.id);
    expect(startGame).toHaveBeenCalledTimes(1);
    starts.opened([pack.windowTitles[0]!]);
    expect(starts.view(pack)!.state).toBe("open");
    await starts.start(pack.id);
    expect(startGame).toHaveBeenCalledTimes(1);
    starts.opened([]);
    expect(starts.view(pack)!.state).toBe("ready");
  });

  it("says beforehand that Windows asks this one time, and looks again afterwards", async () => {
    let rights: "once" | "given" = "once", go = () => {};
    const { starts } = await desk({ findGame: async () => found({ rights }), startGame: () => new Promise((r) => { go = () => { rights = "given"; r("game"); }; }) });
    const begun = starts.start(pack.id);
    expect(starts.view(pack)!.note).toBe("Windows asks for your yes, this one time.");
    go();
    await begun;
    await vi.waitFor(() => expect(starts.found.get(pack.id)!.rights).toBe("given"));
    expect(starts.view(pack)).not.toHaveProperty("note");
  });

  it("says when an update waits, and opens the launcher for it", async () => {
    const { starts, startGame } = await desk({ newestGame: async () => ({ now: "7.4.0", soon: null }) });
    const v = starts.view(pack)!;
    expect(v).toMatchObject({ state: "update", label: "Update", note: "Version 7.4 is out, and you have 7.3. This opens The launcher." });
    v.go();
    expect(startGame).toHaveBeenLastCalledWith(pack.id, true);
    v.other!.go();
    expect(startGame).toHaveBeenLastCalledWith(pack.id, false);
  });

  it("tells about a version that can be downloaded ahead", async () => {
    const { starts } = await desk({ newestGame: async () => ({ now: "7.3.0", soon: "7.4.0" }) });
    expect(starts.view(pack)).toMatchObject({ state: "ready", news: true, note: "Version 7.4 can be downloaded ahead." });
  });

  it("asks nobody about versions once that is switched off, or where a shop updates the game", async () => {
    const newestGame = vi.fn(async () => ({ now: "9.0.0", soon: null }));
    const { store, starts } = await desk({ newestGame }, found({ by: "steam" }));
    expect(newestGame).not.toHaveBeenCalled();
    await store.do({ do: "settings", change: { versions: false } });
    await starts.check(NOW + 24 * HOUR);
    expect(newestGame).not.toHaveBeenCalled();
    expect(starts.view(pack)!.state).toBe("ready");
  });

  it("offers to choose the file when the game isn't found, and says plainly what went wrong", async () => {
    const { starts, store } = await desk({ startGame: async () => { throw new Error("It wasn't started."); } }, found({ by: null, version: null }));
    expect(starts.view(pack)).toMatchObject({ state: "missing", label: "Find the game" });
    await starts.start(pack.id);
    expect(store.notice).toBe("It wasn't started.");
    expect(starts.view(pack)!.state).toBe("missing");
  });

  it("knows the older version", () => {
    expect([compare("7.3.0", "7.4.0"), compare("7.10.0", "7.9.0"), compare("3.7", "3.7.0"), compare("3.7.1", "3.7")]).toEqual([-1, 1, 0, 1]);
  });
});

describe("how much of a game somebody wants to do", () => {
  it("keeps the daily things and leaves the long rounds out", () => {
    const s = start(), a = accountOf(s), d = { ...emptyData(), stamina: { resin: { value: 200, at: NOW, source: "typed" as const } } };
    const names = (how: "all" | "essentials" | "rest") => firstViews(pack, a, d, NOW, { how }).map((x) => x.id);
    expect(names("essentials").length).toBeGreaterThan(0);
    expect(names("essentials").length).toBeLessThan(names("all").length);
    for (const id of names("essentials")) expect(names("all")).toContain(id);
    expect(names("rest")).toEqual([]);
    expect(matters({ how: "rest" }, pack, { id: "codes", what: "codes" })).toBe(true);
  });

  it("says how many pulls that leaves behind, more the less somebody does", () => {
    const s = start(), a = accountOf(s), d = emptyData(), n = (how: "all" | "essentials" | "rest") => givesUp(how, pack, a, d, NOW);
    expect(n("all")).toBe(0);
    expect(n("essentials")).toBeGreaterThan(0);
    expect(n("rest")).toBeGreaterThan(n("essentials"));
  });

  it("ends a rest by itself, and survives being saved", () => {
    const until = restUntil(pack, NOW);
    expect(until).toBeGreaterThan(NOW);
    const s = readState(JSON.stringify(act(start(), { do: "tempo", packId: pack.id, tempo: { how: "rest", until } }, NOW)))!;
    expect(tempoOf(s, pack.id, NOW).how).toBe("rest");
    expect(tempoOf(s, pack.id, until + 1).how).toBe("all");
    expect(tempoOf(act(s, { do: "tempo", packId: pack.id, tempo: { how: "all" } }, NOW), pack.id, NOW).how).toBe("all");
  });
});

describe("what was left open", () => {
  const played = (minutes: number) => {
    let s = act(start(), { do: "typeStamina", accountId: accountOf(start()).id, staminaId: "resin", value: 190 }, NOW);
    s = act(s, { do: "settings", change: { reminders: { ...s.settings.reminders, on: true, daily: false, stamina: false, ending: false } } }, NOW);
    return act(s, { do: "played", packId: pack.id, from: NOW - minutes * MINUTE, to: NOW, minutes }, NOW);
  };
  it("is said once, a few minutes after the game was closed", () => {
    const s = played(30);
    expect(leftOpen(s, NOW + MINUTE)).toEqual([]);
    const [one, ...more] = leftOpen(s, NOW + 10 * MINUTE);
    expect(more).toEqual([]);
    expect(one!.text).toMatch(/^Still open today: .+\. .+ runs full in /);
    const { messages, said } = toSay(s, NOW + 10 * MINUTE);
    expect(messages).toHaveLength(1);
    expect(toSay({ ...s, told: said }, NOW + 11 * MINUTE).messages).toEqual([]);
    expect(leftOpen(s, NOW + HOUR)).toEqual([]);
  });
  it("isn't said after a short look, during a rest, or when it is switched off", () => {
    expect(leftOpen(played(1), NOW + 10 * MINUTE)).toEqual([]);
    const s = played(30);
    expect(leftOpen(act(s, { do: "tempo", packId: pack.id, tempo: { how: "rest" } }, NOW), NOW + 10 * MINUTE)).toEqual([]);
    const off = act(s, { do: "settings", change: { reminders: { ...s.settings.reminders, left: false } } }, NOW);
    expect(toSay(off, NOW + 10 * MINUTE).messages).toEqual([]);
  });
});

describe("the rest", () => {
  it("shows the step over the game until the way is over", () => {
    const s = start(), a = accountOf(s);
    const step = { id: "stamina-resin", packId: pack.id, accountId: a.id, what: "stamina" as const, name: "Resin", why: "", minutes: 3, count: 2, spends: 40, worth: 1, ends: NOW };
    const on = act(s, { do: "route", route: { began: NOW, minutes: 20, steps: [step], at: 0, since: NOW } }, NOW);
    expect(stepNow(s)).toBeUndefined();
    expect(stepNow(on)).toMatchObject({ name: "Spend 80 Resin", packId: pack.id, at: 1, of: 1 });
    expect(stepNow(act(on, { do: "step", how: "yes" }, NOW + MINUTE))).toBeUndefined();
  });

  it("puts a picture to the evening it was taken on, and asks for them once", async () => {
    const list = [{ name: "a.png", at: NOW - HOUR }, { name: "b.png", at: NOW }, { name: "c.png", at: NOW + 2 * MINUTE }];
    expect(during(list, NOW - 10 * MINUTE, NOW).map((p) => p.name)).toEqual(["b.png", "c.png"]);
    const photosOf = vi.fn(async () => list), refresh = vi.fn();
    const photos = new Photos({ refresh } as unknown as Store, { photosOf } as unknown as Host);
    expect(photos.of("x", 0, NOW)).toEqual([]);
    await Promise.resolve(); await Promise.resolve();
    expect(photos.of("x", 0, NOW + 1)).toEqual(list);
    expect(photosOf).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("knows old saved files without any of this", () => {
    const old = JSON.parse(JSON.stringify(start()));
    delete old.settings.versions; delete old.settings.reminders.left; delete old.tempo;
    const s = readState(JSON.stringify(old))!;
    expect([s.settings.versions, s.settings.reminders.left, tempoOf(s, pack.id, NOW).how]).toEqual([true, true, "all"]);
  });
});
