import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { chanceOnPull, nextReset, pieceScore, prizes, staminaOf } from "../app/core/calc";
import type { Ask } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import { checkPack } from "../app/core/pack";
import { act, newState, type Action } from "../app/core/state";
import type { AppState, CounterDef, GamePack, PullRecord } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import { contentOf } from "../app/ui/content";
import codes from "../connections/codes";
import screen from "../connections/screen";
import hoyolab from "../connections/hoyolab";
import { readCalendar, readNotes, type Avatars, type Calendar, type Notes } from "../connections/hoyolab/star-rail";
import starRail from "../connections/star-rail";
import { costOf, powerFor, type CharacterFile } from "../connections/star-rail/needs";
import { find } from "../connections/star-rail/pictures";
import { readShown } from "../connections/star-rail/profile";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const pack = load("star-rail");
const id = "star-rail-main";
const T = Date.UTC(2026, 11, 27, 18, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const run = (s: AppState, ...a: Action[]) => a.reduce((x, y) => act(x, y, T), s);
const fresh = run(newState(), { do: "addPack", pack, server: "europe" });

describe("the Star Rail piece", () => {
  it("is accepted, and refused when the Reserve waits for something that isn't there", () => {
    expect(checkPack(pack)).toEqual({ pack });
    const wrong = { ...pack, stamina: pack.stamina.map((s) => (s.after ? { ...s, after: "nothing" } : s)) };
    expect(checkPack(wrong)).toHaveProperty("problems");
  });
  it("adds up to the averages the game publishes", () => {
    const average = (c: CounterDef) => {
      let left = 1, pulls = 0;
      for (let i = 1; i <= c.hard; i++) { pulls += left; left *= 1 - chanceOnPull(c, i); }
      return 1 / pulls;
    };
    // Of all 5-stars, the featured share f makes up 1 in every 2 - f.
    const featured = (c: CounterDef) => average(c) / (2 - c.featured!.share);
    // Within one part in a hundred. The rise before the guarantee is tracked by players, not published.
    const near = (have: number, published: number) => expect(Math.abs(have / published - 1)).toBeLessThan(0.01);
    const of = (id: string) => pack.banners.find((b) => b.id === id)!.counters[0]!;
    for (const b of ["character", "fate-character"]) {
      near(average(of(b)), 0.016);
      near(featured(of(b)), 0.01113);
    }
    for (const b of ["light-cone", "fate-light-cone"]) near(featured(of(b)), 0.01534);
    near(average(of("stellar")), 0.016);
  });
  it("starts the endgame modes on the days the game does", () => {
    const next = (r: string) => nextReset(pack.resets.find((x) => x.id === r)!, 8, T);
    expect(next("chaos")).toBe(Date.UTC(2027, 0, 24, 20));
    expect(next("fiction")).toBe(Date.UTC(2027, 0, 10, 20));
    expect(next("shadow")).toBe(Date.UTC(2026, 11, 27, 20));
  });
  it("scores relics out of the best rolls there are", () => {
    const piece = { slot: "Body", name: "", set: "", rarity: 5, level: 15, main: ["HP", "43.2%"] as [string, string], subs: [["CRIT Rate", "3.2%", 0], ["CRIT DMG", "38.8%", 0]] as [string, string, number][] };
    expect(pieceScore(piece, pack.collection!.firstStats, pack.collection!.stats)).toBeCloseTo(1, 1);
  });
  it("uses connection ids no other game uses", () => {
    const all = ["genshin", "star-rail"].flatMap((g) => load(g).connections.map((c) => c.id));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("a stamina that fills after another", () => {
  const show = (s: AppState, now: number) => staminaOf(pack.stamina, s.data[id]!.stamina, "reserve", now);
  const typed = (staminaId: string, value: number): Action => ({ do: "typeStamina", accountId: id, staminaId, value });
  it("waits until the first is full, then fills at its own pace", () => {
    const s = run(fresh, typed("power", 290), typed("reserve", 100));
    // The last 10 Power take an hour. Reserve then gets 1 every 18 minutes.
    expect(show(s, T + HOUR)!.value).toBe(100);
    expect(show(s, T + HOUR + 36 * MIN)!.value).toBe(102);
    expect(show(s, T + 9999 * HOUR)).toMatchObject({ value: 2400, full: true });
  });
  it("keeps what it had when Power is spent, and stands still again", () => {
    let s = run(fresh, typed("power", 300), typed("reserve", 100));
    s = act(s, { do: "spendStamina", accountId: id, staminaId: "power", amount: 240 }, T + 3 * HOUR);
    expect(show(s, T + 3 * HOUR)!.value).toBe(110);
    expect(show(s, T + 20 * HOUR)!.value).toBe(110);
  });
  it("can be spent by itself", () => {
    let s = run(fresh, typed("power", 300), typed("reserve", 100));
    s = act(s, { do: "spendStamina", accountId: id, staminaId: "reserve", amount: 60 }, T + 3 * HOUR);
    expect(show(s, T + 3 * HOUR)!.value).toBe(50);
  });
  it("doesn't guess while the first isn't known", () => {
    expect(show(run(fresh, typed("reserve", 100)), T + 999 * HOUR)!.value).toBe(100);
  });
  it("isn't held up by reading a full Power again and again", () => {
    let s = run(fresh, typed("power", 300), typed("reserve", 100));
    for (let i = 1; i <= 18; i++) s = act(s, { do: "importStamina", accountId: id, staminaId: "power", value: 300, at: T + i * 10 * MIN }, T + i * 10 * MIN);
    expect(show(s, T + 180 * MIN)!.value).toBe(110);
  });
  it("shows no time to full before it has started", () => {
    const at = (s: AppState) => contentOf(s, pack, s.accounts[0]!, T).energies[1]!;
    expect(at(run(fresh, typed("power", 10), typed("reserve", 100)))).toMatchObject({ now: 100, full: "", at: "" });
    expect(at(run(fresh, typed("power", 300), typed("reserve", 2399))).full).toBe("18m");
  });
});

describe("won and lost chances", () => {
  const c = pack.banners[0]!.counters[0]!;
  const list = (...names: string[]) => names.map((n, i): PullRecord => [String(i), i, n, 5]);
  it("knows the one after a lost chance is the featured one, whatever its name", () => {
    expect(prizes(c, list("Acheron", "Himeko", "Himeko")).map((p) => p.won)).toEqual([true, false, true]);
  });
  it("doesn't claim to know when the name could be either", () => {
    const [a, b, d] = prizes(c, list("Seele", "Welt", "Seele"));
    expect(a).not.toHaveProperty("won");
    expect([b!.won, d!.won]).toEqual([false, true]);
  });
});

const notes: Notes = {
  current_stamina: 250, max_stamina: 300, stamina_recover_time: 50 * 360 - 120, current_reserve_stamina: 77, current_train_score: 300, period_score: 18000, period_max_score: 18000,
  rogue_tourn_weekly_cur: 400, rogue_tourn_weekly_max: 1000, weekly_cocoon_cnt: 1, weekly_cocoon_limit: 3,
};
const secs = (hours: number) => String(Math.floor(Date.now() / 1000) + hours * 3600);
const time = { start_ts: secs(-24), end_ts: secs(24) };
const calendar: Calendar = {
  avatar_card_pool_list: [{ name: "Some Warp", time_info: time, avatar_list: [{ item_name: "New Star", rarity: "5" }, { item_name: "Helper", rarity: "4" }] }, { name: "Not yet", time_info: { start_ts: secs(9), end_ts: secs(99) }, avatar_list: [] }],
  equip_card_pool_list: [{ name: "Some Cone Warp", time_info: time, equip_list: [{ item_name: "New Cone", rarity: "5" }] }],
  act_list: [{ name: "Fair", time_info: time, reward_list: [{ item_id: 1, num: 500 }, { item_id: 2, num: 9 }], act_status: "OtherActStatusInProgress" }, { name: "Done fair", time_info: time, act_status: "SignStatusFinish" }, { name: "Over", time_info: { end_ts: secs(-1) } }],
  challenge_list: [
    { name_mi18n: "Quiet Season", challenge_type: "ChallengeTypeChasm", current_progress: 36, total_progress: 36, time_info: time },
    { name_mi18n: "Tall Tale", challenge_type: "ChallengeTypeStory", current_progress: 9, total_progress: 12, time_info: time },
  ],
};
const relic = (pos: number, main: [number, string], subs: [number, string][]) => ({ id: 61270 + pos, pos, rarity: 5, level: 15, name: `Piece ${pos}`, main_property: { property_type: main[0], value: main[1], times: 0 }, properties: subs.map(([property_type, value]) => ({ property_type, value, times: 1 })) });
const avatars: Avatars = {
  avatar_list: [
    {
      id: 1407, name: "New Star", element: "quantum", rarity: 5, level: 70, rank: 2, base_type: 8, equip: { name: "New Cone", rarity: 5, level: 80, rank: 1 },
      relics: [relic(1, [1, "705"], [[2, "6.4%"], [3, "25"]])], ornaments: [relic(5, [4, "38.8%"], [])],
      skills: [{ point_id: "1407001", level: 3 }, { point_id: "1407002", level: 8 }, { point_id: "1407007", level: 1 }, { point_id: "1407101", level: 1 }], servant_detail: { servant_skills: [{ point_id: "1407301", level: 4 }] },
    },
    { id: 8008, name: "Whoever", element: "ice", rarity: 5, level: 80, rank: 6, base_type: 8, equip: null },
  ],
  property_info: { 1: { name: "HP", property_name_relic: "HP" }, 2: { name: "CRIT DMG", property_name_relic: "CRIT DMG" }, 3: { name: "SPD" }, 4: { name: "Quantum DMG", property_name_relic: "Quantum DMG Boost" } },
};
const point = (n: number, price: number) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, { point_id: 1407000 + n, material_list: i ? [{ item_id: 900, item_num: price }] : [] }]));
const character: CharacterFile = { stats: Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => [n, { cost: [{ item_id: 2, item_num: 1000 * (n + 1) }] }])), skill_trees: { point01: point(1, 1), point02: point(2, 10), point06: { 1: { point_id: 1407101, material_list: [{ item_id: 5, item_num: 5 }] } }, point19: point(301, 100) } };
const cone = { stats: [0, 1, 2, 3, 4, 5].map((n) => ({ max_level: 20 + n * 10, promotion_cost_list: [{ item_id: 901, item_num: n + 1 }] })) };
const nanoka: Record<string, unknown> = {
  "/manifest.json": { hsr: { live: "4.8", latest: "4.9" } }, "/hsr/4.8/character.json": { 1407: { en: "New Star", baseType: "Memory" } }, "/hsr/4.8/lightcone.json": { 23000: { en: "New Cone", baseType: "Memory" } },
  "/hsr/4.8/en/character/1407.json": character, "/hsr/4.8/en/lightcone/23000.json": cone, "/hsr/4.8/en/item.json": { 2: { item_name: "Credit" }, 900: { item_name: "Leaf" }, 901: { item_name: "Bead" } },
};
const lists: Record<string, unknown> = {
  "relics.json": { Sets: { 127: { Name: "7" } } }, "hsr.json": { en: { 7: "Fine Set", 8: "New Star", HPDelta: "HP", CriticalDamage: "CRIT DMG", SpeedDelta: "SPD" } }, "avatars.json": { 1407: { AvatarName: { Hash: "8" }, Rarity: 5, Element: "Thunder", AvatarBaseType: "Memory" } },
};
const file = {
  source: "reliquary_archiver", version: 4, metadata: { uid: 1, trailblazer: "Stelle" }, gacha: { stellar_jade: 4321, oneric_shards: 0 },
  materials: [{ id: "102", name: "Star Rail Special Pass", count: 12 }, { id: "900", name: "Leaf", count: 15 }],
  light_cones: [{ id: "23000", name: "New Cone", level: 60, ascension: 4, superimposition: 2, location: "1407", lock: true }],
  relics: [
    { set_id: "127", name: "Fine Set", slot: "Head", rarity: 5, level: 15, mainstat: "HP", substats: [{ key: "CRIT Rate_", value: 3.2 }, { key: "SPD", value: 2.3 }], location: "1407", lock: true },
    { set_id: "127", name: "Fine Set", slot: "Body", rarity: 5, level: 3, mainstat: "ATK", substats: [], location: "", lock: false },
  ],
  characters: [{ id: "1407", name: "New Star", path: "Remembrance", level: 60, ascension: 4, eidolon: 1, skills: { basic: 2, skill: 6, ult: 1, talent: 1, elation: null }, memosprite: { skill: 5, talent: 1 } }],
};

