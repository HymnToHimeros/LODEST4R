import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { chanceOnPull, nextReset, staminaNow } from "../app/core/calc";
import type { Ask } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import { checkPack } from "../app/core/pack";
import type { GamePack } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import { actionsFor, contentOf } from "../app/ui/content";
import codes from "../connections/codes";
import screen from "../connections/screen";
import enka, { readShown } from "../connections/enka-zenless";
import modules from "../connections/hoyolab";
import { readNotes } from "../connections/hoyolab/zenless";
import nanoka, { agentNeeds, engineNeeds, readBangboo } from "../connections/nanoka";
import source, { find } from "../connections/nanoka/pictures";
import zod from "../connections/zod";
import { readZod } from "../connections/zod/read";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/zenless/game.json"), "utf8")) as GamePack;
const id = "zenless-main";
const all = [...modules, ...enka, ...zod, ...nanoka, ...codes, ...screen];

const note = {
  energy: { progress: { max: 240, current: 200 }, restore: 40 * 360 - 120 }, vitality: { max: 400, current: 400 }, card_sign: "CardSignDone",
  vhs_sale: { sale_state: "SaleStateDone" }, bounty_commission: { num: 4, total: 4 }, weekly_task: { cur_point: 700, max_point: 1300 },
};
const clock = (year: number, month: number, day: number, hour = 4) => ({ year, month, day, hour, minute: 0, second: 0 });
const soon = () => Math.floor(Date.now() / 1000) + 86_400;
const agent = { id: 1901, level: 60, name_mi18n: "New Agent", element_type: 202, avatar_profession: 3, rarity: "S", rank: 3 };

/** 45 made-up searches, newest first. The S-ranks are search 10 and search 30. HoYoverse calls B, A and S 2, 3 and 4. */
let made = 45;
function history(q: URLSearchParams) {
  const list = q.get("real_gacha_type") === "2" ? Array.from({ length: made }, (_, i) => made - i) : [];
  const from = q.get("end_id") !== "0" ? list.indexOf(Number(q.get("end_id")) - 1000) + 1 : 0;
  return { region: "prod_gf_eu", list: list.slice(from, from + 20).map((n) => ({ id: String(1000 + n), uid: "1500000001", time: "2026-12-20 12:00:00", name: n === 10 ? "New Agent" : n === 30 ? "Lycaon" : "Filler", rank_type: n === 10 || n === 30 ? "4" : "2" })) };
}

