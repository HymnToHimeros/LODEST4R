import { describe, expect, it } from "vitest";
import { panelsIn, staminaIn, type Word } from "../app/core/panel";
import { reach, worthOf } from "../app/core/worth";
import { checkPack } from "../app/core/pack";
import type { CollectionDef, GamePack, Owned, Piece } from "../app/core/types";
import genshin from "../games/genshin/game.json";
import starRail from "../games/star-rail/game.json";
import waves from "../games/wuthering-waves/game.json";
import zenless from "../games/zenless/game.json";

const col = (p: unknown) => (p as GamePack).collection as CollectionDef;
/** Lines of text at a place, each read as one or more words. A bar in the text is a wide gap. */
const lines = (...all: [x: number, y: number, h: number, text: string, end?: number][]): Word[] => all.flatMap(([x, y, h, text, end], n) =>
  text.split(" | ").flatMap((part, i) => {
    let at = i ? end! - part.length * h * 0.55 : x;
    return part.split(" ").map((t) => { const w = t.length * h * 0.55, word = { t, x: at, y, w, h, n }; at += w + h * 0.3; return word; });
  }));

// The places and sizes are those of real 1920x1080 screens.
const goblet = lines([1500, 130, 34, "Golden Era's Prelude"], [1500, 190, 18, "Goblet of Eonothem"], [1500, 270, 20, "Pyro DMG Bonus"], [1500, 298, 34, "46.6%"], [1508, 410, 20, "+20"],
  [1510, 470, 20, "· CRIT Rate+10.5%"], [1510, 508, 20, "· CRIT DMG+21.0%"], [1510, 546, 20, "· ATK+4.7%"], [1510, 584, 20, "· DEF+23"], [1500, 622, 22, "Marechaussee Hunter:"], [1524, 660, 20, "2-Piece Set: Normal and Charged"], [1500, 900, 24, "Equipped: Somebody"]);