/** A pretend Windows side and pretend websites. Every answer here is made up. */
async function setup() {
  const asked: Ask[] = [];
  let text: string | null = null;
  const names = async (a: Ask) => { asked.push(a); return JSON.stringify(lists[new URL(a.url).pathname.split("/").pop()!]); };
  const host: Host = {
    savePicture: async () => "own:x.png", dropPicture: async () => {}, copy: async () => {}, openPage: async () => {}, load: async () => ({ text, previous: null }), save: async (t) => { text = t; return true; },
    onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {}, signIn: async () => "", openLogin: async () => {}, lookLogin: async () => "new", closeLogin: async () => {}, forgetLogin: async () => {}, forgetBrowser: async () => {},
    startHelper: async () => {}, stopHelper: async () => {}, remind: async () => {}, setLink: async () => {}, lookHelper: async () => ({ state: "off", text: "", files: 0 }),
    kept: async () => "", findHistory: async () => "https://gs.hoyoverse.com/hkrpg/event/e/index.html?authkey=x&game_biz=hkrpg_global&region=prod_official_eur#/",
    askOpen: async (hosts, a) => {
      const u = new URL(a.url);
      expect(hosts).toContain(u.host);
      const logs: Record<string, unknown> = {
        getGachaLog: { list: u.searchParams.get("gacha_type") === "11" ? [{ id: "3", time: "2026-12-20 12:00:00", name: "Filler", rank_type: "3" }, { id: "2", time: "2026-12-20 12:00:00", name: "Himeko", rank_type: "5" }] : [] },
        getLdGachaLog: { list: u.searchParams.get("gacha_type") === "21" ? [{ id: "9", time: "2026-12-20 12:00:00", name: "Filler", rank_type: "4" }] : [] },
      };
      const log = logs[u.pathname.split("/").pop()!];
      if (log) { asked.push(a); return JSON.stringify({ retcode: 0, data: log }); }
      if (u.host === "static.nanoka.cc") { asked.push(a); return JSON.stringify(nanoka[u.pathname]); }
      if (u.host === "enka.network") { asked.push(a); return JSON.stringify({ detailInfo: { avatarDetailList: shown, assistAvatarList: shown } }); }
      return names(a);
    },
    ask: async (_key, a) => {
      const u = new URL(a.url);
      if (u.host.startsWith("raw.")) return names(a);
      asked.push(a);
      const what = u.pathname.split("/").pop()!;
      const data: Record<string, unknown> = {
        getUserGameRolesByCookie: { list: [{ game_uid: "9", region: "os_euro", game_biz: "hk4e_global" }, { game_uid: "700000001", region: "prod_official_eur", game_biz: "hkrpg_global" }] },
        note: notes, get_act_calender: calendar, info: u.pathname.includes("/luna/") ? { is_sign: false } : avatars, sign: {},
      };
      expect(data).toHaveProperty(what);
      return JSON.stringify({ retcode: 0, data: data[what] });
    },
  };
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "europe" });
  const modules = [...hoyolab, ...starRail, ...codes, ...screen];
  const connector = new Connector(store, host, (x) => modules.find((m) => m.id === x), async () => {});
  const account = () => store.state.accounts[0]!;
  const on = async (c: string) => { await connector.turnOn(pack, account(), c); asked.length = 0; if (modules.find((m) => m.id === c)!.run) await connector.run(pack, account(), c); };
  return { store, connector, account, asked, on, data: () => store.state.data[id]! };
}
const shown = [{
  avatarId: 1407, level: 80, rank: 1, equipment: { tid: 23000, level: 80, _flat: { name: "x" } }, skillTreeList: [{ pointId: 1407002, level: 9 }],
  relicList: [{ type: 1, level: 15, tid: 61271, _flat: { setName: "7", props: [{ type: "HPDelta", value: 705.5999 }, { type: "CriticalDamage", value: 0.10368 }, { type: "SpeedDelta", value: 2.3 }] } }],
}];