/** A pretend Windows side and pretend websites. Every answer here is made up. */
async function setup(answers: Record<string, unknown> = {}) {
  const asked: Ask[] = [];
  let text: string | null = null;
  const fine = (q: URLSearchParams): Record<string, unknown> => ({
    getUserGameRolesByCookie: { list: [{ game_uid: "800000001", region: "os_euro", game_biz: "hk4e_global" }, { game_uid: "1500000001", region: "prod_gf_eu", game_biz: "nap_global" }] },
    note, "os/info": { is_sign: false }, "os/sign": {}, changeDataSwitch: {},
    "game_record_zzz/api/zzz/index": { stats: { active_days: 9, achievement_count: 4 }, buddy_list: [{ name: "Fineboo" }], area_collections: [{ name: "Big Street", collection_progress: 45 }, { name: "Old Hollow", collection_progress: "100" }] },
    activity_calendar: { activity_list: [
      { state: "STATE_IN_PROGRESS", name: "Fair", monochrome_got_cnt: 100, monochrome_cnt: 420, end_ts: soon() }, { state: "STATE_COMPLETED", name: "Old fair", monochrome_got_cnt: 420, monochrome_cnt: 420, end_ts: soon() },
      { state: "STATE_NOT_START", name: "Next fair", monochrome_cnt: 420, end_ts: soon() },
    ] },
    gacha_calendar: {
      avatar_gacha_schedule_list: [{ gacha_type: "GACHA_TYPE_CHARACTER_UP", gacha_state: "GACHA_STATE_IN_PROGRESS", end_ts: soon(), avatar_list: [{ avatar_name: "New Agent", rarity: "S" }, { avatar_name: "Helper", rarity: "A" }] }],
      weapon_gacha_schedule_list: [{ gacha_type: "GACHA_TYPE_WEAPON_UP", gacha_state: "GACHA_STATE_NOT_START", end_ts: soon(), weapon_list: [{ talent_title: "Later", rarity: "S" }] }],
    },
    hadal_info_v2: { hadal_info_v2: { end_time: String(soon()), brief: { score: 90_000, max_score: 150_000 } } },
    hadal_mem_detail_v2: { end_time: clock(2099, 1, 1), total_star: 7 },
    abysss2_abstract: { abyss_task: { cur_task: 3000, max_task: 8000 }, refresh_time: 3600 },
    "avatar/basic": { avatar_list: [agent] },
    "avatar/info": { avatar_list: [{
      ...agent, weapon: { name: "Long Engine", level: 50, star: 1, rarity: "S" }, skills: [{ level: 1, skill_type: 5 }, { level: 12, skill_type: 0 }],
      equip: [2, 1].map((n) => ({ equipment_type: n, name: `Fine Set [${n}]`, level: 12, rarity: "S", equip_suit: { name: "Fine Set" }, main_properties: [{ property_name: "HP", property_id: 11103, base: "1,870" }], properties: [{ property_name: "?", property_id: 20103, base: "4.8%", add: 1 }] })),
    }] },
    month_info: { data_month: q.get("month"), optional_month: [], month_data: { list: [{ data_type: "PolychromesData", count: 3200 }] } },
    "nap_gacha_record/api/zzz/index": {
      cur_tickets: [{ ticket_type: "GACHA_TICKET_TYPE_RECHARGE_MONOCHROME", ticket_cnt: "9" }, { ticket_type: "GACHA_TICKET_TYPE_POLYCHROME", ticket_cnt: "1600" }, { ticket_type: "GACHA_TICKET_TYPE_ENCRYPTED_MASTER_TAPE", ticket_cnt: 3 }],
    },
  });
  /** What the reruns answer, if a test says so. */
  const again = (url: string) => (/real_gacha_type=10[23]/.test(url) ? answers.rerun : undefined);
  const answer = async (a: Ask) => {
    asked.push(a);
    const known = fine(new URL(a.url).searchParams);
    const name = Object.keys(known).filter((n) => new URL(a.url).pathname.endsWith(n)).sort((x, y) => y.length - x.length)[0]!;
    const mine = answers[name];
    return JSON.stringify((Array.isArray(mine) ? mine.shift() : mine) ?? { retcode: 0, data: known[name] });
  };
  const open: Record<string, unknown> = {
    "manifest.json": { zzz: { latest: "9.9.1", live: "9.8" } }, "9.8/character.json": { 1901: { en: "New Agent" } }, "9.8/weapon.json": { 14001: { en: "Long Engine" } },
    "9.8/en/item.json": { 10: { name: "Denny" }, 110501: { name: "Odd Data" }, 300003: { name: "Big Log" }, 301003: { name: "Big Module" } },
    "9.8/en/character/1901.json": costs, "9.8/en/weapon/14001.json": engine,
  };
  const host: Host = {
    savePicture: async () => "own:x.png", dropPicture: async () => {}, copy: async () => {}, openPage: async () => {}, load: async () => ({ text, previous: null }), save: async (t) => { text = t; return true; }, onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {},
    signIn: async () => "", openLogin: async () => {}, lookLogin: async () => "new", closeLogin: async () => {}, forgetLogin: async () => {}, forgetBrowser: async () => {},
    startHelper: async () => {}, stopHelper: async () => {}, remind: async () => {}, setLink: async () => {}, lookHelper: async () => ({ state: "off", text: "", files: 0 }),
    kept: async () => "",
    findHistory: async () => "https://gs.hoyoverse.com/nap/event/e/index.html?authkey=x&game_biz=nap_global#/",
    askOpen: async (_hosts, a) => { asked.push(a); if (a.url.includes("getGachaLog")) return JSON.stringify(again(a.url) ?? { retcode: 0, data: history(new URL(a.url).searchParams) }); return JSON.stringify(open[Object.keys(open).find((n) => a.url.endsWith(n))!]); },
    ask: (_key, a) => answer(a),
  };
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "europe" });
  const connector = new Connector(store, host, (x) => all.find((m) => m.id === x), async () => {});
  const account = store.state.accounts[0]!;
  const run = async (connection: string) => { await connector.turnOn(pack, account, connection); asked.length = 0; await connector.run(pack, account, connection); };
  const search = () => connector.readTrail(pack, account, "zenless-history");
  return { store, connector, account, asked, run, search, data: () => store.state.data[id]!, content: () => contentOf(store.state, pack, store.state.accounts[0]!, Date.now()) };
}