describe("finding a piece among the words on the screen", () => {
  it("reads one with the value under its main stat", () => {
    const [p, ...more] = panelsIn(goblet, col(genshin));
    expect(more).toEqual([]);
    expect(p).toMatchObject({ name: "Golden Era's Prelude", place: "Goblet of Eonothem", set: "Marechaussee Hunter", level: 20, main: ["Pyro DMG Bonus", "46.6%"], asleep: 0, subs: [["CRIT Rate", "10.5%"], ["CRIT DMG", "21.0%"], ["ATK", "4.7%"], ["DEF", "23"]] });
    expect(p!.box.x).toBeLessThanOrEqual(1500);
    expect(p!.box.y).toBe(130);
  });
  it("puts the usual slips of a text reader right", () => {
    const bad = goblet.map((w) => ({ ...w, t: ({ "Rate+10.5%": "Rate+1O..5%", CRIT: "CRlT", "DMG+21.0%": "DMG+210%", "+20": "Ao" } as Record<string, string>)[w.t] ?? w.t }));
    expect(panelsIn(bad, col(genshin))[0]).toMatchObject({ level: 20, subs: [["CRIT Rate", "10.5%"], ["CRIT DMG", "21.0%"], ["ATK", "4.7%"], ["DEF", "23"]] });
  });
  it("knows a stat that is shown but not awake yet", () => {
    const p = panelsIn(lines([30, 15, 34, "Magnificent Tsuba"], [30, 75, 17, "Flower of Life"], [30, 159, 17, "HP"], [30, 187, 34, "717"], [38, 305, 20, "+0"], [38, 366, 19, "ATK+14"], [38, 405, 19, "HP+4.7%"], [38, 443, 19, "Elemental Mastery+23"], [38, 481, 19, "DEF+16 (unactivated)"]), col(genshin))[0]!;
    expect(p).toMatchObject({ place: "Flower of Life", level: 0, main: ["HP", "717"], asleep: 1 });
    expect(p.subs).toHaveLength(4);
  });
  it("reads values at the end of the row, and doesn't take the number of rolls for one", () => {
    const p = panelsIn(lines([1214, 41, 22, "071/240"], [1419, 278, 22, "White Water"], [1420, 303, 24, "Ballad [1]"], [1421, 403, 30, "Lv. 15/15"], [1434, 461, 16, "Main Stat"], [1434, 500, 17, "HP | 2,200", 1815], [1434, 540, 15, "Sub-Stats"],
      [1434, 578, 18, "CRIT Rate +1 | 4.8%", 1815], [1434, 629, 18, "CRIT DMG +1 | 9.6%", 1815], [1434, 681, 17, "ATK +2 | 9%", 1815], [1434, 732, 17, "HP | 3%", 1815]), col(zenless))[0];
    expect(p).toMatchObject({ name: "White Water Ballad", set: "White Water Ballad", place: "Slot 1", level: 15, main: ["HP", "2,200"], subs: [["CRIT Rate", "4.8%"], ["CRIT DMG", "9.6%"], ["ATK", "9.0%"], ["HP", "3.0%"]] });
  });
  it("leaves out the main stat that is always the same, and joins names that go on in the next line", () => {
    const p = panelsIn(lines([311, 275, 17, "+25"], [1317, 134, 29, "Reminiscence: Fleurdelys"], [1701, 207, 26, "COST 4"], [1320, 350, 22, "+25"], [1386, 437, 22, "Crit. Rate | 22.0%", 1828], [1386, 480, 21, "ATK | 150", 1828], [1387, 521, 23, "Resonance Liberation | 9.4%", 1828], [1387, 556, 22, "DMG Bonus"],
      [1386, 599, 22, "Crit. DMG | 12.6%", 1828], [1387, 642, 20, "HP | 8.6%", 1828], [1387, 683, 22, "Basic Attack DMG Bonus | 9.4%", 1828], [1385, 727, 20, "ATK | 50", 1828]), col(waves))[0];
    expect(p).toMatchObject({ name: "Reminiscence: Fleurdelys", place: "Cost 4", level: 25, main: ["Crit. Rate", "22.0%"], subs: [["Resonance Liberation DMG Bonus", "9.4%"], ["Crit. DMG", "12.6%"], ["HP", "8.6%"], ["Basic Attack DMG Bonus", "9.4%"], ["ATK", "50"]] });
  });
  it("does without the place and the level where they stand on a picture, and without the signs before the names", () => {
    const p = panelsIn(lines([1407, 135, 26, "Guard's Shining Gauntlets"], [1452, 404, 21, "ATK | 352", 1842], [1415, 447, 21, "@ DEF | 16", 1842], [1451, 488, 18, "CRIT Rate | 9.3%", 1842], [1430, 527, 18, "w CRIT DMG | 17.4%", 1842], [1417, 563, 20, "w Break Effect | 5.1%", 1842], [1407, 615, 24, "Guard of Wuthering Snow"], [1407, 652, 24, "2-Pc: Reduces DMG taken by 8%."]), col(starRail), ["Guard of Wuthering Snow"]);
    expect(p).toMatchObject([{ set: "Guard of Wuthering Snow", level: 15, main: ["ATK", "352"], subs: [["DEF", "16"], ["CRIT Rate", "9.3%"], ["CRIT DMG", "17.4%"], ["Break Effect", "5.1%"]] }]);
  });
  it("reads two side by side, without mixing them up", () => {
    const one = (x: number, set: string, crit: string): Parameters<typeof lines> => [[x, 150, 28, set], [x, 200, 20, "Body"], [x, 240, 20, "+15"], [x, 300, 20, `CRIT Rate | 32.4%`, x + 380], [x, 350, 20, `CRIT DMG | ${crit}`, x + 380], [x, 390, 20, "SPD | 5", x + 380], [x, 430, 20, "ATK | 8.2%", x + 380], [x, 470, 20, "HP | 42", x + 380]];
    const got = panelsIn(lines(...one(500, "Worn One", "11.6%"), ...one(1000, "New One", "17.4%")), col(starRail));
    expect(got.map((p) => [p.name, p.place, p.level, p.subs[0]![1], p.subs.length])).toEqual([["Worn One", "Body", 15, "11.6%", 4], ["New One", "Body", 15, "17.4%", 4]]);
  });
  // What follows are the slips Windows' own text reader makes on real screens, each seen in the trial there.
  const echo = (...skip: string[]) => lines([1317, 134, 29, "Some Echo"], [1701, 207, 26, "COST 4"], [1320, 350, 22, "+25"], [1386, 437, 22, "Crit. DMG | 44.00/0", 1828], [1386, 480, 21, "ATK | 150", 1828], [1387, 521, 23, "ATK | 10.9%", 1828], [1386, 564, 22, "Crit. DMG | 13.8%", 1828], [1387, 607, 20, "HP | 360", 1828], [1387, 650, 22, "Crit. Rate | 6.90/o", 1828], [1385, 692, 20, "HP | 7.1%", 1828]).filter((w) => !skip.includes(w.t));
  const all = [["ATK", "10.9%"], ["Crit. DMG", "13.8%"], ["HP", "360"], ["Crit. Rate", "6.9%"], ["HP", "7.1%"]];
  it("knows a percent sign that was taken for numbers", () => expect(panelsIn(echo(), col(waves))[0]).toMatchObject({ main: ["Crit. DMG", "44.0%"], subs: all }));
  it("fills in the name of two letters where the row has none, but never where another name stands", () => {
    expect(panelsIn(echo("HP"), col(waves))[0]).toMatchObject({ main: ["Crit. DMG", "44.0%"], subs: all });
    const other = echo().map((w) => (w.t === "HP" ? { ...w, t: "Whatever" } : w));
    expect(panelsIn(other, col(waves)).flatMap((p) => p.subs.map(([n]) => n))).not.toContain("HP");
  });
  it("fills it in above a large value and before a torn line too", () => {
    const p = panelsIn(lines([30, 15, 34, "Some Flower"], [30, 75, 17, "Flower of Life"], [30, 187, 34, "717"], [38, 305, 20, "+0"], [38, 366, 19, "ATK+14"], [38, 405, 19, ". HF)+4.70/o"], [38, 443, 19, "Elemental Mastery+23"], [38, 481, 19, "DEF+16 (unactivated)"]), col(genshin))[0];
    expect(p).toMatchObject({ place: "Flower of Life", level: 0, main: ["HP", "717"], asleep: 1, subs: [["ATK", "14"], ["HP", "4.7%"], ["Elemental Mastery", "23"], ["DEF", "16"]] });
  });
  it("says which value is missing instead of taking the next line for the main stat", () => {
    const disc = (last: string) => panelsIn(lines([1419, 278, 22, "White Water"], [1420, 303, 24, `Ballad ${last}`], [1421, 403, 30, "Lv. 15/15"], [1434, 461, 16, "Main Stat"], [1434, 500, 17, "HP | 2,200", 1815], [1434, 578, 18, "CRIT Rate +1"], [1434, 629, 18, "CRIT DMG +1 | 9.6%", 1815], [1434, 681, 17, "ATK +2 | 9%", 1815], [1434, 732, 17, "HP | 3%", 1815]), col(zenless))[0];
    expect(disc("[11")).toMatchObject({ name: "White Water Ballad", place: "Slot 1", main: ["HP", "2,200"], unread: "CRIT Rate", subs: [["CRIT DMG", "9.6%"], ["ATK", "9.0%"], ["HP", "3.0%"]] });
    expect(["111", "1 1 1", "til", "[21", "151"].map((t) => [disc(t)!.name, disc(t)!.place])).toEqual([1, 1, 1, 2, 5].map((n) => ["White Water Ballad", `Slot ${n}`]));
    expect(worthOf(disc("[11")!, col(zenless), { wants: {}, about: {} })).not.toBeNull();
  });
  it("sees no piece in a character's own numbers, a weapon, or a page of text", () => {
    expect(panelsIn(lines([900, 200, 20, "Lv. 90/90"], [900, 260, 20, "HP | 18,324", 1300], [900, 300, 20, "ATK | 1,861", 1300], [900, 340, 20, "DEF | 802", 1300], [900, 380, 20, "Elemental Mastery | 84", 1300], [900, 420, 20, "CRIT Rate | 62.3%", 1300], [900, 460, 20, "CRIT DMG | 184.2%", 1300], [900, 500, 20, "Energy Recharge | 120.0%", 1300]), col(genshin))).toEqual([]);
    expect(panelsIn(lines([30, 15, 34, "Skyward Harp"], [30, 75, 17, "Bow"], [30, 105, 15, "CRIT Rate"], [30, 129, 20, "22.1%"], [31, 164, 15, "Base ATK"], [31, 192, 34, "674"], [30, 300, 20, "Lv. 90/90"], [30, 397, 26, "Echoing Ballad"], [54, 426, 25, "Increases CRIT DMG by 20%."]), col(genshin))).toEqual([]);
    expect(panelsIn([], col(genshin))).toEqual([]);
  });
  it("reads the stamina at the top, if it is this account's", () => {
    const top = lines([1214, 41, 22, "071/240"], [300, 700, 20, "12/240"]);
    expect([staminaIn(top, 240, 1080), staminaIn(top, 200, 1080), staminaIn(lines([300, 700, 20, "12/240"]), 240, 1080)]).toEqual([71, null, null]);
    // The stroke taken for a one.
    expect([staminaIn(lines([1214, 41, 22, "0711240"]), 240, 1080), staminaIn(lines([1214, 41, 22, "15225444"]), 240, 1080), staminaIn(lines([1214, 41, 22, "11240"]), 240, 1080)]).toEqual([71, null, null]);
  });
});

