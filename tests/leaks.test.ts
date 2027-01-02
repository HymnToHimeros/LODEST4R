import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Leaked, Live, Newcomer } from "../app/core/live";
import { act, newState, visibleLeaks, type Action } from "../app/core/state";
import type { AppState, GamePack } from "../app/core/types";
import { leaksOf } from "../app/ui/leaks";

const HOUR = 3_600_000, NOW = Date.UTC(2027, 0, 10, 12);
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, NOW), s);
const pack: GamePack = { ...JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack, versions: { days: 42, half: 21, stream: 12, list: [{ name: "7.3", from: "2026-12-16" }, { name: "7.4" }, { name: "7.5" }] } };
const leak = (id: string, more: Partial<Leaked> = {}): Leaked => ({ id: `Seele_Leaks/${id}`, name: `Leak ${id}`, kind: "Event", note: "What it says.", at: new Date(NOW - 30 * HOUR).toISOString(), url: `https://t.me/Seele_Leaks/${id}`, ...more });
const somebody: Newcomer = { id: "character-1", name: "Somebody", kind: "character", version: "after 7.3", about: ["5-star", "Hydro"], sources: [{ name: "Nanoka", url: "https://nanoka.cc" }] };
const state = (live: Partial<Live> = {}, change: Partial<AppState["settings"]> = {}): AppState => {
  const s = run(newState(), { do: "addPack", pack, server: "europe" }, { do: "settings", change: { showLeaks: true, ...change } });
  return { ...s, live: { genshin: { at: NOW - 12 * 60_000, stamps: {}, ...live } } };
};
const show = (s: AppState, now = NOW) => leaksOf(s, pack, now);

describe("what is leaked", () => {
  it("puts the next version first, and what belongs to none last", () => {
    const { leaks } = show(state({ newcomers: [somebody], leaks: [leak("1"), leak("2", { version: "7.6" }), leak("3", { version: "7.4" })] }));
    expect(leaks.map((v) => [v.version, v.people.map((p) => p.name), v.items.map((i) => i.name)])).toEqual([["Version 7.4", ["Somebody"], ["Leak 3"]], ["Version 7.6", [], ["Leak 2"]], ["No version named", [], ["Leak 1"]]]);
    expect(leaks[0]!.begins).toMatchObject({ iso: "2027-01-27", day: "27 January", left: "in 17 days", sure: "Rule of thumb" });
    expect(leaks[1]!.begins).toBeUndefined();
  });
  it("knows what comes next even where nobody has named it", () => {
    const bare = { ...pack, versions: { ...pack.versions!, list: [{ name: "7.3", from: "2026-12-16" }] } };
    expect(leaksOf(state({ newcomers: [somebody] }), bare, NOW).leaks).toMatchObject([{ version: "The next version", begins: { day: "27 January" } }]);
    expect(leaksOf(state({ newcomers: [somebody], leaks: [leak("1", { version: "7.4" })] }), bare, NOW).leaks.map((v) => v.version)).toEqual(["Version 7.4"]);
  });
  it("lets go of what has come out, by the calendar or by what the server has seen", () => {
    const old = { leaks: [leak("1", { version: "7.3" }), leak("2", { version: "7.4" })] };
    expect(show(state(old)).leaks.map((v) => v.version)).toEqual(["Version 7.4"]);
    expect(show(state({ ...old, version: [{ id: "live", name: "7.4" }] })).leaks).toEqual([]);
  });
  it("says when and by whom, and what was shown that the app doesn't have", () => {
    const pictures = Array.from({ length: 8 }, (_, i) => `https://cdn1.telesco.pe/file/${i}.jpg`);
    const [v] = show(state({ leaks: [leak("1", { pictures, total: 17, videos: 1, by: "Somebody" }), leak("2", { at: new Date(NOW - 3 * HOUR).toISOString(), plain: true, kind: "Leak" })] })).leaks;
    expect(v!.items).toMatchObject([{ by: "Somebody", when: "9 January", more: "17 pictures and 1 video", pictures }, { by: "Seele Leaks", when: "3h 0m ago", fresh: true, plain: true, kind: "Other" }]);
    expect(v!.items[0]!.fresh).toBeUndefined();
  });
  it("brings no pictures for somebody who wants none from the web", () => {
    const s = state({ leaks: [leak("1", { pictures: ["https://cdn1.telesco.pe/file/a.jpg"] })] }, { pictures: false });
    expect(show(s).leaks[0]!.items[0]!.pictures).toBeUndefined();
  });
  it("shows nothing when leaks are switched off, to the page or to another app", () => {
    const s = state({ newcomers: [somebody], leaks: [leak("1")] });
    expect(visibleLeaks(s).map((l) => [l.kind, l.name, l.source])).toEqual([["Character", "Somebody", "Nanoka"], ["Event", "Leak 1", "Seele Leaks"]]);
    const off = run(s, { do: "settings", change: { showLeaks: false } });
    expect([visibleLeaks({ ...off, live: s.live }), leaksOf({ ...off, live: s.live }, pack, NOW)]).toEqual([[], { leaks: [] }]);
  });
  it("says where it comes from, and why nothing is there", () => {
    expect(show(state()).leaksFrom).toMatch(/12m ago/);
    expect(show({ ...state(), live: {} }).leaksFrom).toMatch(/hasn't answered yet/);
    expect(show({ ...state({}, { server: false }), live: undefined }).leaksFrom).toMatch(/^The server is switched off/);
  });
});
