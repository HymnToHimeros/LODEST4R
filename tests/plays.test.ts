import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addKnown, addPlay, lastPlay, movesIn } from "../app/core/plays";
import { toSay } from "../app/core/reminders";
import { act, newState, type Action } from "../app/core/state";
import type { AppState, GamePack } from "../app/core/types";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const id = "genshin-main";
const MIN = 60_000;
const T = Date.UTC(2026, 11, 28, 12);
const run = (s: AppState, now: number, ...todo: Action[]) => todo.reduce((x, a) => act(x, a, now), s);
const fresh = run(newState(), T, { do: "addPack", pack });
/** This computer was watched since long before, and the game was never in front. */
const nobodyHere = { from: T, since: T - 1e9, last: 0 };

describe("guessing when somebody played", () => {
  it("joins the signs of one sitting and keeps two sittings apart", () => {
    let list = addPlay([], T, T + 10 * MIN, "Resin was spent");
    list = addPlay(list, T + 10 * MIN, T + 20 * MIN, "something was explored");
    expect(list).toMatchObject([{ from: T, to: T + 20 * MIN, signs: ["Resin was spent", "something was explored"] }]);
    list = addPlay(list, T + 200 * MIN, T + 210 * MIN, "Resin was spent");
    expect(list).toHaveLength(2);
    // Too long between two looks to say anything.
    expect(addPlay([], T, T + 13 * 60 * MIN, "x")).toEqual([]);
  });
  it("gets more precise when a second place noticed it too", () => {
    const list = addPlay(addPlay([], T, T + 180 * MIN, "a character gained levels"), T + 170 * MIN, T + 180 * MIN, "Resin was spent");
    expect(list).toMatchObject([{ from: T + 170 * MIN, to: T + 180 * MIN }]);
  });
  it("only says 'not on this computer' if it watched all along", () => {
    expect(addPlay([], T, T + MIN, "x", nobodyHere)[0]!.away).toBe(true);
    expect(addPlay([], T, T + MIN, "x", { since: T + 1, last: 0 })[0]!.away).toBeUndefined();
    expect(addPlay([], T, T + MIN, "x", { since: T - 1e9, last: T + 5 })[0]!.away).toBeUndefined();
    expect(addPlay([], T, T + MIN, "x")[0]!.away).toBeUndefined();
  });
  it("sees what takes somebody playing, and nothing else", () => {
    const old = { owned: [{ id: "1", name: "A", rarity: 5, level: 70, rank: 0 }], areas: [{ id: "a", name: "A", share: 0.5 }], trials: [{ name: "Abyss", ends: T, done: 3, of: 36, unit: "stars" }] };
    expect(movesIn(old, old)).toEqual([]);
    expect(movesIn({}, old)).toEqual([]);
    expect(movesIn(old, { owned: [{ ...old.owned[0]!, level: 80 }], areas: [{ ...old.areas[0]!, share: 0.6 }], trials: [{ ...old.trials[0]!, done: 9 }] })).toEqual(["a character gained levels", "something was explored", "a challenge got further"]);
    // A new round starts at nothing and may already be further than the last one was.
    expect(movesIn(old, { trials: [{ ...old.trials[0]!, ends: T + 14 * 86_400_000, done: 9 }] })).toEqual([]);
  });
  it("reads the signs from what connections bring", () => {
    const pulled = run(fresh, T, { do: "importPulls", accountId: id, banner: pack.banners[0]!.id, records: [["1", T - 50 * MIN, "X", 3], ["2", T - 40 * MIN, "Y", 3]] });
    expect(lastPlay(pulled.data[id], T)).toMatchObject({ ago: 40 * MIN, now: false, play: { from: T - 40 * MIN, signs: ["something was pulled"] } });
    const done = (watch?: object) => run(fresh, T + 10 * MIN, { do: "importDone", accountId: id, itemId: "commissions", count: 4, ...(watch && { watch }) });
    expect(done(nobodyHere).data[id]!.plays).toHaveLength(1);
    // Without an earlier look there is nothing to compare with.
    expect(done().data[id]!.plays).toBeUndefined();
  });
  it("lets a time the game gave replace the guesses about it", () => {
    const guess = addPlay(addPlay([], T - 600 * MIN, T - 590 * MIN, "Resin was spent"), T, T + 30 * MIN, "opened a chest");
    const list = addKnown(guess, T + 5 * MIN, T + 25 * MIN, "signed in", nobodyHere);
    expect(list).toMatchObject([{ from: T + 5 * MIN, to: T + 25 * MIN, known: true, away: true, signs: ["signed in", "opened a chest"] }, { to: T - 590 * MIN }]);
    // The same answer again, later in the same sitting.
    expect(addKnown(list, T + 5 * MIN, T + 40 * MIN, "signed in")).toMatchObject([{ from: T + 5 * MIN, to: T + 40 * MIN, known: true }, {}]);
    expect(addPlay(list, T + 10 * MIN, T + 20 * MIN, "Resin was spent")[0]).toMatchObject({ from: T + 5 * MIN, to: T + 25 * MIN, known: true });
    expect(addPlay(list, T + 30 * MIN, T + 35 * MIN, "Resin was spent")[0]!.known).toBeUndefined();
  });
  it("counts numbers that only grow by playing", () => {
    expect(movesIn({ marks: { "opened a chest": 5, "did a daily activity": 100 } }, { marks: { "opened a chest": 6, "did a daily activity": 0, "played on another day": 3 } })).toEqual(["opened a chest"]);
  });
  it("tells once when somebody plays elsewhere, only if that is wanted", () => {
    const on = (away: boolean) => run(fresh, T, { do: "settings", change: { reminders: { on: true, stamina: false, hours: 1, daily: false, ending: false, away, left: false } } }, { do: "importStamina", accountId: id, staminaId: "resin", value: 100, at: T - 10 * MIN }, { do: "importStamina", accountId: id, staminaId: "resin", value: 60, at: T, watch: { since: T - 1e9, last: 0 } });
    expect(toSay(on(false), T).messages).toEqual([]);
    const { messages, said } = toSay(on(true), T);
    expect(messages[0]!.text).toBe("Somebody is probably playing on Main, and not on this computer. A guess: Resin was spent.");
    expect(toSay({ ...on(true), told: said }, T + 5 * MIN).messages).toEqual([]);
  });
});
