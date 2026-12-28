import { describe, expect, it } from "vitest";
import raw from "../games/endfield/game.json";
import { search } from "../design/screens/Guide";
import { Store, type Host } from "../app/core/host";
import { checkPack } from "../app/core/pack";
import { codeTrouble, powerOf, readCodes, readParts, writeParts } from "../app/core/prints";
import { newState, readState } from "../app/core/state";
import type { GamePack, Recipe } from "../app/core/types";
import { actionsFor, contentOf } from "../app/ui/content";
import { readMachines, readTexts } from "../connections/akedata";
import talos, { readShared } from "../connections/talos/prints";

const pack = raw as unknown as GamePack;
const rule = pack.pages!.works!.prints!.code!;
const id = "endfield-main";
const recipe = (machine: string, power: number, out: string, from: string): Recipe => ({ machine, power, seconds: 2, out: [out, 1], in: [[from, 1]] });

async function setup() {
  let text: string | null = null;
  const store = new Store({ load: async () => ({ text, previous: null }), save: async (t: string) => { text = t; return true; }, onOtherSave: () => {} } as unknown as Host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "america-europe" });
  await store.do({ do: "importAbout", accountId: id, about: { recipes: [recipe("Press", 20, "Plate", "Bar"), recipe("Oven", 5, "Bar", "Ore")], machines: [{ name: "Press", power: 20, width: 3, depth: 3 }, { name: "Oven", power: 5, width: 3, depth: 3 }], texts: [{ title: "Oven", text: "It melts." }, { title: "Transport Belt", text: "It moves things." }] } });
  const act = actionsFor(store, pack, id);
  const now = async () => { await store.do(); return contentOf(store.state, pack, store.state.accounts[0]!, Date.now()); };
  return { store, act, now };
}

describe("what is typed about a blueprint", () => {
  it("reads machines however they are written", () => {
    expect(readParts("4 Refining Unit\nRefining Unit x2\n3x Fitting Unit, Pylon; Box 3\nBelt: 40\n\n")).toEqual([
      { name: "Refining Unit", count: 6 }, { name: "Fitting Unit", count: 3 }, { name: "Pylon", count: 0 }, { name: "Box 3", count: 0 }, { name: "Belt", count: 40 },
    ]);
    const parts = [{ name: "Oven", count: 4 }, { name: "Pylon", count: 0 }];
    expect(readParts(writeParts(parts))).toEqual(parts);
  });
  it("finds several codes and says what looks wrong", () => {
    expect(readCodes("EFO01abc123 /// EFO01xyz999, EFO01abc123")).toEqual(["EFO01abc123", "EFO01xyz999"]);
    expect(readCodes("yo try this one: **EFO01abcDEF123**, its insane (and EFO01zzzYYY999!)", rule)).toEqual(["EFO01abcDEF123", "EFO01zzzYYY999"]);
    expect(readCodes("SOMETHING-else", rule)).toEqual(["SOMETHING-else"]);
    expect(codeTrouble("EFO01abcDEF123", rule)).toBeUndefined();
    expect(codeTrouble("EF01abcDEF123", rule)).toContain("mainland China");
    expect(codeTrouble("EF001abcDEF123", rule)).toContain("letter O");
    expect(codeTrouble("EFO01abc-123", rule)).toContain("neither");
    expect(codeTrouble("anything")).toBeUndefined();
  });
  it("adds power up only when everything is known", () => {
    const machines = [{ name: "Oven", power: 5, width: 3, depth: 3 }];
    expect(powerOf([{ name: "oven", count: 3 }], machines)).toBe(15);
    expect(powerOf([{ name: "Oven", count: 0 }], machines)).toBeUndefined();
    expect(powerOf([{ name: "Oven", count: 1 }, { name: "Else", count: 1 }], machines)).toBeUndefined();
  });
});

describe("building after a blueprint", () => {
  it("keeps two of the same name apart, and changes one without losing its ticks", async () => {
    const { act, now } = await setup();
    const a = act.prints!.save({ name: "Hub", parts: "2 Oven", server: "asia", code: "EFO01aaaa1111" });
    await now();
    const b = act.prints!.save({ name: "Hub" });
    expect(b).not.toBe(a);
    const c = act.prints!.save({ name: "", code: "EFO01friend123", by: "Ann" });
    expect((await now()).works!.prints.find((x) => x.id === c)).toMatchObject({ name: "Blueprint from Ann", by: "Ann", codes: [{ code: "EFO01friend123" }] });
    act.prints!.drop(c);
    act.prints!.place(a, "oven", 1);
    act.prints!.save({ name: "Hub A", parts: "3 Oven", server: "asia" }, a);
    const { works } = await now();
    expect(works!.prints).toHaveLength(2);
    const p = works!.prints.find((x) => x.id === a)!;
    expect([p.name, p.placed, p.of, p.power?.value]).toEqual(["Hub A", 1, 3, "15"]);
    expect(p.foreign).toContain("Asia");
  });
  it("takes ticks and pin away with it", async () => {
    const { store, act, now } = await setup();
    const a = act.prints!.save({ name: "Hub", parts: "2 Oven" });
    act.prints!.pin(a);
    act.prints!.place(a, "oven", 2);
    expect((await now()).works!.pinned?.placed).toBe(2);
    act.prints!.drop(a);
    const c = await now();
    expect(c.works!.pinned).toBeUndefined();
    expect(Object.keys(store.state.data[id]!.own)).toEqual([]);
  });
  it("turns a planned line into one, with every machine counted", async () => {
    const { act, now } = await setup();
    act.keep!("build", { name: "Plate", rate: "45" });
    const p = (await now()).works!.pinned!;
    expect(p.parts.map((x) => [x.name, x.count])).toEqual([["Press", 2], ["Oven", 2]]);
    expect(p.power).toEqual({ value: "50", sure: "Worked out from the recipes" });
    expect(p.note).toContain("45 Ore");
    // Planning the same again keeps what was ticked off.
    act.prints!.place(p.id, "press", 1);
    act.keep!("build", { name: "Plate", rate: "45" });
    const c = await now();
    expect([c.works!.prints.length, c.works!.pinned!.placed]).toEqual([1, 1]);
  });
  it("gives older saves the new shortcut and card", () => {
    const old = JSON.parse(JSON.stringify(newState()));
    delete old.settings.hotkeys.desk;
    delete old.settings.cards.print;
    const s = readState(JSON.stringify(old))!;
    expect([s.settings.hotkeys.desk, s.settings.cards.print.on]).toEqual(["Alt+5", true]);
  });
});

