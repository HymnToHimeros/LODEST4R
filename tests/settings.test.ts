import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { shortcutOf, takenBy } from "../app/core/keys";
import { apart } from "../app/overlay/apart";
import { ahead, isQuiet, toSay } from "../app/core/reminders";
import { said } from "../app/core/said";
import { act, emptyData, newState, readState, type Action } from "../app/core/state";
import type { AppState, GamePack } from "../app/core/types";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const HOUR = 3_600_000;
// By this computer's own clock, because quiet hours are.
const at = (h: number, day = 28) => new Date(2026, 11, day, h).getTime();
const run = (s: AppState, now: number, ...a: Action[]) => a.reduce((x, y) => act(x, y, now), s);
const fresh = run(newState(), at(20), { do: "addPack", pack, server: "europe" });
const with_ = (change: Partial<AppState["settings"]["reminders"]>, s = fresh) => run(s, at(20), { do: "settings", change: { reminders: { ...s.settings.reminders, on: true, daily: false, ending: false, ...change } } });
const press = (code: string, held = "") => shortcutOf({ code, ctrlKey: held.includes("c"), altKey: held.includes("a"), shiftKey: held.includes("s"), metaKey: held.includes("w") });

describe("a shortcut from the keys pressed", () => {
  it("is written the way Windows takes it", () => {
    expect(press("Digit1", "a")).toEqual({ keys: "Alt+1" });
    expect(press("KeyL", "cs")).toEqual({ keys: "Ctrl+Shift+L" });
    expect(press("F9")).toEqual({ keys: "F9" });
  });
  it("waits while only Ctrl, Alt or Shift is held", () => expect(press("AltLeft", "a")).toBeNull());
  it("never takes a plain key from the game", () => {
    for (const [code, held] of [["KeyW", ""], ["KeyW", "s"], ["Space", ""], ["KeyE", "w"], ["F4", "a"], ["Escape", "a"]]) expect(press(code!, held)).toHaveProperty("no");
  });
  it("leaves the everyday ones to every other program", () => {
    for (const [code, held] of [["KeyC", "c"], ["KeyV", "c"], ["KeyK", "c"], ["Delete", "ca"]]) expect(press(code!, held)).toHaveProperty("no");
    expect(press("KeyC", "cs")).toEqual({ keys: "Ctrl+Shift+C" });
  });
  it("goes by the letter on the key, also on a Swiss keyboard and without a place", () => {
    const alt = { ctrlKey: false, altKey: true, shiftKey: false, metaKey: false };
    expect(shortcutOf({ ...alt, code: "KeyY", keyCode: 90 })).toEqual({ keys: "Alt+Z" });
    expect(shortcutOf({ ...alt, code: "", keyCode: 50 })).toEqual({ keys: "Alt+2" });
    expect(shortcutOf({ ...alt, code: "", keyCode: 18 })).toBeNull();
  });
  it("sees that another view has it, however it was typed", () => {
    const all = { ...newState().settings.hotkeys, map: "shift + CONTROL+m" };
    expect(takenBy(all, "deck", "Alt+2")).toBe("overlay");
    expect(takenBy(all, "deck", "Ctrl+Shift+M")).toBe("map");
    expect(takenBy(all, "deck", "Alt+1")).toBeUndefined();
  });
});

describe("cards over the game", () => {
  const meet = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  it("stay where they are while none lies on another", () => {
    const all = [{ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 60, w: 100, h: 50 }];
    expect(apart(all, 400, 300, 10)).toEqual(all);
  });
  it("make room for each other without leaving the screen", () => {
    const [a, b] = apart([{ x: 0, y: 20, w: 100, h: 100 }, { x: 0, y: 90, w: 100, h: 100 }], 400, 300, 10);
    expect([a, b]).toEqual([{ x: 0, y: 20, w: 100, h: 100 }, { x: 0, y: 130, w: 100, h: 100 }]);
    // Too tall for one below the other, so one goes beside.
    const [c, d] = apart([{ x: 0, y: 20, w: 100, h: 200 }, { x: 0, y: 90, w: 100, h: 200 }], 400, 300, 10);
    expect(meet(c!, d!)).toBe(false);
    expect(d).toEqual({ x: 110, y: 90, w: 100, h: 200 });
  });
});

