import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { GamePack } from "../app/core/types";
import { find } from "../connections/enka/pictures";

// Made-up lists in the shape of the real ones.
const pics = find({
  who: {
    "10000001": { Element: "Fire", WeaponType: "WEAPON_POLE", QualityType: "QUALITY_ORANGE", NameTextMapHash: 1, SideIconName: "UI_AvatarIcon_Side_Nova", SkillOrder: [7, 8], Skills: { 7: "Skill_A", 8: "/ui/Skill_B.png" }, Consts: ["C1"] },
    "10000002": { Element: "Water", NameTextMapHash: 1, SideIconName: "UI_AvatarIcon_Side_Twin" },
    "10000003": { Element: "Water", NameTextMapHash: 9 },
  },
  names: { 1: "New Star", 2: "Long Spear", 3: "Old Set" },
  gear: { 1: { NameTextMapHash: 2, Icon: "https://elsewhere.example/x" }, 2: { NameTextMapHash: 2, Icon: "UI_Spear" } },
  pieces: { Items: { 1: { EquipType: 0, Icon: "UI_Relic", SetId: 5 } }, Sets: { 5: { Name: "3" } } },
  things: { 1: { name: "Blue Flower", icon: "UI_Flower" } },
} as unknown as Parameters<typeof find>[0]);

describe("pictures", () => {
  it("finds people by name or number, and tells apart two with one name", () => {
    expect(pics.person("new star")).toMatchObject({ rarity: 5, kind: "Polearm", element: "Pyro", art: expect.stringContaining("UI_Gacha_AvatarImg_Nova.png"), skills: [expect.stringContaining("/ui/Skill_A.png"), expect.stringContaining("/ui/Skill_B.png")] });
    expect(pics.person("New Star", "10000002")?.art).toContain("Twin");
    expect(pics.person("Nobody")).toBeUndefined();
  });

  it("finds gear, pieces and materials however the name is written", () => {
    expect(pics.gear("LongSpear")).toBe("https://enka.network/ui/UI_Spear.png");
    expect(pics.piece("OldSet", "Flower of Life")).toBe("https://enka.network/ui/UI_Relic.png");
    expect(pics.piece("OldSet", "Plume of Death")).toBeUndefined();
    expect(pics.thing("Blue flower")).toBe("https://gi.yatta.moe/assets/UI/UI_Flower.png");
  });
});

describe("the pages a connection says it can fill", () => {
  const games = readdirSync(join(__dirname, "../games"), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("_"));
  it.each(games.map((g) => g.name))("exist: %s", (name) => {
    const pack = JSON.parse(readFileSync(join(__dirname, "../games", name, "game.json"), "utf8")) as GamePack;
    for (const c of pack.connections) for (const p of c.pages ?? []) expect(["today", "people", "team", "pulls", "planner", "explore", "bag", "album", "workshop", "works", "guide", "records", "town", "savings"]).toContain(p);
  });
});