const costs = {
  level: { 1: { level_max: 10, materials: { 10: 100 } }, 2: { level_max: 20, materials: { 10: 200 } }, 3: { level_max: 60, materials: {} } },
  level_exp: Array.from({ length: 60 }, (_, i) => (i === 59 ? 0 : 1000)),
  skill: Object.fromEntries(["basic", "dodge", "assist", "special", "chain"].map((k) => [k, { material: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, { 10: 1 }])) }])),
  passive: { materials: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i + 1, { 110501: 1 }])) },
};
const engine = { level: Object.fromEntries(Array.from({ length: 61 }, (_, i) => [i, { exp: i === 60 ? 0 : 1000 }])), materials: "10:1|10:2|10:3|10:4|10:5" };

describe("the Zenless game file", () => {
  it("is complete, and every connection it lists exists once", () => {
    expect(checkPack(pack)).toEqual({ pack });
    const ids = all.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of pack.connections) expect(ids).toContain(c.id);
  });
  it("adds up to the published averages", () => {
    const published: Record<string, number> = { exclusive: 0.016, "exclusive-rescreening": 0.016, stable: 0.016, "w-engine": 0.02, "w-engine-reverberation": 0.02, bangboo: 0.02 };
    for (const b of pack.banners) {
      const c = b.counters[0]!;
      let left = 1, pulls = 0;
      for (let i = 1; i <= c.hard; i++) { pulls += left; left *= 1 - chanceOnPull(c, i); }
      expect(1 / pulls).toBeCloseTo(published[b.id]!, 3);
    }
  });
  it("starts Shiyu Defense and Deadly Assault on the days HoYoLAB gives", () => {
    const next = (what: string) => nextReset(pack.resets.find((r) => r.id === what)!, 1, Date.UTC(2026, 11, 28));
    // Both begin at 04:00 on the server's clock, which is 03:00 UTC in Europe.
    expect(next("shiyu")).toBe(Date.UTC(2027, 0, 8, 3));
    expect(next("deadly-assault")).toBe(Date.UTC(2027, 0, 1, 3));
  });
});

