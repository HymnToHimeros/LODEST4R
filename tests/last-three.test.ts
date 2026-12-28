import { expect, it } from "vitest";
import endfieldRaw from "../games/endfield/game.json";
import silverRaw from "../games/silver-palace/game.json";
import wutheringRaw from "../games/wuthering-waves/game.json";
import { checkPack } from "../app/core/pack";
it.each([["endfield", endfieldRaw], ["wuthering-waves", wutheringRaw], ["silver-palace", silverRaw]])("%s is a sound game piece", (_, raw) => {
  expect(checkPack(raw)).toMatchObject({ pack: { id: expect.any(String) } });
});