describe("what it is worth", () => {
  const c = col(genshin);
  const piece = (slot: string, set: string, main: [string, string], ...subs: [string, string][]): Piece => ({ slot, name: "x", set, rarity: 5, level: 20, main, subs: subs.map(([n, v]) => [n, v, 1]) });
  const hero = (id: string, ...pieces: Piece[]): Owned => ({ id, name: id, rarity: 5, level: 90, rank: 0, pieces });
  const seen = panelsIn(goblet, c)[0]!;
  it("names whoever gains most, and how far it stands above others like it", () => {
    const fire = hero("Fire", piece("Goblet of Eonothem", "Marechaussee Hunter", ["Pyro DMG Bonus", "46.6%"], ["CRIT Rate", "3.1%"], ["DEF", "39"], ["HP", "538"], ["ATK", "33"]), piece("Circlet of Logos", "Marechaussee Hunter", ["CRIT Rate", "31.1%"]));
    const water = hero("Water", piece("Goblet of Eonothem", "Marechaussee Hunter", ["Hydro DMG Bonus", "46.6%"], ["CRIT Rate", "3.1%"]));
    const w = worthOf(seen, c, { wants: {}, about: { owned: [water, fire] } })!;
    expect(w).toMatchObject({ tone: "good", ups: 0, also: [], best: { who: { id: "Fire" }, wants: ["CRIT Rate%", "CRIT DMG%"], worn: { piece: { subs: [["CRIT Rate", "3.1%", 1], ["DEF", "39", 1], ["HP", "538", 1], ["ATK", "33", 1]] } } } });
    expect(w.best.beats).toBeGreaterThan(0.9);
    expect(w.best.breaks).toBeUndefined();
  });
  it("says so when somebody wears exactly this one", () => {
    const own = hero("Fire", piece("Goblet of Eonothem", "Marechaussee Hunter", ["Pyro DMG Bonus", "46.6%"], ...seen.subs));
    expect(worthOf(seen, c, { wants: {}, about: { owned: [own] } })).toMatchObject({ mine: "Fire", best: { who: { id: "Fire" } } });
  });
  it("minds a set that would break", () => {
    const four = ["Flower of Life", "Plume of Death", "Sands of Eon"].map((s) => piece(s, "Other", ["HP", "4,780"]));
    const w = worthOf(seen, c, { wants: { Fire: ["CRIT Rate%", "CRIT DMG%"] }, about: { owned: [hero("Fire", ...four, piece("Goblet of Eonothem", "Other", ["Pyro DMG Bonus", "46.6%"], ["DEF", "39"]))] } })!;
    expect(w.best.who ? w.best.breaks : true).toBe(true);
  });
  it("judges by itself while nobody is known, and calls a poor one poor", () => {
    expect(worthOf(seen, c, { wants: {}, about: {} })).toMatchObject({ tone: "good" });
    const poor = { ...seen, subs: [["HP", "209"], ["DEF", "16"], ["ATK", "14"], ["HP", "4.1%"]] as [string, string][] };
    expect(worthOf(poor, c, { wants: {}, about: {} })!.tone).toBe("poor");
  });
  it("says what a new piece will probably reach, the same every time", () => {
    const fresh = { ...seen, level: 0, main: ["Pyro DMG Bonus", "7.0%"] as [string, string], subs: [["CRIT Rate", "3.9%"], ["CRIT DMG", "7.8%"], ["ATK", "14"], ["DEF", "16"]] as [string, string][] };
    const a = reach(fresh, ["CRIT Rate%", "CRIT DMG%"], c)!;
    expect(a).toEqual(reach(fresh, ["CRIT Rate%", "CRIT DMG%"], c));
    expect(a.now).toBeCloseTo(2 / 7, 1);
    // Five more rolls, half of them on crit, each about 85% of the best one.
    expect(a.likely).toBeCloseTo((2 + 5 * 0.5 * 0.85) / 7, 1);
    expect(reach({ ...fresh, asleep: 1 }, ["CRIT Rate%", "CRIT DMG%"], c)!.likely).toBeLessThan(a.likely);
  });
  it("counts the main stat among the extra ones where the game allows it", () => {
    const w = worthOf({ name: "x", place: "Cost 4", level: 25, main: ["Crit. DMG", "44.0%"], subs: [["ATK", "10.9%"], ["Crit. DMG", "13.8%"], ["HP", "360"], ["Crit. Rate", "6.9%"], ["HP", "7.1%"]], asleep: 0, box: { x: 0, y: 0, w: 1, h: 1 } }, col(waves), { wants: {}, about: {} })!;
    expect(w.best.now).toBeCloseTo((13.8 / 21 + 6.9 / 10.5) / 2, 2);
    // Two wanted lines of five out of thirteen kinds are rare, so most others have fewer.
    expect(w.best.beats).toBeGreaterThan(0.7);
  });
  it("keeps to each game's own rules", () => {
    for (const g of [genshin, starRail, zenless, waves]) {
      expect("pack" in checkPack(g)).toBe(true);
      expect("problems" in checkPack({ ...g, collection: { ...g.collection, panel: { ...g.collection.panel, odds: {} } } })).toBe(true);
    }
  });
});