describe("quiet hours", () => {
  const quiet = { from: 23, to: 8 };
  it("reach over midnight, or not", () => {
    const r = with_({ quiet }).settings.reminders;
    expect([22, 23, 3, 8].map((h) => isQuiet(r, at(h)))).toEqual([false, true, true, false]);
    expect([12, 13, 15].map((h) => isQuiet({ ...r, quiet: { from: 13, to: 15 } }, at(h)))).toEqual([false, true, false]);
  });
  it("keep a reminder for afterwards", () => {
    // Resin fills at 02:00.
    const s = run(with_({ quiet, hours: 0 }), at(20), { do: "typeStamina", accountId: "genshin-main", staminaId: "resin", value: 200 - (6 * 60) / 8 });
    const night = toSay(s, at(3, 29));
    expect(night).toEqual({ messages: [], said: [] });
    expect(toSay(run(s, at(3, 29), { do: "told", keys: night.said }), at(8, 29)).messages).toEqual([{ title: "Genshin Impact", text: "Resin is full." }]);
    expect(ahead(s, at(20)).map((x) => [x.text, x.at])).toEqual([["Resin is full.", at(8, 29)]]);
  });
  it("don't repeat what was said before them", () => {
    const s = run(with_({ quiet }), at(20), { do: "typeStamina", accountId: "genshin-main", staminaId: "resin", value: 200 });
    const told = run(s, at(20), { do: "told", keys: toSay(s, at(20)).said });
    const night = run(told, at(2, 29), { do: "told", keys: toSay(told, at(2, 29)).said });
    expect(toSay(night, at(9, 29)).messages).toEqual([]);
  });
});

it("shows what is coming even while reminders are off, and nothing of a muted game", () => {
  const s = run(with_({ on: false }), at(20), { do: "typeStamina", accountId: "genshin-main", staminaId: "resin", value: 100 });
  expect(toSay(s, at(20) + 20 * HOUR).messages).toEqual([]);
  expect(ahead(s, at(20)).length).toBe(1);
  expect(ahead(with_({ muted: ["genshin"] }, s), at(20))).toEqual([]);
});

it("gives the new settings to somebody who comes from an older version", () => {
  const { size: _, motion: _m, opening: _o, start: _s, ...old } = fresh.settings;
  const was = { ...fresh, settings: { ...old, cards: { ...old.cards, pulls: { on: true, x: 0.98, y: 0.55 } } } };
  const now = readState(JSON.stringify(was))!.settings;
  expect(now).toMatchObject({ size: { over: 100, app: 100 }, motion: "full", opening: true, start: "home" });
  expect(now.cards.pulls).toEqual({ on: true, x: 0.98, y: 0.72 });
  expect(readState(JSON.stringify({ ...was, settings: { ...was.settings, cards: { ...old.cards, pulls: { on: true, x: 0.4, y: 0.55 } } } }))!.settings.cards.pulls.x).toBe(0.4);
});

it("says a date as before, only faster", () => {
  const how = { weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit" } as const;
  for (const t of [at(3), at(20, 31)]) expect(said(t, how)).toBe(new Date(t).toLocaleString("en-GB", how));
  expect(said("no date", how)).toBe("");
});

describe("a reminder that stamina is full", () => {
  it("goes by the person's own maximum", () => {
    const endfield = JSON.parse(readFileSync(join(__dirname, "../games/endfield/game.json"), "utf8")) as GamePack;
    const def = endfield.stamina[0]!, s = run(with_({}), at(20), { do: "addPack", pack: endfield, server: endfield.servers[0]!.id });
    const id = s.accounts.find((a) => a.packId === "endfield")!.id;
    const mine = { ...s, data: { ...s.data, [id]: { ...emptyData(), caps: { [def.id]: 180 } } } };
    const full = run(mine, at(20), { do: "typeStamina", accountId: id, staminaId: def.id, value: 180 });
    expect(toSay(full, at(20)).messages).toEqual([{ title: endfield.name, text: `${def.shortName ?? def.name} is full.` }]);
  });
});