describe("Star Rail's connections", () => {
  let t: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => { t = await setup(); });

  it("has a module for every connection in the piece, and all are off at first", async () => {
    const modules = [...hoyolab, ...starRail, ...codes, ...screen].map((m) => m.id);
    for (const c of pack.connections) expect(modules).toContain(c.id);
    await t.connector.tick();
    expect(t.asked).toEqual([]);
  });
  it("reads Power, Reserve and the week", async () => {
    await t.on("star-rail-notes");
    expect(t.asked.at(-1)!.url).toBe("https://bbs-api-os.hoyolab.com/game_record/hkrpg/api/note?server=prod_official_eur&role_id=700000001");
    expect(t.data().stamina).toMatchObject({ power: { value: 250 }, reserve: { value: 77 } });
    expect(t.data().counts).toEqual({ training: 3, echo: 2, points: 1 });
    // The next point is four minutes away, because two of the six have gone by.
    expect(readNotes(notes, 360, T).stamina![0]!.at).toBe(T - 2 * MIN);
    expect(readNotes({ ...notes, expeditions: [{ remaining_time: 60 }, { remaining_time: "7200" }] }, 360, T).back).toEqual([{ itemId: "assignments", at: T + 120 * MIN }]);
    expect(readNotes({ ...notes, period_max_score: undefined, current_rogue_score: 3, max_rogue_score: 9 }, 360, T).done!.filter((d) => d.count).map((d) => d.itemId)).toEqual(["training", "echo"]);
  });
  it("checks in at Star Rail's own address", async () => {
    await t.on("star-rail-check-in");
    expect(t.asked.map((a) => [a.method, new URL(a.url).pathname, a.headers["x-rpc-signgame"]])).toEqual([["GET", "/event/luna/hkrpg/os/info", "hkrpg"], ["POST", "/event/luna/hkrpg/os/sign", "hkrpg"]]);
    expect(t.data().counts["check-in"]).toBe(1);
  });
  it("reads every warp history, the collaboration from its own list", async () => {
    await t.on("star-rail-history");
    expect(await t.connector.readTrail(pack, t.account(), "star-rail-history")).toBe(3);
    const logs = t.asked.filter((a) => a.url.includes("GachaLog")).map((a) => [new URL(a.url).pathname.split("/").pop(), new URL(a.url).searchParams.get("gacha_type")]);
    expect(logs).toEqual([["getGachaLog", "11"], ["getGachaLog", "12"], ["getGachaLog", "1"], ["getLdGachaLog", "21"], ["getLdGachaLog", "22"]]);
    // Himeko was a lost chance, so the next 5-star is sure.
    expect([t.data().counters["character/five"], t.data().guaranteed["character/five"], t.data().counters["fate-character/five"]]).toEqual([1, true, 1]);
    expect(t.data().pulls.character![0]![1]).toBe(Date.UTC(2026, 11, 20, 11));
  });
  it("reads characters, events, warps and the endgame", async () => {
    await t.on("star-rail-account");
    const [star, hero] = t.data().about.owned!;
    expect(star).toMatchObject({
      id: "1407", element: "Quantum", kind: "Remembrance", rank: 2, gear: { name: "New Cone", rank: 1 }, skills: [{ name: "Basic ATK", level: 3 }, { name: "Skill", level: 8 }, { name: "Memosprite Skill", level: 4 }],
      pieces: [{ slot: "Head", set: "Fine Set", main: ["HP", "705"], subs: [["CRIT DMG", "6.4%", 1], ["SPD", "25", 1]] }, { slot: "Planar Sphere", main: ["Quantum DMG Boost", "38.8%"] }],
    });
    expect(hero!.name).toBe("Trailblazer (Remembrance)");
    const { events, trials, running } = t.data().about;
    expect(events!.map((e) => [e.name, e.done, e.pays])).toEqual([["Fair", false, { currency: "jade", amount: 500 }], ["Done fair", true, undefined]]);
    expect(trials!.map((x) => [x.name, x.done, x.of])).toEqual([["Memory of Chaos: Quiet Season", 36, 36], ["Pure Fiction: Tall Tale", 9, 12]]);
    expect(running!.map((r) => [r.name, r.prizes])).toEqual([["Some Warp", ["New Star"]], ["Some Cone Warp", ["New Cone"]]]);
    expect(Object.keys(t.data().checks)).toEqual(["chaos"]);
    expect(readCalendar({}, T)).toEqual({ about: { events: [], trials: [], running: [] }, done: [] });
  });
  it("only sends the login where it belongs", () => {
    const mine = hoyolab.filter((m) => m.id.startsWith("star-rail") && m.login);
    expect(mine).toHaveLength(5);
    for (const m of mine) for (const h of m.login!.open ?? []) expect(m.login!.hosts).not.toContain(h);
    // One saved login, so one list of websites.
    const plain = mine.filter((m) => m.login!.part === "hoyolab").map((m) => JSON.stringify([m.login!.hosts, m.login!.open]));
    expect(new Set(plain).size).toBe(1);
  });
  it("reads a public profile", async () => {
    await expect(t.on("star-rail-profile")).rejects.toThrow("UID");
    await t.store.do({ do: "editAccount", accountId: id, name: "Main", server: "europe", uid: "700000001" });
    await t.connector.run(pack, t.account(), "star-rail-profile");
    expect(t.data().about.owned).toMatchObject([{ id: "1407", name: "New Star", element: "Lightning", kind: "Remembrance", rank: 1, gear: { rarity: 5, level: 80, rank: 1 }, skills: [{ name: "Skill", level: 9 }], pieces: [{ slot: "Head", set: "Fine Set", rarity: 5, level: 15, main: ["HP", "705"], subs: [["CRIT DMG", "10.4%", 0], ["SPD", "2.3", 0]] }] }]);
    expect(readShown([{ avatarId: 1, level: 1 }], {}, {})).toEqual([]);
  });
  it("fills the bag and the savings from a file, and asks before replacing typed savings", async () => {
    await t.store.do({ do: "setWallet", accountId: id, currency: "jade", amount: 100 });
    await t.on("star-rail-file");
    await t.connector.readFile(pack, t.account(), "star-rail-file", JSON.stringify(file));
    const d = t.data();
    expect(d.about.bag).toMatchObject({ pieces: [{ who: "New Star", main: ["HP", ""], subs: [["CRIT Rate", "3.2%", 0], ["SPD", "2.3", 0]] }, { slot: "Body", main: ["ATK", "%"] }], gear: [{ name: "New Cone", rank: 2, who: "New Star" }], things: { Leaf: 15 } });
    expect(d.about.bag!.pieces[1]).not.toHaveProperty("who");
    expect(d.about.owned).toMatchObject([{ id: "1407", level: 60, rank: 1, skills: [{ name: "Basic ATK", level: 2 }, { name: "Skill", level: 6 }, { name: "Ultimate", level: 1 }, { name: "Talent", level: 1 }, { name: "Memosprite Skill", level: 5 }, { name: "Memosprite Talent", level: 1 }] }]);
    expect([d.wallet, d.walletPending]).toEqual([{ jade: 100, "special-pass": 12 }, { jade: 4321 }]);
    await expect(t.connector.readFile(pack, t.account(), "star-rail-file", "{}")).rejects.toThrow("isn't a file from");
    // With several accounts, one must never end up in another.
    await t.store.do({ do: "editAccount", accountId: t.account().id, name: "Main", server: t.account().server, uid: "700000001" });
    await expect(t.connector.readFile(pack, t.account(), "star-rail-file", JSON.stringify({ ...file, metadata: { uid: 700000002 } }))).rejects.toThrow("Nothing was changed");
    await expect(t.connector.readFile(pack, t.account(), "star-rail-file", JSON.stringify({ ...file, version: 3 }))).rejects.toThrow("older form");
  });
  it("works out what a goal still needs, less what is in the bag", async () => {
    await t.on("star-rail-file");
    await t.connector.readFile(pack, t.account(), "star-rail-file", JSON.stringify(file));
    await t.store.do({ do: "setGoal", accountId: id, goal: { id: "1407", name: "New Star", level: 80, gear: 80, skills: 8 } });
    await t.on("star-rail-needs");
    // Level 60 to 80: the steps at 60 and 70. Basic ATK 2 to 6, Skill 6 to 8, Memosprite Skill 5 to 6.
    expect(t.data().about.needs).toEqual([
      { id: "2", name: "Credit", amount: 11_000, left: 11_000, each: 1 / 2400, who: ["New Star"] },
      { id: "900", name: "Leaf", amount: 4 + 20 + 100, left: 109, who: ["New Star"] },
      { id: "901", name: "Bead", amount: 11, left: 11, who: ["New Star"] },
    ]);
    // The test version of the game is never looked at.
    expect(t.asked.some((a) => a.url.includes("4.9"))).toBe(false);
  });
  it("knows about what trace materials cost, by their kind", () => {
    expect([110_111, 110_112, 110_113, 110_343].map((n) => Math.round(powerFor(n)! * 10) / 10)).toEqual([1.7, 5.2, 15.7, 15.7]);
    expect([110_101, 110_501, 111_001].map(powerFor)).toEqual([undefined, undefined, undefined]);
  });
  it("counts from the start for a character nobody knows yet", () => {
    const costs = costOf({ id: "1407", name: "New Star", level: 30, gear: 80, skills: 2 }, undefined, character, cone);
    expect(costs).toEqual([{ item_id: 2, item_num: 1000 }, { item_id: 900, item_num: 1 }, { item_id: 900, item_num: 10 }, { item_id: 900, item_num: 100 }]);
  });
});