describe("HoYoLAB for Zenless", () => {
  it("keeps the minutes until the next point", () => {
    const now = 1_800_000_000_000;
    const entry = { ...readNotes(note, 360, now).stamina![0]!, source: "imported" as const };
    const at = (ms: number) => staminaNow(pack.stamina[0]!, entry, now + ms)!;
    expect([at(0).value, at(239_000).value, at(240_000).value]).toEqual([200, 200, 201]);
    expect(at(0).fullAt).toBe(now + note.energy.restore * 1000);
  });
  it("ticks only what is really done", async () => {
    const { run, data, asked } = await setup();
    await run("zenless-notes");
    expect(asked[1]!.url).toContain("role_id=1500000001&server=prod_gf_eu");
    expect(data().stamina.battery).toMatchObject({ value: 200, source: "imported" });
    // The store's sales from yesterday are waiting, so it hasn't been opened today.
    expect(data().counts).toEqual({ engagement: 1, "scratch-card": 1, bounty: 1 });
    expect(readNotes({ ...note, vhs_sale: { sale_state: "SaleStateDoing" }, bounty_commission: null, weekly_task: null }, 360, 0).done!.map((d) => d.itemId)).toEqual(["engagement", "scratch-card", "video-store"]);
  });
  it("switches on Zenless' own Real-Time Notes", async () => {
    const { run, asked } = await setup({ note: [{ retcode: 10102 }] });
    await run("zenless-notes");
    expect(JSON.parse(asked.find((a) => a.url.includes("changeDataSwitch"))!.body!)).toMatchObject({ game_id: 8 });
  });
  it("checks in on Zenless' own page", async () => {
    const { run, asked, data } = await setup();
    await run("zenless-check-in");
    expect(asked.map((a) => a.method)).toEqual(["GET", "POST"]);
    for (const a of asked) { expect(a.url).toContain("/luna/zzz/os/"); expect(a.headers["x-rpc-signgame"]).toBe("zzz"); }
    expect(data().counts["check-in"]).toBe(1);
  });
  it("fills in Agents, areas, events, channels and challenges", async () => {
    const { run, data, content } = await setup();
    await run("zenless-account");
    const c = content();
    expect(c.roster!.people).toMatchObject([{ name: "New Agent", rank: "M3", kind: "Ice, Anomaly", rarity: 5, sets: ["2 of Fine Set"], skills: [{ name: "Basic Attack", level: 12 }, { name: "Core Skill", level: 1 }], gear: { name: "Long Engine" } }]);
    expect(c.roster!.people[0]!.pieces).toMatchObject([{ slot: "Slot 1", main: "HP 1,870", subs: ["CRIT Rate 4.8%"] }, { slot: "Slot 2" }]);
    expect(c.backlog).toMatchObject({ pulls: 2, events: [{ name: "Fair", worth: "320 Polychromes" }] });
    expect(c.backlog!.areas).toMatchObject([{ name: "Big Street", share: 0.45 }, { name: "Old Hollow", share: 1 }]);
    expect(c.challenges).toMatchObject([{ name: "Shiyu Defense", done: 90_000 }, { name: "Deadly Assault", done: 7, of: 9 }, { name: "Lost Void", done: 3000, of: 8000 }]);
    expect(data().about.marks).toEqual({ "played on another day": 9, "earned an achievement": 4 });
    expect(c.pulls!.running).toMatchObject([{ name: "Exclusive", prizes: [{ name: "New Agent" }] }]);
  });
  it("ticks off the Bangboo it saw, until the person says otherwise", async () => {
    const { run, store, content } = await setup();
    await run("zenless-account");
    await store.do({ do: "importAbout", accountId: id, about: { album: readBangboo({ a: { en: "Fineboo", rank: 4 }, b: { en: "Smallboo", rank: 3 }, c: { rank: 3 } }) } });
    expect(content().album).toMatchObject({ found: 1, of: 2, items: [{ name: "Fineboo", kind: "S-rank", have: true }, { name: "Smallboo", have: false }] });
    const act = actionsFor(store, pack, id);
    act.own!("album", "Fineboo", 0);
    act.own!("album", "Smallboo", 1);
    await new Promise((go) => setTimeout(go));
    expect(content().album!.items.map((i) => i.have)).toEqual([false, true]);
    act.own!("album", "Fineboo", 1);
    await new Promise((go) => setTimeout(go));
    expect(content().album!.found).toBe(2);
  });
  it("still brings the Agents when a smaller part is missing, but says when the login died", async () => {
    const broken = await setup({ hadal_info_v2: { retcode: -1 }, activity_calendar: { retcode: -500 } });
    await broken.run("zenless-account");
    expect(broken.content().roster!.people).toHaveLength(1);
    const dead = await setup({ activity_calendar: { retcode: -100 } });
    await expect(dead.run("zenless-account")).rejects.toThrow("Sign in again");
  });
  it("reads the search history, its counters and the guarantee", async () => {
    made = 45;
    const { run, search, data, asked, content } = await setup();
    await run("zenless-history").catch(() => {});
    asked.length = 0;
    expect(await search()).toBe(45);
    expect(asked).toHaveLength(8); // Three pages, and one empty look at each of the other five channels.
    expect(Object.fromEntries(new URL(asked[0]!.url).searchParams)).toMatchObject({ gacha_type: "2001", real_gacha_type: "2", init_log_gacha_type: "2001", init_log_gacha_base_type: "2" });
    expect(data().pulls.exclusive![9]).toEqual(["1010", Date.UTC(2026, 11, 20, 11), "New Agent", 5]);
    // The newest S-rank was not the featured one, so the next one is certain.
    expect(data()).toMatchObject({ counters: { "exclusive/s-rank": 15 }, guaranteed: { "exclusive/s-rank": true } });
    expect(content().pulls!.banners[0]).toMatchObject({ since: 15, sure: true, last: [{ name: "Lycaon", pulls: 20, won: false }, { name: "New Agent", pulls: 10, won: true }] });
    made = 48;
    asked.length = 0;
    expect(await search()).toBe(3);
    expect(asked).toHaveLength(6);
  });
  it("lives without the reruns, and doesn't count them twice", async () => {
    made = 45;
    for (const rerun of [{ retcode: -1, message: "nothing here" }, { retcode: 0, data: { list: [{ id: "1010", uid: "1500000001", time: "2026-12-20 12:00:00", name: "New Agent", rank_type: "4" }] } }]) {
      const { run, search, data } = await setup({ rerun });
      await run("zenless-history").catch(() => {});
      await search();
      expect([data().pulls.exclusive!.length, data().pulls["exclusive-rescreening"]?.length ?? 0]).toEqual([45, 0]);
    }
  });
  it("brings the savings with the Agents, never over typed ones, and does without them", async () => {
    const { run, data, store } = await setup();
    await store.do({ do: "setWallet", accountId: id, currency: "polychromes", amount: 500 });
    await run("zenless-account");
    expect([data().wallet.polychromes, data().walletPending.polychromes, data().wallet["encrypted-tapes"]]).toEqual([500, 1600, 3]);
    const down = await setup({ "nap_gacha_record/api/zzz/index": { retcode: -1 } });
    await down.run("zenless-account");
    expect([down.data().wallet, down.content().roster!.people.length]).toEqual([{}, 1]);
  });
  it("only asks websites on its own list", async () => {
    const { run, asked } = await setup();
    for (const c of pack.connections.filter((x) => modules.some((m) => m.id === x.id && m.login))) {
      await run(c.id);
      const hosts = modules.find((m) => m.id === c.id)!.login!.hosts;
      for (const a of asked) expect(hosts).toContain(new URL(a.url).host);
    }
  });
});

