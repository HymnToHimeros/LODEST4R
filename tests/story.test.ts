import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { dialogueIn, like, speaking, Teller, voiceFor, type Voice } from "../app/core/dialogue";
import { addressFor, clock, pressable, remember, searchable } from "../app/core/lookup";
import { checkPack } from "../app/core/pack";
import type { Word } from "../app/core/panel";
import { act, newState, readState } from "../app/core/state";
import type { GamePack } from "../app/core/types";

const IDS = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
const pack = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
let n = 0;
/** A row of text at this place, cut into words the way the text reader gives them. */
const row = (text: string, x: number, y: number, w: number, h: number): Word[] => { n++; let at = 0; const by = w / text.length; return text.split(" ").map((t) => { const word = { t, x: x + at * by, y, w: t.length * by, h, n }; at += t.length + 1; return word; }); };

// The places and sizes are measured on real pictures of each game; the words are made up.
describe("finding what somebody says", () => {
  it("knows the name, leaves out what they do for a living, and joins the lines", () => {
    const words = [...row("Something in another language entirely.", 360, 842, 1240, 24), ...row("Odile", 896, 958, 184, 37), ...row("Keeper, Lamplighters' Hall", 776, 1014, 430, 26),
      ...row("The lamps? ...Oh, you mean the ones by the harbour that went out last", 168, 1057, 1640, 44), ...row("night, but nobody down there wants to say why it", 202, 1108, 1576, 44), ...row("happened. Right?", 502, 1158, 970, 44), ...row("UID: 700000000", 1700, 1180, 200, 20)];
    expect(dialogueIn(words, pack("genshin").dialogue!, 1960, 1219)).toEqual({ who: "Odile", text: "The lamps? …Oh, you mean the ones by the harbour that went out last night, but nobody down there wants to say why it happened. Right?" });
  });
  it("reads a name over one full line and one word", () => {
    const words = [...row("Bram", 608, 530, 64, 22), ...row("l bet the old man wants to talk about it. We should get going, sorry, we'll have to leave now for", 166, 580, 925, 18), ...row("you.", 623, 605, 34, 14)];
    expect(dialogueIn(words, pack("star-rail").dialogue!, 1280, 685)).toEqual({ who: "Bram", text: "I bet the old man wants to talk about it. We should get going, sorry, we'll have to leave now for you." });
  });
  it("reads text that begins at the left under a name in the middle, without the signs around it", () => {
    const o = 745, words = [...row("Teo", 917, o + 26, 80, 48), ...row("Having breakfast together with you all every", 473, o + 84, 856, 34), ...row("morning like this, it just feels like it makes", 475, o + 125, 968, 34), ...row("even my daily round a little more like a special", 477, o + 163, 914, 34), ...row("ritual,", 475, o + 199, 123, 34), ...row("SOMEBODY42", 1567, o + 228, 308, 62), ...row("UID: 1000000000", 1765, o + 299, 150, 30)];
    expect(dialogueIn(words, pack("zenless").dialogue!, 1920, 1080)).toEqual({ who: "Teo", text: "Having breakfast together with you all every morning like this, it just feels like it makes even my daily round a little more like a special ritual," });
  });
  it("splits a name that stands in the same row", () => {
    expect(dialogueIn(row("Mira: We are nearly there.", 440, 860, 700, 30), pack("silver-palace").dialogue!, 1920, 1080)).toEqual({ who: "Mira", text: "We are nearly there." });
  });
  it("reads a story without a speaker, and nothing on a screen without one", () => {
    const def = pack("genshin").dialogue!;
    expect(dialogueIn(row("The city swallowed the district whole that night.", 400, 900, 1100, 40), def, 1920, 1080)).toEqual({ who: "", text: "The city swallowed the district whole that night." });
    expect(dialogueIn(row("Ascend", 900, 900, 120, 30), def, 1920, 1080)).toBeNull();
    expect(dialogueIn([...row("Lv. 90", 900, 1000, 120, 24), ...row("UID: 700000000", 1500, 1000, 120, 20)], def, 1920, 1080)).toBeNull();
    expect(dialogueIn([], def, 1920, 1080)).toBeNull();
  });
});

describe("telling", () => {
  const line = (text: string, who = "A") => ({ who, text });
  it("waits until a line is complete, and says it once", () => {
    const t = new Teller();
    expect(t.hear(line("So you"), 0)).toBeNull();
    expect(t.hear(line("So you came after"), 300)).toBeNull();
    expect(t.hear(line("So you came after all."), 600)).toBeNull();
    expect(t.hear(line("So you came after all."), 900)?.say).toBe("So you came after all.");
    // The text reader slips, the line stays.
    for (let i = 0; i < 9; i++) expect(t.hear(line(i % 2 ? "So you carne after all" : "So you came after all."), 1200 + i * 300)).toBeNull();
  });
  it("reads only what was added", () => {
    const t = new Teller(), say = (s: string, at: number) => { t.hear(line(s), at); return t.hear(line(s), at + 300); };
    say("The gate is closed.", 0);
    expect(say("The gate is closed. But I know another way in.", 2000)).toMatchObject({ say: "But I know another way in.", grown: true });
  });
  it("goes on to the next one, also if it is very short", () => {
    const t = new Teller();
    t.hear(line("Yes."), 0);
    expect(t.hear(line("Yes."), 300)?.say).toBe("Yes.");
    t.hear(line("No."), 600);
    expect(t.hear(line("No."), 900)?.say).toBe("No.");
    t.hear(null, 1200);
    t.hear(line("Yes."), 1500);
    expect(t.hear(line("Yes."), 1800)).toBeNull();
  });
  it("compares texts by their letters", () => {
    expect(like("Hello there!", "hello, there")).toBe(1);
    expect(like("Hello there", "Goodbye now")).toBeLessThan(0.3);
  });
});

