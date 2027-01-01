import { readFileSync } from "node:fs";
import { build } from "vite";
import { describe, expect, it } from "vitest";
import { gather, SOURCES } from "../server/gather";
import { kindOf, seriesOf, shown, sortPost } from "../server/leaks/sort";
import type { Post } from "../server/leaks/telegram";
import { newIn, versionOf } from "../server/sources/nanoka";
import type { Store } from "../server/store";

const near = { genshin: ["7.3", "7.4", "7.5"], "star-rail": ["4.8", "5.0"], zenless: ["3.4", "3.5"] };

describe("the server's own file", () => {
  it("is up to date with what it is made from (npm run server)", async () => {
    const made = await build({ configFile: "server/vite.config.ts", logLevel: "silent", build: { write: false } }) as { output: { code: string }[] }[];
    expect(readFileSync("server/built/jobs.js", "utf8")).toBe(made[0]!.output[0]!.code);
  });
});

describe("sorting leaks by their words", () => {
  it("knows the games by the tags in front", () => {
    expect(sortPost("「GI 7.4」 (Spolier) WQ", near)).toMatchObject({ game: "genshin", version: "7.4", ours: true });
    expect(sortPost("[ZZZ - 3.5 BETA] Cecilia Skin Render", near)).toMatchObject({ game: "zenless", version: "3.5", rest: "Cecilia Skin Render" });
    expect(sortPost("HSR 5.0 Story", near)).toMatchObject({ game: "star-rail", version: "5.0" });
    expect(sortPost("5.0 jade count", near)).toMatchObject({ game: "star-rail", version: "5.0" });
  });
  it("knows other games, and says nothing when the words don't", () => {
    for (const w of ["「HI3rd 9.3」 Seele skin", "「HNA 0.85」", "「Varsapura」"]) expect(sortPost(w, near).ours).toBe(false);
    expect(sortPost("so big", near)).toEqual({ rest: "so big" });
  });
  it("puts posts without words to the one right before them", () => {
    const post = (id: number, minute: number, words: string): Post => ({ channel: "Some_Leaks", id, at: `2027-01-01T10:0${minute}:00Z`, words, pictures: ["p"], videos: 0 });
    const s = seriesOf([post(1, 0, "「ZZZ 3.5」 New kit"), post(2, 1, ""), post(3, 2, "[GI 7.4] Map"), post(4, 8, "")], near);
    expect(s.map((x) => x.posts.map((p) => p.id))).toEqual([[1, 2], [3], [4]]);
    expect(shown(s[0]!)).toMatchObject({ game: "zenless", version: "3.5", name: "New kit", kind: "Character", plain: true });
    expect(shown(s[2]!)).toBeUndefined();
  });
  it("names the kind", () => expect(["5.0 jade count", "New boss", "Light cone", "nothing known"].map(kindOf)).toEqual(["Rewards", "Enemy", "Weapon", "Leak"]));
});

describe("who is new in a game", () => {
  it("takes who is in the test version only, with a name", () => {
    const live = { 1: { en: "Here already" } }, test = { ...live, 2: { en: "Pingmo", rank: "QUALITY_ORANGE", element: "Hydro", weapon: "WEAPON_POLE", icon: "UI_AvatarIcon_Pingmo" }, 3: { en: "..." }, 4: { en: "Old one, new look", skin: true } };
    expect(newIn(test, live, "gi", "character", "after 7.3")).toEqual([expect.objectContaining({ id: "character-2", name: "Pingmo", about: ["5-star", "Hydro", "Polearm"], face: "https://static.nanoka.cc/assets/gi/UI_AvatarIcon_Pingmo.webp", art: "https://static.nanoka.cc/assets/gi/UI_Gacha_AvatarImg_Pingmo.webp" })]);
  });
  it("says which version it is for", () => expect([versionOf("7.3.52", "7.3.0"), versionOf("3.5.12", "3.4.1")]).toEqual(["after 7.3", "3.5"]));
});

describe("going round the places", () => {
  const store = (calls: [string, Record<string, unknown>][]) => ({
    read: async () => [], call: async (name: string, args: Record<string, unknown>) => { calls.push([name, args]); return name === "take_out" ? 3 : { new: 1 }; },
  }) as unknown as Store;
  const work = (only: string[], text: (url: string) => string, calls: [string, Record<string, unknown>][]) =>
    gather({ store: store(calls), ask: async (url) => text(url), now: 0, until: Infinity, more: { only } });

  it("has a name and a game for every place", () => {
    expect(new Set(SOURCES.map((s) => s.id)).size).toBe(SOURCES.length);
    for (const s of SOURCES) { expect(s.from.url).toMatch(/^https:/); expect(s.rank ?? 10).toBeLessThan(50); }
  });
  it("takes an honest nothing for an answer, where that can be", async () => {
    const calls: [string, Record<string, unknown>][] = [];
    await work(["open-gacha-codes-wuthering-waves"], () => "[]", calls);
    expect(calls.map((c) => c[0])).toEqual(["heard", "take_out"]);
  });
  it("leaves everything as it was when a place fails", async () => {
    const calls: [string, Record<string, unknown>][] = [];
    const told = await work(["open-gacha-codes-genshin"], () => "<html>down</html>", calls);
    expect(told).toMatchObject({ failed: 1 });
    expect(calls.map((c) => c[0])).toEqual(["heard"]);
    expect(calls[0]![1].trouble).toBeTruthy();
  });
});