describe("Star Rail's pictures", () => {
  const icon = (name: string) => ({ IconPath: `/ui/hsr/Icons/${name}.png` });
  const person = (Hash: string, AvatarBaseType: string) => ({ AvatarName: { Hash }, Rarity: 5, Element: "Thunder", AvatarBaseType, AvatarSideIconPath: `/ui/hsr/Round/${Hash}.png`, RankIDList: [1] });
  const pics = find({
    who: { 1407: person("8", "Memory"), 1001: person("9", "Knight"), 1224: person("9", "Rogue"), 8007: person("10", "Memory") }, names: { 7: "Fine Set", 8: "New Star", 9: "March 7th", 10: "{NICKNAME}", 11: "New Cone" },
    cones: { 23000: { EquipmentName: { Hash: "11" } } }, pieces: { Items: { 1: { Type: "NECK", Icon: "/ui/hsr/Relic.png", SetID: 127 } }, Sets: { 127: { Name: "7" } } },
    skills: { 1407001: icon("Basic"), 1407301: icon("Sprite"), 1407101: icon("Bonus"), 1407002: { IconPath: "https://elsewhere.example/x.png" } }, ranks: { 1: icon("Rank") },
    things: { 900: { item_name: "Leaf", item_figure_icon_path: "SpriteOutput/ItemFigures/900.png" } },
  });
  it("finds everyone, also those who share a name", () => {
    expect(pics.person("New Star")).toMatchObject({ element: "Lightning", kind: "Remembrance", ranks: ["https://enka.network/ui/hsr/Icons/Rank.png"], named: { "Basic ATK": "https://enka.network/ui/hsr/Icons/Basic.png", "Memosprite Skill": "https://enka.network/ui/hsr/Icons/Sprite.png" } });
    expect(Object.keys(pics.person("New Star")!.named!)).toHaveLength(2);
    expect(pics.person("March 7th (The Hunt)")!.card).toContain("/1224.webp");
    expect(pics.person("Whoever", "8007")).toBe(pics.person("Trailblazer (Remembrance)"));
    expect(pics.person("Nobody")).toBeUndefined();
  });
  it("finds Light Cones, relics and materials", () => {
    expect([pics.gear("New Cone"), pics.piece("Fine Set", "Planar Sphere"), pics.piece("Fine Set", "Head"), pics.thing("Leaf")]).toEqual([
      "https://enka.network/ui/hsr/SpriteOutput/ItemIcon/LightConeIcons/23000.png", "https://enka.network/ui/hsr/Relic.png", undefined, "https://static.nanoka.cc/assets/hsr/itemfigures/900.webp",
    ]);
  });
});