describe("the guide", () => {
  it("sorts the game's texts into topics and finds words in them", async () => {
    const { act, now } = await setup();
    act.keep!("notes", { name: "Mine", text: "Belts go left" });
    const g = (await now()).guide!;
    const topic = (t: string) => g.topics.find((x) => x.id === t)!.notes.map((n) => n.title);
    expect(topic("belts")).toContain("Transport Belt");
    expect(topic("machines")).toEqual(["Oven"]);
    expect(topic("mine")).toEqual(["Mine"]);
    expect(g.topics.some((t) => t.id === "defence")).toBe(false);
    expect(search(g.topics, "transport BELT")[0]!.title).toBe("Transport Belt");
    expect(search(g.topics, "xyzzy")).toEqual([]);
    expect(g.topics.flatMap((t) => t.notes).every((n) => n.sure)).toBe(true);
  });
  it("refuses a broken guide", () => {
    const broken = (change: (p: any) => void) => { const p = structuredClone(raw) as any; change(p.pages); return "problems" in checkPack(p); };
    expect(broken(() => {})).toBe(false);
    expect(broken((p) => { p.guide.links[0].url = "http://x.example"; })).toBe(true);
    expect(broken((p) => { p.guide.topics[0].notes[0].sure = "maybe"; })).toBe(true);
    expect(broken((p) => { delete p.works.prints.how; })).toBe(true);
  });
});

describe("what websites say", () => {
  const say = (t?: { id: string; text: string }) => t?.text ?? "";
  const t = (text: string) => ({ id: "1", text });
  it("leaves decorations out and cleans the handbook", () => {
    const range = { width: 3, depth: 2 };
    expect(readMachines({ a: { name: t("Oven"), powerConsume: 0, type: 6, range }, b: { name: t("Oven"), powerConsume: 5, type: 6, range }, c: { name: t("Toy"), powerConsume: 0, type: 42, range } }, say)).toEqual([{ name: "Oven", power: 5, width: 3, depth: 2 }]);
    const e = (groupId: string, order: number, title: string) => ({ groupId, order, desc: t(title) });
    expect(readTexts({ x: e("wiki_group_tutorial_factory", 2, "B"), y: e("wiki_group_tutorial_factory", 1, "A"), z: e("other", 0, "C") }, { x: { pageIds: ["1"] }, y: { pageIds: ["1", "2"] }, z: { pageIds: ["1"] } }, { 1: { content: t("An <@gd.key>oven</>.") }, 2: { content: t("More.") } }, say))
      .toEqual([{ title: "A", text: "An oven.\n\nMore." }, { title: "B", text: "An oven." }]);
  });
  it("reads a shared blueprint, and asks for one page of them only", async () => {
    const b = { id: "x1", code: "EFO01aaaaBBBB11 /// EFO01ccccDDDD22", title: " Hub ", region: "wuling", server_region: "america_europe", width: 20, height: null, facilities: [{ slug: "o", name: "Oven" }], item_outputs: [{ slug: "p", name: "Plate" }], creator: { name: "Someone" }, gallery: [{ url: "https://assets.talospioneers.com/1.webp", thumbnail: "http://elsewhere.example/x" }], likes_count: 4, updated_at: "2026-02-03T21:18:22Z" };
    expect(readShared(b)).toEqual({ id: "x1", name: "Hub", likes: 4, changed: "2026-02-03", codes: ["EFO01aaaaBBBB11", "EFO01ccccDDDD22"], server: "america-europe", region: "Wuling", makes: ["Plate"], machines: ["Oven"], by: "Someone", link: "https://talospioneers.com/en/blueprints/x1", pic: "https://assets.talospioneers.com/1.webp" });
    expect(readShared({ ...b, code: "Codes in Description" }).codes).toEqual([]);
    const asked: [string, string][] = [];
    const r = await talos.find(async (name, url) => { asked.push([name, url]); return JSON.stringify({ data: [b], meta: { total: 126 } }); }, "item_plate", "america-europe");
    expect([r.total, r.found.length, asked.length]).toEqual([126, 1, 1]);
    expect(asked[0]![0]).toMatch(/^[a-z0-9][a-z0-9.-]+$/);
    expect(decodeURIComponent(asked[0]![1])).toContain("filter[server_region]=america_europe");
  });
});
