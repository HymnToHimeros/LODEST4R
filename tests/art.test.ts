import { describe, expect, it } from "vitest";
import { act, newState, type Action } from "../app/core/state";
import type { AppState } from "../app/core/types";
import { artOf, dressed } from "../design/screens/art";
import type { GameContent } from "../design/screens/types";

const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, 0), s);
const game = {
  cover: { name: "Mira", art: "mira.png" },
  anyone: [{ name: "Mira", art: "mira.png", face: "mira-face.png" }, { name: "Odo", art: "odo.png", face: "odo-face.png" }],
} as unknown as GameContent;

describe("choosing who and what is shown", () => {
  it("changes nothing until something is chosen", () => {
    const c = dressed(game);
    expect(c.covers?.today?.art).toBe("mira.png");
    expect(c.anyone?.[0]?.face).toBe("mira-face.png");
  });
  it("puts another character on every page, or on one", () => {
    expect(dressed(game, { all: { who: "Odo" } }).covers?.start?.name).toBe("Odo");
    const one = dressed(game, { today: { who: "Odo" } });
    expect([one.covers?.today?.name, one.covers?.pulls?.name]).toEqual(["Odo", "Mira"]);
  });
  it("shows an own picture instead, or nobody", () => {
    expect(dressed(game, { all: { pic: "own:1" } }).covers?.today?.art).toBe("own:1");
    expect(dressed(game, { today: { none: true } }).covers?.today).toBeUndefined();
  });
  it("swaps a portrait and keeps the game's one to go back to", () => {
    const [mira] = dressed(game, { [artOf("face", "Mira")]: { pic: "own:2" } }).anyone!;
    expect([mira!.face, mira!.gameFace]).toEqual(["own:2", "mira-face.png"]);
  });
  it("remembers a choice, and goes back to the game's own", () => {
    let s = run(newState(), { do: "setArt", packId: "g", key: "all", choice: { who: "Odo" } });
    expect(s.art.g).toEqual({ all: { who: "Odo" } });
    s = run(s, { do: "setArt", packId: "g", key: "all", choice: null });
    expect(s.art.g).toEqual({});
  });
  it("takes a removed picture off every page, and only that one", () => {
    const s = run(newState(), { do: "keepArt", address: "own:1" }, { do: "keepArt", address: "own:2" }, { do: "keepArt", address: "own:1" },
      { do: "setArt", packId: "g", key: "all", choice: { pic: "own:1" } }, { do: "setArt", packId: "g", key: "today", choice: { pic: "own:2" } }, { do: "dropArt", address: "own:1" });
    expect(s.gallery).toEqual(["own:2"]);
    expect(s.art.g).toEqual({ today: { pic: "own:2" } });
  });
});