describe("Zenless without a login", () => {
  it("reads a public profile", () => {
    const names = {
      avatars: { 1901: { Name: "a", Rarity: 4, ProfessionType: "Anomaly", ElementTypes: ["FireFrost", "Ice"] } }, weapons: { 14001: { ItemName: "w", Rarity: 4 } },
      equipments: { Items: { 31041: { Rarity: 4, SuitId: 31000 } }, Suits: { 31000: { Name: "s" } } }, words: { a: "New Agent", w: "Long Engine", s: "Fine Set" },
    };
    const disc = { Id: 31041, Level: 15, MainStatList: [{ PropertyId: 11103, PropertyValue: 550 }], RandomPropertyList: [{ PropertyId: 20103, PropertyValue: 240, PropertyLevel: 3 }, { PropertyId: 12103, PropertyValue: 19, PropertyLevel: 1 }] };
    const shown = { Id: 1901, Level: 60, TalentLevel: 3, Weapon: { Id: 14001, Level: 60, UpgradeLevel: 2 }, SkillLevelList: [{ Index: 0, Level: 11 }, { Index: 5, Level: 7 }], EquippedList: [{ Slot: 1, Equipment: disc }] };
    expect(readShown([shown, { Id: 1, Level: 1 }], names)).toEqual([{
      id: "name-1901", name: "New Agent", rarity: 5, level: 60, rank: 3, element: "Ice", kind: "Anomaly", gear: { name: "Long Engine", rarity: 5, level: 60, rank: 2 },
      // The third copy adds two levels to everything but the core skill.
      skills: [{ name: "Basic Attack", level: 13 }, { name: "Core Skill", level: 7 }],
      pieces: [{ slot: "Slot 1", name: "Fine Set", set: "Fine Set", rarity: 5, level: 15, main: ["HP", "2,200"], subs: [["CRIT Rate", "7.2%", 2], ["ATK", "19", 0]] }],
    }]);
  });
  it("reads a file from Zenless Optimizer", () => {
    const got = readZod(JSON.stringify({
      format: "ZOD", characters: [{ key: "Soldier11", level: 60, mindscape: 1, core: 6, basic: 11, dodge: 1, assist: 1, special: 1, chain: 1 }], wengines: [{ key: "LongEngine", level: 60, phase: 1, location: "Soldier11" }],
      discs: [{ setKey: "FineSet", slotKey: "4", rarity: "S", level: 15, mainStatKey: "crit_", location: "Soldier11", substats: [{ key: "crit_dmg_", upgrades: 2 }, { key: "", upgrades: 0 }] }, { setKey: "FineSet", slotKey: "1", rarity: "A", level: 0, mainStatKey: "hp", location: "", substats: [] }],
    })).about!;
    expect(got.bag!.pieces).toMatchObject([{ who: "Soldier 11", main: ["CRIT Rate", "%"], subs: [["CRIT DMG", "9.6%", 1]] }, { rarity: 4 }]);
    expect(got.owned).toMatchObject([{ name: "Soldier 11", gear: { name: "Long Engine" }, pieces: [{ set: "Fine Set" }] }]);
    expect(got.owned![0]!.skills!.at(-1)).toEqual({ name: "Core Skill", level: 7 });
    // Some scanners add the materials, by their keys. The listener writes their full names.
    expect(readZod(JSON.stringify({ format: "ZOD", materials: { BasicBurnChip: 3, "Investigator Log": 2 } })).about!.bag!.things).toEqual({ "Basic Burn Chip": 3, "Investigator Log": 2 });
    expect(() => readZod("{}")).toThrow("ZOD");
    expect(() => readZod("nonsense")).toThrow("can't be read");
  });
  it("adds up what an Agent still takes", () => {
    const goal = { id: "1901", name: "New Agent", level: 60, gear: 60, skills: 12 };
    // From nothing: both stages, five skills of eleven steps, six core steps, and 59,000 EXP in logs.
    expect(agentNeeds(costs, goal, { level: 1, rank: 0 })).toEqual({ 10: 355, 110501: 6, 300003: 20 });
    const skills = [...["Basic Attack", "Dodge", "Assist", "Special Attack", "Chain Attack"].map((name) => ({ name, level: 14 })), { name: "Core Skill", level: 7 }];
    // With the third copy, a skill the game shows as 14 was raised to 12.
    expect(agentNeeds(costs, goal, { level: 60, rank: 3, skills })).toEqual({});
    expect(agentNeeds(costs, { ...goal, level: 20, skills: 1 }, { level: 20, rank: 3, skills })).toEqual({});
    expect(engineNeeds(engine, 50, 60)).toEqual({ 10: 5, 301003: 4 });
    expect(engineNeeds(engine, 60, 60)).toEqual({});
  });
  it("shows it on the Planner, from the live version only", async () => {
    const { run, store, content, asked } = await setup();
    await run("zenless-account");
    await store.do({ do: "setGoal", accountId: id, goal: { id: "1901", name: "New Agent", level: 60, gear: 60, skills: 12 } });
    await run("zenless-costs");
    expect(asked.every((a) => a.url.startsWith("https://static.nanoka.cc/") && !a.url.includes("9.9"))).toBe(true);
    const [group] = content().planner!.groups;
    expect(group!.items.map((i) => [i.name, i.left])).toEqual(expect.arrayContaining([["Odd Data", 6], ["Big Module", 4], ["Denny", 11 * 4 + 2 + 5]]));
    // What the bag is known to hold comes off, however the name is written.
    await store.do({ do: "importAbout", accountId: id, about: { bag: { pieces: [], gear: [], things: { "odd data": 5, "Big Module": 99 } } } });
    await run("zenless-costs");
    expect(content().planner!.groups.flatMap((g) => g.items).find((i) => i.name === "Odd Data")).toMatchObject({ left: 1 });
    expect(group!.items.find((i) => i.name === "Odd Data")).toMatchObject({ note: "Expert Challenge", who: [{ name: "New Agent" }] });
  });
});

