import { describe, expect, it } from "vitest";
import { shelf } from "../app/ui/account";
import { answer, answersOf } from "../app/ui/answers";
import { Store, type Host } from "../app/core/host";
import { split } from "../app/core/sync/pieces";
import { act, emptyData, newState, type Action } from "../app/core/state";
import type { AppState } from "../app/core/types";

// Two devices said something different about the same thing. What the person reads then has to be enough to choose.

const T = 1_800_000_000_000, acc = "genshin-main", pack = shelf("genshin")!;
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), s);
const start = () => run(newState(), { do: "addPack", pack, server: "europe" });
/** The same thing, typed differently on another device. */
const asked = (s: AppState, of: string, key: string, other: unknown): AppState => ({ ...s, clashes: [{ id: "c", of, key, at: T, other, when: T - 60_000 }] });
const read = (s: AppState, of: string, key: string, other: unknown) => { const [a] = answersOf(asked(s, of, key, other)); return [a!.what, a!.now, a!.other]; };
const now = `now:${acc}`;
/** What is saved under that name, with something of it changed. */
const but = (s: AppState, of: string, key: string, change: object) => ({ ...(split(s, shelf)[of]![key] as object), ...change });

describe("two answers, in words", () => {
  it("says which game, and which account where there are several", () => {
    const s = run(start(), { do: "setWallet", accountId: acc, currency: "primogems", amount: 1600 });
    const where = (x: AppState) => answersOf(asked(x, now, "wallet/primogems", { n: 77 }))[0]!.where;
    expect([where(s), where(run(s, { do: "addAccount", account: { id: "genshin-2", packId: "genshin", name: "Second", server: "asia" } }))]).toEqual([pack.shortName, `${pack.shortName}, Main`]);
  });
  it("names numbers the way their page does", () => {
    const s = run(start(), { do: "setWallet", accountId: acc, currency: "primogems", amount: 1600 }, { do: "typeStamina", accountId: acc, staminaId: "resin", value: 120 }, { do: "setCounter", accountId: acc, key: "character/five", pulls: 33 }, { do: "own", accountId: acc, key: "stock/Crystal Ore", value: 4 }, { do: "own", accountId: acc, key: "codes/ABC", value: 1 });
    expect(read(s, now, "wallet/primogems", { n: 77000 })).toEqual(["Primogems", "1,600", "77,000"]);
    expect(read(s, now, "stamina/resin", { now: { value: 90, at: T, source: "typed" } })).toEqual(["Original Resin", "120", "90"]);
    expect(read(s, now, "count/character%2Ffive", { n: 40, sure: true })).toEqual(["Wishes since the last hit, Character", "pulls 33, guaranteed no", "pulls 40, guaranteed yes"]);
    expect(read(s, now, "own/stock%2FCrystal Ore", 9)).toEqual(["Crystal Ore", "4", "9"]);
    expect(read(s, now, "own/codes%2FABC", 0)).toEqual(["Gift code ABC", "Used", "Not used"]);
    expect(read(s, now, "own/town%2Frank", 9)[0]).toBe("A number you typed in");
  });
  it("names an account, and what somebody ticked off", () => {
    const s = run(start(), { do: "editAccount", accountId: acc, name: "My main", server: "europe", uid: "700000001" }, { do: "own", accountId: acc, key: "event/lantern-rite", value: 1 }, { do: "own", accountId: acc, key: "reward/chests/old-town/12", value: 1 });
    expect(read(s, "self", `account/${acc}/name`, "Europe one")).toEqual(["The name of an account", "My main", "Europe one"]);
    expect(read(s, "self", `account/${acc}/uid`, "700000002")).toEqual(["Its UID", "700000001", "700000002"]);
    expect(read(s, now, "own/event%2Flantern-rite", 0)).toEqual(["Event: Lantern rite", "Done", "Not done"]);
    expect(read(s, now, "own/reward%2Fchests%2Fold-town%2F12", -1)).toEqual(["A reward you ticked off", "Got it", "Not yet"]);
    expect(answersOf(asked(s, "self", `account/${acc}/uid`, "7"))[0]!.where).toBe(pack.shortName);
  });
  it("shows only what differs, as it was typed, and nothing only the program knows", () => {
    const s = run(start(), { do: "setGoal", accountId: acc, goal: { id: "g", name: "Hu Tao", level: 90, gear: 90, skills: 9 } }, { do: "writeJournal", session: { packId: "genshin", accountId: acc, from: T - 1e7, minutes: 30, note: "Met Hu Tao" } });
    expect(read(s, now, "goals/g", but(s, now, "goals/g", { level: 80 }))).toEqual(["Your goal: Hu Tao", "level 90", "level 80"]);
    const [key] = Object.keys(split(s, shelf).journal!);
    expect(read(s, "journal", key!, but(s, "journal", key!, { minutes: 45, to: T, note: "Long evening" }))).toEqual(["An evening in your journal", expect.stringMatching(/^to \d+ Jan at \d\d:\d\d, minutes 30, note Met Hu Tao$/), expect.stringMatching(/^to \d+ Jan at \d\d:\d\d, minutes 45, note Long evening$/)]);
  });
  it("reads gear, months and days like a person would write them", () => {
    const s0 = start();
    const s: AppState = { ...s0, data: { ...s0.data, [acc]: { ...emptyData(), typedPieces: [{ id: "p", slot: "flower", name: "Petal", set: "Crimson Witch", rarity: 5, level: 20, main: ["HP", "4,780"], subs: [["CRIT Rate%", "3.9%", 1]] }], log: { "2026-12": { read: [{ currency: "primogems", amount: 900 }] } }, plan: { until: "2027-02-01", from: ["daily"], extra: 3 } } } };
    expect(read(s, now, "typedPieces/p", but(s, now, "typedPieces/p", { main: ["HP", "3,967"], subs: [["CRIT Rate%", "3.9%", 1], ["ATK", "19", 1]] }))).toEqual(["A piece you typed in", "main HP 4,780, subs CRIT Rate% 3.9%", "main HP 3,967, subs CRIT Rate% 3.9%, ATK 19"]);
    expect(read(s, now, "log/2026-12/read", [{ currency: "primogems", amount: 1200 }])).toEqual(["What came in, December 2026", "Primogems 900", "Primogems 1,200"]);
    expect(read(s, now, "plan", { until: "2027-03-15", from: ["daily"], extra: 3 })).toEqual(["What you save until", "until 1 February 2027", "until 15 March 2027"]);
  });
  it("puts the chosen answer in place, and asks no second time", async () => {
    const s = asked(run(start(), { do: "setWallet", accountId: acc, currency: "primogems", amount: 1600 }), now, "wallet/primogems", { n: 77 });
    for (const [take, n] of [["this", 1600], ["other", 77]] as const) {
      let text = JSON.stringify(s);
      const store = new Store({ load: async () => ({ text, previous: null }), save: async (t: string) => { text = t; return true; }, onOtherSave: () => {} } as unknown as Host);
      await store.start(); await answer(store, "c", take);
      expect([store.state.data[acc]!.wallet.primogems, answersOf(store.state)]).toEqual([n, []]);
      // Pressed twice, because a finger can be quick.
      const { rev } = store.state; await answer(store, "c", "other");
      expect([store.state.data[acc]!.wallet.primogems, store.state.rev]).toEqual([n, rev]);
    }
  });
});
