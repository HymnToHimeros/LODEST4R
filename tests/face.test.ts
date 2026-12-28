import { expect, test } from "vitest";
import { findFace, type Dots } from "../design/screens/face";
import { faceIn } from "../design/screens/faces";

/** A figure drawn in plain blocks: hair, a face, a dark coat, two hands. */
function figure(width = 256, height = 256): Dots {
  const data = new Uint8ClampedArray(width * height * 4);
  const block = (x: number, y: number, w: number, h: number, [r, g, b]: number[]) => { for (let v = y; v < y + h; v++) for (let u = x; u < x + w; u++) data.set([r!, g!, b!, 255], (v * width + u) * 4); };
  const skin = [246, 214, 196], hair = [70, 40, 90], coat = [40, 40, 60];
  block(110, 30, 40, 50, hair);
  block(122, 48, 16, 16, skin); block(125, 54, 3, 4, hair); block(132, 54, 3, 4, hair);
  block(100, 80, 60, 140, coat); block(70, 120, 10, 10, skin); block(180, 120, 10, 10, skin);
  return { width, height, data };
}

test("a face is found under the hair, not at a hand", () => {
  const at = findFace(figure());
  expect(Math.abs(at.x - 130 / 256)).toBeLessThan(0.04);
  expect(Math.abs(at.y - 56 / 256)).toBeLessThan(0.05);
});

test("an artwork that was looked at has its face, and any other is searched", () => {
  const known = faceIn("https://enka.network/ui/UI_Gacha_AvatarImg_Hutao.png")!;
  expect(known.x).toBeCloseTo(0.565, 1);
  expect(known.y).toBeCloseTo(0.3, 1);
  expect(known.size).toBeGreaterThan(0.01);
  expect(faceIn("https://example.com/new.png")).toBeUndefined();
});