describe("Zenless pictures", () => {
  const pics = find({
    agents: { 1901: { en: "New Agent - Two", icon: "IconRole71", rank: 4, element: 202, type: 3 } }, engines: { 14001: { en: "Long Engine", icon: "Weapon_S_1" } },
    sets: { 31000: { en: { name: "Fine Set" }, icon: "UI/Some/Where/SuitFine.png" }, 32700: { en: { name: "Fine & Good" }, icon: "UI/Some/Where/SuitFine&Good.png" } }, items: { 10: { name: "Denny", icon: "Assets/Some/IconCoin.png" }, 11: { name: "Broken", icon: "https://elsewhere.example/a?b" } },
  });
  it("finds Agents by number or name, and everything else by name", () => {
    const look = { art: "https://static.nanoka.cc/assets/zzz/IconRole71.webp", face: "https://static.nanoka.cc/assets/zzz/IconRoleCrop71.webp", rarity: 5, element: "Ice", kind: "Anomaly" };
    for (const [name, number] of [["?", "1901"], ["?", "name-1901"], ["NewAgentTwo", "typed-x"]]) expect(pics.person(name!, number)).toMatchObject(look);
    expect(pics.person("Nobody")).toBeUndefined();
    expect([pics.gear("LongEngine"), pics.piece("fine set"), pics.piece("Fine & Good"), pics.thing("Denny"), pics.thing("Broken")]).toEqual(["Weapon_S_1", "SuitFine", "SuitFine%26Good", "IconCoin", undefined].map((f) => f && `https://static.nanoka.cc/assets/zzz/${f}.webp`));
  });
  it("reads only the live version", async () => {
    const urls: string[] = [];
    await source.load(async (name, url) => { expect(name).toMatch(/^[a-z0-9.-]+$/); urls.push(url); return url.endsWith("manifest.json") ? "{\"zzz\":{\"latest\":\"9.9\",\"live\":\"9.8\"}}" : "{}"; });
    expect(urls.filter((u) => u.includes("nanoka") && !u.endsWith("manifest.json")).every((u) => u.includes("/zzz/9.8/"))).toBe(true);
  });
});
