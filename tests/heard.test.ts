import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { helpLines, offsetOf } from "../app/core/flow";
import { nextReset } from "../app/core/calc";
import { addLook, standing } from "../app/core/rounds";
import { act, newState, type Action } from "../app/core/state";
import type { GamePack, PullRecord } from "../app/core/types";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const id = "genshin-main", HOUR = 3_600_000;
const start = Date.UTC(2026, 11, 20, 12);
const daily = pack.resets.find((r) => r.id === "daily")!;
const run = (...steps: [Action, number][]) => steps.reduce((s, [a, at]) => act(s, a, at), act(newState(), { do: "addPack", pack, server: "europe" }, start));
const hear = (at: number, ...names: [string, number][]): Action => ({ do: "hearPulls", accountId: id, banner: "character", pulls: names.map(([name, rarity]) => ({ at, name, rarity })) });
const real = (n: number, at: number, name: string, rarity = 3): PullRecord => [String(1000 + n), at, name, rarity];

describe("pulls that were heard", () => {
  it("counts each one once, however often it is told", () => {
    const s = run([hear(start, ["A", 3], ["B", 4]), start], [hear(start, ["A", 3], ["B", 4]), start + 2000], [hear(start + 5000, ["C", 3]), start + 6000]);
    expect(s.data[id]!.pulls.character).toHaveLength(3);
    expect(s.data[id]!.counters["character/five"]).toBe(3);
  });
  it("gives way to the game's own history without counting twice", () => {
    const old = Array.from({ length: 5 }, (_, i) => real(i, start - 10 * HOUR + i, "A"));
    const imports = (records: PullRecord[]): Action => ({ do: "importPulls", accountId: id, banner: "character", records });
    let s = run([imports(old), start - HOUR], [hear(start, ["A", 3], ["B", 4]), start + 1000]);
    expect(s.data[id]!.counters["character/five"]).toBe(7);
    // The history doesn't have them yet, though it has older ones by the same name.
    s = act(s, imports([]), start + 60_000);
    expect(s.data[id]!.pulls.character).toHaveLength(7);
    s = act(s, imports([real(5, start - 3000, "A"), real(6, start - 3000, "B", 4)]), start + HOUR);
    expect(s.data[id]!.pulls.character!.map((r) => r[0])).toEqual(["1000", "1001", "1002", "1003", "1004", "1005", "1006"]);
    expect(s.data[id]!.counters["character/five"]).toBe(7);
    // The same ones told again stay out.
    s = act(s, hear(start, ["A", 3], ["B", 4]), start + HOUR + 1);
    expect(s.data[id]!.pulls.character).toHaveLength(7);
  });
  it("raises a counter that was typed in, and it stays the person's", () => {
    const s = run([{ do: "setCounter", accountId: id, key: "character/five", pulls: 40 }, start], [hear(start + 1, ["A", 3], ["B", 3]), start + 2]);
    expect(s.data[id]!.counters["character/five"]).toBe(42);
    expect(s.data[id]!.counted["character/five"]).toBeUndefined();
    const hit = act(s, hear(start + 9, ["Qiqi", 5], ["A", 3]), start + 10);
    expect(hit.data[id]!.counters["character/five"]).toBe(1);
    expect(hit.data[id]!.guaranteed["character/five"]).toBe(true);
  });
  it("only fills in what nobody typed about the account", () => {
    const who = { uid: "700000001", name: "Himeros", level: 58 };
    const s = run([{ do: "importWho", accountId: id, who }, start]);
    expect(s.accounts[0]).toMatchObject(who);
    const mine = act(act(s, { do: "editAccount", accountId: id, name: "Big one", server: "europe", uid: "700000002" }, start), { do: "importWho", accountId: id, who: { ...who, level: 59 } }, start);
    expect(mine.accounts[0]).toMatchObject({ name: "Big one", uid: "700000002", level: 59 });
  });
});

describe("rounds that were looked at", () => {
  const offset = offsetOf(pack, { server: "europe" });
  const ends = nextReset(daily, offset, start);
  it("only says missed when somebody looked shortly before the end", () => {
    const look = (at: number, done: number, by = "x") => addLook([], { ends, at, done, of: 1, by });
    expect(standing(daily, offset, look(ends - HOUR, 0), ends, ends + 1)).toBe("missed");
    expect(standing(daily, offset, look(ends - 9 * HOUR, 0), ends, ends + 1)).toBe("unknown");
    expect(standing(daily, offset, look(ends - HOUR, 0, "me"), ends, ends + 1)).toBe("unknown");
    expect(standing(daily, offset, look(ends - 9 * HOUR, 1), ends, ends + 1)).toBe("done");
    expect(standing(daily, offset, look(ends - 9 * HOUR, 0), ends, ends - 1)).toBe("open");
    expect(standing(daily, offset, undefined, ends, ends + 1)).toBe("unknown");
  });
  it("doesn't count what somebody else was seen not to do", () => {
    const help: Action = { do: "setHelp", accountId: id, help: { who: "A friend", until: "", does: ["commissions"] } };
    const seen = (count: number): Action => ({ do: "importDone", accountId: id, itemId: "commissions", count, by: "hoyolab-notes" });
    const lines = (...steps: [Action, number][]) => helpLines(pack, offset, run([help, start], ...steps).data[id]!, start, ends + 25 * HOUR).map((l) => l.at);
    expect(lines()).toEqual([ends, ends + 24 * HOUR]);
    expect(lines([seen(0), ends - HOUR])).toEqual([ends + 24 * HOUR]);
    // Seen done, it is no guess any more and stands among what came in.
    const s = run([help, start], [seen(1), ends - HOUR]);
    expect(s.data[id]!.gains).toMatchObject([{ id: "commissions", by: "done" }]);
    expect(s.data[id]!.rounds!.commissions).toMatchObject([{ ends, done: 1, by: "hoyolab-notes" }]);
  });
});