describe("voices", () => {
  const voices: Voice[] = [{ id: "de", name: "Hedda", language: "de-DE", kind: "woman" }, { id: "a", name: "Zira", language: "en-US", kind: "woman" }, { id: "b", name: "David", language: "en-US", kind: "man" }];
  it("gives everybody the same voice every time, and only ones that speak English", () => {
    const names = ["Odile", "Bram", "Teo", "Mira", "Sana", "Wulf", "Ines", "Karo"], all = names.map((x) => voiceFor(x, voices)!);
    expect(all).toEqual(names.map((x) => voiceFor(` ${x.toUpperCase()}`, voices)));
    expect(new Set(all.map((x) => x.voice))).toEqual(new Set(["a", "b"]));
    expect(new Set(all.map((x) => `${x.voice}${x.pitch}`)).size).toBeGreaterThan(3);
  });
  it("follows what somebody chose", () => {
    expect(voiceFor("Odile", voices, { voice: "de" })?.voice).toBe("de");
    expect(voiceFor("Odile", voices, { off: true })).toBeNull();
    expect(speaking([voices[0]!])).toEqual([voices[0]]);
    expect(voiceFor("Odile", [])).toMatchObject({ voice: undefined });
  });
});

describe("looking something up", () => {
  it("offers names and leaves numbers alone", () => {
    expect(pressable([...row("The Lantern Road", 10, 10, 200, 20), ...row("12,300", 10, 60, 80, 20), ...row("Boss Lv. 90", 10, 90, 90, 20), ...row("UID: 700000000", 10, 120, 90, 20), ...row("you.", 10, 150, 90, 20)]).map((w) => w.text)).toEqual(["The Lantern Road", "Boss"]);
    expect(searchable("  > Silver Ore x 12")).toBe("Silver Ore");
  });
  it("finds the names in a sentence", () => {
    expect(pressable(row("I bet old Bram wants to see the Hall of Mirrors. We should ask Odile's sister, or Teo.", 10, 10, 900, 20)).map((w) => w.text)).toEqual(["Bram", "Hall of Mirrors", "Odile", "Teo"]);
  });
  it("makes an address, and takes a link as it is", () => {
    const def = pack("genshin").lookup!;
    expect(addressFor("Rock & Roll?", def, "videos")).toMatch(/\+Rock%20%26%20Roll%3F$/);
    expect(addressFor(" https://example.com/watch?v=1 ", def, "wiki")).toBe("https://example.com/watch?v=1");
    expect(addressFor("javascript:alert(1)", def, "wiki")).toMatch(/^https:\/\/[^?]+\?search=javascript%3Aalert/);
    expect(new URL(addressFor("$& {words}", def, "wiki")).searchParams.get("search")).toBe("$& {words}");
  });
  it("remembers pages with their place in the video, not lists of results", () => {
    const f = { packId: "genshin", title: "(3) A guide - YouTube", url: "https://www.youtube.com/watch?v=1", when: 1, at: 61.7 };
    let l = remember([], { ...f, url: "https://www.youtube.com/results?search_query=x" });
    expect(l).toEqual([]);
    l = remember(remember(l, f), { ...f, url: `${f.url}&t=80s`, at: 90 });
    expect(l).toEqual([{ ...f, title: "A guide", url: `${f.url}&t=80s`, at: 90 }]);
    expect([clock(61), clock(3725)]).toEqual(["1:01", "1:02:05"]);
  });
  it("is saved, and an older file gets the new shortcuts without losing its own", () => {
    const s = act(newState(), { do: "found", find: { packId: "a", title: "T", url: "https://example.com/a", when: 1 } }, 1);
    expect(s.finds).toHaveLength(1);
    expect(act(s, { do: "forgetFinds" }, 1).finds).toBeUndefined();
    const old = JSON.parse(JSON.stringify(newState()));
    for (const k of ["find", "play", "back", "voice"]) delete old.settings.hotkeys[k];
    delete old.settings.guide; delete old.settings.voice;
    old.settings.hotkeys.deck = "Alt+7";
    const now = readState(JSON.stringify(old))!;
    expect(now.settings.hotkeys).toMatchObject({ deck: "Alt+7", find: "Ctrl+Alt+7", play: "Alt+8", voice: "Alt+0" });
    expect([now.settings.guide.on, now.settings.voice.keep]).toEqual(["videos", true]);
  });
});

it.each(IDS)("%s says where its dialogue stands and where to look things up", (id) => {
  const p = pack(id);
  expect("pack" in checkPack(p)).toBe(true);
  expect([p.lookup, p.dialogue].every(Boolean)).toBe(true);
  expect("problems" in checkPack({ ...p, lookup: { ...p.lookup, wiki: "http://example.com/{words}" } })).toBe(true);
  expect("problems" in checkPack({ ...p, dialogue: { part: { left: 0.5, right: 0.4, top: 0, bottom: 1 } } })).toBe(true);
});
