import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import endfieldRaw from "../games/endfield/game.json";
import silverRaw from "../games/silver-palace/game.json";
import wutheringRaw from "../games/wuthering-waves/game.json";
import { chanceByRun, chanceOnPull, countOf, prizes, runOf, staminaNow, withCaps } from "../app/core/calc";
import type { Ask, Connection, Job } from "../app/core/connection";
import { chanceCurve, luckOf } from "../app/core/luck";
import { md5 } from "../app/core/md5";
import { checkPack } from "../app/core/pack";
import { Store, type Host } from "../app/core/host";
import type { GamePack, PullRecord, Recipe } from "../app/core/types";
import { lineFor, totals } from "../app/core/works";
import { Connector } from "../app/ui/connections";
import { Everything } from "../app/ui/everything";
import { actionsFor, contentOf } from "../app/ui/content";
import akedata, { readMakes, readMatches, readRecipes } from "../connections/akedata";
import { parse } from "../connections/akedata/tables";
import skport, { readNotes, readPeople, readRow, type Card } from "../connections/skport";
import codeLists, { readReported } from "../connections/codes";
import screen from "../connections/screen";
import { readCalendar, readSafes } from "../connections/silver-palace/lab";
import { readBoard as readEndfieldBoard } from "../connections/skport/notices";
import { readBoard as readWavesBoard } from "../connections/wuthering/notices";
import enkaEndfield, { readShown } from "../connections/enka-endfield";
import { stamp } from "../connections/skport/site";
import silverFiles from "../connections/silver-palace";
import wuthering, { readEchoes, resonatorNeeds, weaponNeeds } from "../connections/wuthering";
import { findLink, readable, readRows } from "../connections/wuthering/history";
import { login as kuro, rewrite } from "../connections/wuthering/kuro";
import { find } from "../connections/wuthering/pictures";
import { readBase } from "../connections/wuthering/waveplates";
import { featuredOn, readSchedule, type Schedule } from "../connections/wuthering/schedule";

const packs = [endfieldRaw, wutheringRaw, silverRaw] as unknown as GamePack[];
const [endfield, waves, silver] = packs as [GamePack, GamePack, GamePack];
const all: Connection[] = [...skport, ...enkaEndfield, ...akedata, ...wuthering, ...silverFiles, ...codeLists, ...screen];
const banner = (p: GamePack, id: string) => p.banners.find((b) => b.id === id)!;
const HOUR = 3_600_000;

/** A pretend Windows side. Every answer in this file is made up. */
async function setup(pack: GamePack, server: string, answer: (a: Ask, key?: string) => string | Promise<string> = () => "{}", more: Partial<Host> = {}) {
  let text: string | null = null;
  const asked: Ask[] = [];
  const ask = async (a: Ask, key?: string) => { asked.push(a); return answer(a, key); };
  const host: Host = {
    savePicture: async () => "own:x.png", dropPicture: async () => {}, copy: async () => {}, openPage: async () => {}, load: async () => ({ text, previous: null }), save: async (t) => { text = t; return true; }, onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {},
    signIn: async () => "", openLogin: async () => {}, lookLogin: async () => "new", closeLogin: async () => {}, forgetLogin: async () => {}, forgetBrowser: async () => {},
    startHelper: async () => {}, stopHelper: async () => {}, remind: async () => {}, setLink: async () => {}, lookHelper: async () => ({ state: "off", text: "", files: 0 }),
    kept: (_name, url) => ask({ method: "GET", url, headers: {} }), askOpen: (_hosts, a) => ask(a), ask: (key, a) => ask(a, key), ...more,
  };
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server });
  const connector = new Connector(store, host, (x) => all.find((c) => c.id === x), async () => {});
  const account = store.state.accounts[0]!;
  const everything = new Everything(connector, store, host);
  return {
    open: (p: GamePack) => everything.ways([{ pack: p, account }], ["open"]).flatMap((g) => g.parts.map((x) => x.def.id)),
    store, connector, asked, account, data: () => store.state.data[account.id]!, content: () => contentOf(store.state, pack, store.state.accounts[0]!, Date.now()),
    run: async (id: string) => { await connector.turnOn(pack, account, id); await connector.run(pack, account, id); },
  };
}

describe("the game files", () => {
  it.each(packs.map((p) => [p.id, p] as const))("%s is a sound game piece whose connections all exist once", (_, pack) => {
    expect(checkPack(pack)).toEqual({ pack });
    for (const c of pack.connections) expect(all.filter((x) => x.id === c.id)).toHaveLength(1);
  });
  it.each([
    [waves, "character", 0.018], [waves, "weapon", 0.018], [silver, "character", 0.014], [silver, "motive", 0.015], [silver, "standard", 0.018],
  ] as const)("adds up to the published averages (%#)", (pack, id, published) => {
    const c = banner(pack, id).counters[0]!;
    let left = 1, pulls = 0;
    for (let i = 1; i <= c.hard; i++) { pulls += left; left *= 1 - chanceOnPull(c, i); }
    expect(1 / pulls).toBeCloseTo(published, 3);
  });
  it("reaches the odds the makers or players name for single pulls", () => {
    const on = (pack: GamePack, id: string, pull: number) => chanceOnPull(banner(pack, id).counters[0]!, pull);
    // Published by Silver Palace's makers.
    expect(on(silver, "character", 65)).toBe(0.004);
    expect(on(silver, "character", 99)).toBeCloseTo(0.3, 6);
    expect(on(silver, "motive", 79)).toBeCloseTo(0.144, 6);
    expect(on(silver, "standard", 79)).toBeCloseTo(0.358, 6);
    // Measured by Wuthering Waves players.
    expect([65, 66, 70, 71, 75, 76, 78, 80].map((n) => Number(on(waves, "character", n).toFixed(3)))).toEqual([0.008, 0.048, 0.208, 0.288, 0.608, 0.708, 0.908, 1]);
  });
  it("carries the line Silver Palace's owner asks for onto the page", async () => {
    const { content } = await setup(silver, "europe");
    expect(content().notice).toContain("Unofficial Works");
  });
});

describe("what these games made the core learn", () => {
  it("lets one account's stamina hold more than another's", () => {
    const [sanity] = withCaps(endfield.stamina, { sanity: 200 });
    expect(staminaNow(sanity!, { value: 199, at: 0, source: "typed" }, 2 * 432_000)!.value).toBe(200);
  });
  const row = (n: number, name: string, rarity: number, run = "a", sign: PullRecord[5] = ""): PullRecord => [String(n), n, name, rarity, run, sign];
  it("leaves free pulls out of every count, but keeps what they gave", () => {
    const c = banner(endfield, "chartered").counters[0]!;
    const pulls = [row(1, "x", 4), row(2, "Free One", 6, "a", "free"), row(3, "x", 4), row(4, "Prize", 6, "a", "won"), row(5, "x", 4, "a", "free")];
    expect(prizes(c, pulls).map((p) => [p.name, p.pulls, p.aside])).toEqual([["Free One", 0, "free"], ["Prize", 3, undefined]]);
    expect(countOf(c, pulls).since).toBe(0);
    expect(runOf(banner(endfield, "chartered"), pulls)).toEqual({ since: 3, sure: true });
    expect(luckOf(c, [...pulls, row(6, "Prize", 6, "a", "won")])).toMatchObject({ prizes: 1 });
  });
  it("starts a count again with each new banner where the game does, and carries it over where it does", () => {
    const pulls = [row(1, "x", 4, "a"), row(2, "x", 4, "a"), row(3, "x", 4, "b")];
    expect(countOf(banner(endfield, "special").counters[0]!, pulls).since).toBe(1);
    expect(countOf(banner(endfield, "chartered").counters[0]!, pulls).since).toBe(3);
  });
  it("doesn't let a different 5-star set Silver Palace's count back", () => {
    const c = banner(silver, "character").counters[0]!;
    const pulls = [row(1, "x", 3), row(2, "Other", 5, "", "lost"), row(3, "x", 3), row(4, "Prize", 5, "", "won"), row(5, "x", 3)];
    expect(prizes(c, pulls).map((p) => [p.name, p.pulls, p.aside])).toEqual([["Other", 2, "other"], ["Prize", 4, undefined]]);
    expect(countOf(c, pulls).since).toBe(1);
  });
  it("knows Endfield's featured operator is certain at 120, and that both ways of working it out agree", () => {
    const c = banner(endfield, "chartered").counters[0]!;
    expect(chanceByRun(c, 0, 0, 119)).toBeLessThan(1);
    expect(chanceByRun(c, 0, 0, 120)).toBe(1);
    expect(chanceByRun(c, 10, 100, 20)).toBe(1);
    const curve = chanceCurve([{ counter: c, since: 10, sure: false, copies: 1, run: 30 }]);
    for (const n of [1, 40, 70, 89]) expect(curve[n]).toBeCloseTo(chanceByRun(c, 10, 30, n), 6);
    expect(curve[90]).toBeCloseTo(1, 6);
  });
  it("types in pulls and starts a new banner", async () => {
    const { store, account, data } = await setup(endfield, "asia");
    await store.do({ do: "pull", accountId: account.id, banner: "chartered", count: 10 }, { do: "pull", accountId: account.id, banner: "special", count: 10 });
    await store.do({ do: "newBanner", accountId: account.id, banner: "chartered" }, { do: "newBanner", accountId: account.id, banner: "special" });
    expect(data().counters).toMatchObject({ "chartered/six": 10, "special/six": 0 });
  });
  it("works a factory line back to what comes out of the ground", () => {
    const recipes: Recipe[] = [
      { machine: "Press", power: 20, seconds: 10, out: ["Battery", 1], in: [["Plate", 2], ["Powder", 1]] },
      { machine: "Oven", power: 5, seconds: 2, out: ["Plate", 1], in: [["Ore", 1]] },
      { machine: "Mill", power: 5, seconds: 2, out: ["Powder", 1], in: [["Ore", 2]] },
    ];
    const line = totals(lineFor(recipes, "Battery", 6));
    expect(line).toMatchObject({ machines: 3, power: 30, raw: [["Ore", 24]] });
  });
});

const card: Card = {
  dungeon: { curStamina: "100", maxStamina: "200", maxTs: "1800043200" }, dailyMission: { dailyActivation: 100, maxDailyActivation: 100 }, weeklyMission: { score: 3, total: 10 },
  chars: [{
    id: "chr_1", level: 40, potentialLevel: 2, charData: { name: "New Operator", rarity: { key: "rarity_6", value: "6" }, property: { key: "", value: "Heat" }, profession: { key: "", value: "Striker" }, skills: [{ id: "s1", name: "Slash" }] },
    userSkills: { s1: { level: 5 } }, weapon: { weaponData: { name: "Long Blade", rarity: { key: "", value: "6" } }, level: 50, refineLevel: 1, gem: { terms: [{ name: "Strength" }] } },
    bodyEquip: { equipData: { name: "Vest", type: { key: "", value: "Armor" }, level: { key: "", value: "70" }, rarity: { key: "rarity_5", value: "5" }, suit: { name: "Fine Set" } }, enhance: { "1": 2, "2": 0 } },
  }],
};
describe("SKPORT for Endfield", () => {
  it("signs a question the way Python's akef does", async () => {
    const at = 1_800_000_000_000;
    const { sign } = await stamp("/api/v1/thing", "a=1", "key", at) as { sign: string };
    const text = `/api/v1/thinga=11800000000{"platform":"3","timestamp":"1800000000","dId":"","vName":"1.0.0"}`;
    expect(sign).toBe(md5(createHmac("sha256", "key").update(text).digest("hex")));
  });
  it("keeps the minutes until the next point, and ticks only what is finished", () => {
    const now = 1_800_000_000_000;
    const got = readNotes(card, 432, now);
    expect(got).toMatchObject({ stamina: [{ staminaId: "sanity", value: 100, at: now }], caps: { sanity: 200 }, done: [{ itemId: "activity", count: 1 }, { itemId: "routine", count: 0 }] });
  });
  it("reads operators with weapon, Essence and gear", () => {
    const { owned, traits } = readPeople(card.chars!);
    expect(owned![0]).toMatchObject({ name: "New Operator", rarity: 6, level: 40, rank: 2, skills: [{ name: "Slash", level: 5 }], gear: { name: "Long Blade", level: 50 }, pieces: [{ slot: "Armor", set: "Fine Set", subs: [["Raised", "2, 0", 0]] }] });
    expect(traits).toEqual({ "Long Blade": ["Strength"] });
  });
  it("says whether a pull was free, won or lost, and skips presents", () => {
    const r = { poolId: "p", charName: "New Operator", rarity: 6, gachaTs: "5", seqId: "9" };
    expect(readRow(r, "New Operator")?.[5]).toBe("won");
    expect(readRow(r, "Someone")?.[5]).toBe("lost");
    expect(readRow({ ...r, isFree: true }, "New Operator")?.[5]).toBe("free");
    expect(readRow(r)?.[5]).toBe("");
    expect(readRow({ ...r, kind: "gift" })).toBeUndefined();
  });

  const site = (over: Record<string, () => string> = {}) => (a: Ask) => {
    const url = new URL(a.url);
    const answers: Record<string, unknown> = {
      "/user/oauth2/v2/grant": { status: 0, data: { code: "c", token: "t" } },
      "/web/v1/user/auth/generate_cred_by_code": { code: 0, data: { cred: "cred", token: "tok" } },
      "/api/v1/game/player/binding": { code: 0, data: { list: [{ appCode: "endfield", bindingList: [{ roles: [{ serverId: "3", roleId: "77" }] }] }] } },
      "/api/v1/game/endfield/card/detail": { code: 0, data: { detail: card } },
      "/account/binding/v1/binding_list": { data: { list: [{ appCode: "endfield", bindingList: [{ uid: "u", roles: [{ serverId: "3", roleId: "77" }] }] }] } },
      "/account/binding/v1/u8_token_by_uid": { data: { token: "key" } },
      "/api/content": { code: 0, data: { pool: { up6_name: "New Operator" } } },
      "/api/record/weapon/pool": { code: 0, data: [] },
      "/api/record/char": { code: 0, data: { list: url.searchParams.get("pool_type")?.endsWith("Special") ? [
        { poolId: "p1", charName: "New Operator", rarity: 6, gachaTs: "1800000003000", seqId: "3" }, { poolId: "p1", charName: "Small", rarity: 4, isFree: true, gachaTs: "1800000002000", seqId: "2" }, { poolId: "p1", charName: "Small", rarity: 4, gachaTs: "1800000001000", seqId: "1" },
      ] : [], hasMore: false } },
    };
    return over[url.pathname]?.() ?? JSON.stringify(answers[url.pathname]);
  };
  it("looks for the login at the one address SKPORT ties it to", () => {
    // What SKPORT answered on 30 December 2026: ACCOUNT_TOKEN=...; Domain=.skport.com; Path=/cookie_store/account_token; HttpOnly; Secure
    const at = new URL(all.find((c) => c.id === "endfield-notes")!.login!.at!);
    expect(at.protocol).toBe("https:");
    expect(at.host.endsWith(".skport.com")).toBe(true);
    expect(at.pathname).toBe("/cookie_store/account_token");
  });
  it("reads Sanity, finds the right server and never sends the login anywhere but to Gryphline", async () => {
    const t = await setup(endfield, "asia", site());
    await t.run("endfield-notes");
    expect(t.data().stamina.sanity).toMatchObject({ value: 100, source: "imported" });
    expect(t.store.state.accounts[0]!.server).toBe("america-europe");
    for (const a of t.asked) if (JSON.stringify(a).includes("{{cookie:")) expect(new URL(a.url).host).toBe("as.gryphline.com");
  });
  it("knows when the game was open, and which banners run", async () => {
    const from = Date.now() - 2 * HOUR, seconds = (at: number) => String(Math.floor(at / 1000));
    const wiki = (id: string, name: string) => ({ catalog: [{ typeSub: [{ items: [{ name, brief: { associate: { id } } }] }] }] });
    const pool = (more: object) => () => JSON.stringify({ code: 0, data: { list: [{ name: "New Banner", poolEndAtTs: seconds(Date.now() + 50 * HOUR), europePoolEndAtTs: seconds(Date.now() + 40 * HOUR), ...more }] } });
    const over = {
      "/api/v1/game/endfield/card/detail": () => JSON.stringify({ code: 0, data: { detail: { ...card, base: { lastLoginTime: seconds(from), saveTime: seconds(from + HOUR) } } } }),
      "/web/v1/wiki/char-pool": pool({ chars: [{ id: "aa", dotType: "label_type_up" }, { id: "bb", dotType: "" }] }), "/web/v1/wiki/weapon-pool": pool({ name: "Over", poolEndAtTs: "1", europePoolEndAtTs: "1", weapons: [{ id: "aa", dotType: "label_type_up" }] }),
      "/web/v1/wiki/item/catalog": () => JSON.stringify({ code: 0, data: wiki("aa", "New Operator") }),
    };
    const t = await setup(endfield, "america-europe", site(over));
    await t.run("endfield-notes");
    await t.run("endfield-notes");
    expect(t.data().plays).toMatchObject([{ from: Math.floor(from / 1000) * 1000, known: true, signs: ["signed in to the game"] }]);
    expect(t.content().played).toMatchObject([{ sure: true }]);
    await t.run("endfield-account");
    expect(t.content().pulls!.running).toMatchObject([{ name: "New Banner", prizes: [{ name: "New Operator" }], ends: expect.stringMatching(/^1d 1[56]h left$/) }]);
    // Without the banners the rest still arrives.
    const poor = await setup(endfield, "america-europe", site({ ...over, "/web/v1/wiki/char-pool": () => JSON.stringify({ code: 5 }) }));
    await poor.run("endfield-account");
    expect(poor.data().about.owned).toBeDefined();
  });
  it("gets a new pass once when the old one ran out", async () => {
    let first = true;
    const t = await setup(endfield, "america-europe", site({ "/api/v1/game/endfield/card/detail": () => { if (first) { first = false; return JSON.stringify({ code: 10000 }); } return JSON.stringify({ code: 0, data: { detail: card } }); } }));
    await t.run("endfield-notes");
    expect(t.asked.filter((a) => a.url.includes("generate_cred")).length).toBe(2);
    expect(t.data().stamina.sanity?.value).toBe(100);
  });
  it("sets both counts from the history", async () => {
    const t = await setup(endfield, "america-europe", site());
    await t.run("endfield-pulls");
    expect(t.data().pulls.chartered!.map((p) => p[5])).toEqual(["", "free", "won"]);
    expect(t.data().counters["chartered/six"]).toBe(0);
    expect(t.content().pulls!.banners.find((b) => b.id === "chartered/six")!.run).toMatchObject({ at: 2, had: true });
  });
});

describe("Endfield's public profile", () => {
  const names = {
    avatars: { 54: { NameHash: "1", Rarity: 6, Element: "Cryst", Profession: "SUPPORTER" } }, weapons: { 9: { NameHash: "2", Rarity: 6 } },
    equips: { Items: { 5: { Rarity: 5, Icon: "/ui/ef/itemicon/item_suit_hand_03.png", SuitId: "s" }, 6: { Rarity: 5, Icon: "/ui/ef/itemicon/item_parts_body_01.png", SuitId: "" } }, Suits: { s: { NameHash: "-3" } } }, words: { 1: "New Operator", 2: "Big Hammer", "-3": "Fine Set" },
  };
  const shown = { templateId: 54, level: 80, potentialLevel: 2, weapon: { templateId: 9, weaponLv: 70, refineLv: 1 }, equip: [{ value: { templateid: 5, enhance: [{ key: 2, value: 3 }, { key: 1, value: 0 }] } }, { value: { templateid: 6 } }], skillInfo: { levelInfo: [{ skillId: "x_NormalSkill", skillLevel: 7 }], normalSkill: "x_NormalSkill" } };
  it("reads who is on display", () => {
    expect(readShown([shown, { templateId: 1, level: 1 }], names)).toMatchObject([{ name: "New Operator", element: "Cryo", kind: "Supporter", rank: 2, gear: { name: "Big Hammer", level: 70 }, skills: [{ name: "Battle Skill", level: 7 }], pieces: [{ slot: "Armor" }, { slot: "Gloves", set: "Fine Set", subs: [["Raised", "0, 3", 0]] }] }]);
  });
  it("says plainly what is missing", async () => {
    const t = await setup(endfield, "asia", () => { throw new Error("It answered with error 400."); });
    await expect(t.run("endfield-profile")).rejects.toThrow("UID first");
    await t.store.do({ do: "editAccount", accountId: t.account.id, name: "Main", server: "asia", uid: "4000000001" });
    t.account.uid = "4000000001";
    await expect(t.connector.run(endfield, t.account, "endfield-profile")).rejects.toThrow("no player with that UID");
  });
});

describe("what the games themselves announce", () => {
  const now = Date.UTC(2026, 11, 28, 12), DAY = 24 * HOUR;
  it("reads Wuthering Waves' events from its board, without what stays for good", () => {
    const n = (en: string, more = {}) => ({ startTimeMs: now - DAY, endTimeMs: now + 9 * DAY, permanent: 0, tabTitle: { en }, ...more });
    const events = readWavesBoard({ game: [n("[Fine Gifts] \n7-Day Login Event"), n("The \"Way Back\" web event is live now!"), n("Patch Notes"), n("[Bloom] New Permanent Event"), n("Old Event", { endTimeMs: now - 1 }), n("Next Event", { startTimeMs: now + 1 }), n("Endless Event", { endTimeMs: now + 99 * DAY })], activity: [n("Contest Event Now Live!")] }, now);
    expect(events.map((e) => e.name)).toEqual(["Fine Gifts", "Way Back", "Contest Event"]);
  });
  it("reads Endfield's events, and works out an end that only names the version", () => {
    const n = (title: string, html: string, tab = "events") => ({ tab, title, data: { html } });
    const versions = { ...endfield.versions!, list: [{ name: "1", from: "2026-12-01" }, { name: "2", expected: "2027-01-07" }] };
    const got = readEndfieldBoard({ data: { list: [
      n("Big\\nArena", "<p>▼// Event Time&nbsp;</p><p>Dec. 16, 2026 at 12:00 (server time) – Dec. 30, 2026 at 04:00 (server time)</p><p>▼// Event Rewards"), n("Presents", "▼// Event Time Dec. 23, 2026 at 12:00 (server time) - Before version update and maintenance ▼// More"),
      n("Later", "▼// Event Time Dec. 31, 2026 at 12:00 (server time) - Before version update ▼//"), n("Thanks", "Dear player"), n("Notes", "▼// Event Time Dec. 1, 2026 at 12:00 - Before version update", "updates"), n("Forever", "▼// Event Time Once it is out ▼//"),
    ] } }, versions, 8, now);
    expect(got).toEqual([{ name: "Big Arena", ends: Date.UTC(2026, 11, 29, 20), done: false }, { name: "Presents", ends: Date.UTC(2027, 0, 7), done: false, guess: true }]);
  });
  it("reads Silver Palace's calendar and safes", () => {
    const got = readCalendar({ events: [
      { id: "banner-1", names: { en: "The Fine Case (New Star)" }, starts: "2026-12-14T11:00:00+08:00", ends: "2027-01-04T12:00:00+08:00" }, { id: "banner-2", names: { en: "Next (Other)" }, starts: "2027-01-04T12:00:00+08:00", ends: "2027-01-25T06:00:00+08:00" },
      { id: "pass", names: { en: "Warrant" }, starts: "2026-12-14T11:00:00+08:00", ends_server_time: "2027-02-17T03:59:59" }, { id: "launch", names: { en: "Launch" }, starts: "2026-12-14T11:00:00+08:00" },
    ] }, 1, now);
    expect(got).toEqual({ running: [{ name: "The Fine Case", ends: Date.UTC(2027, 0, 4, 4), prizes: ["New Star"] }], events: [{ name: "Warrant", ends: Date.UTC(2027, 1, 17, 2, 59, 59), done: false }] });
    expect(readSafes([{ code: "0009", region_group: "x", district: { en: "First · North" }, title: { en: "Fine Safe" } }, { code: "?", region_group: "x", title: { en: "Bad" } }])).toEqual([{ name: "Fine Safe", kind: "City", where: "Code 0009. First, North" }]);
  });
  it("knows what comes on without asking anybody for anything", async () => {
    const t = await setup(waves, "asia", () => "{}"), open = t.open(waves);
    expect(open).toEqual(expect.arrayContaining(["wuthering-codes", "wuthering-calendar", "wuthering-file"]));
    expect(open.filter((id) => t.connector.kind(id).site || t.connector.kind(id).trail)).toEqual([]);
    expect(waves.connections.filter((c) => open.includes(c.id)).every((c) => c.risk === "low")).toBe(true);
    // Someone's number has to be there before anything can ask with it.
    expect(t.connector.kind("endfield-profile").needsUid).toBe(true);
  });
  it("says one thing when the internet is gone, and tries again soon", async () => {
    const t = await setup(waves, "asia", () => { throw new Error("The website couldn't be reached. Are you online?"); });
    for (const c of ["wuthering-codes", "wuthering-calendar"]) await t.connector.turnOn(waves, t.account, c).catch(() => {});
    const now = Date.now() + 100 * HOUR;
    await t.connector.tick(now);
    expect(t.store.notice).toContain("Nothing could be reached");
  });
  it("keeps track of gift codes, typed ones too", async () => {
    expect(readReported([{ code: "OLDCODE", status: "expired" }, { code: "NEWCODE", status: "reported", rewards_en: "Coins ×20" }])).toEqual([{ code: "NEWCODE", gives: ["Coins, 20"], note: "Reported by players, may be over" }]);
    const t = await setup(waves, "asia", () => JSON.stringify([{ code: "FINEGIFT", rewards: ["Astrite x50", "Shell Credit x10000", "Unknown reward (1_2) x5"] }, { code: "<b>" }]));
    await t.run("wuthering-codes");
    expect(t.content().codes).toMatchObject({ open: [{ code: "FINEGIFT", gives: "Astrite, 50; Shell Credit, 10,000" }], used: [] });
    const act = actionsFor(t.store, waves, t.account.id), soon = () => new Promise((go) => setTimeout(go));
    act.keep!("codes", { name: "MYOWN" });
    act.own!("codes", "FINEGIFT", 1);
    await soon();
    expect(t.content().codes).toMatchObject({ open: [{ code: "MYOWN", note: "Typed in" }], used: [{ code: "FINEGIFT" }] });
    act.drop!("codes", t.content().codes!.open[0]!.id!);
    await soon();
    expect(t.content().codes!.open).toEqual([]);
  });
});

describe("AKEData's tables", () => {
  const say = (t?: { text: string }) => t?.text ?? "";
  const name = (id: string) => ({ ore: "Ore", plate: "Plate", vest: "Vest", blade: "Long Blade", gold: "Money" })[id] ?? id;
  const text = (t: string) => ({ id: "1", text: t });
  it("keeps numbers whole that are too long for a computer to count in", () => {
    expect(parse('{"id": -8123456789012345678, "n": 5}')).toEqual({ id: "-8123456789012345678", n: 5 });
  });
  it("reads recipes, gear and where a weapon's Essence is", () => {
    const craft = { machineId: "m", formulaGroupId: "g", progressRound: 2, ingredients: [{ group: [{ id: "ore", count: 1 }] }], outcomes: [{ group: [{ id: "plate", count: 1 }] }] };
    expect(readRecipes({ a: craft }, { g: { msPerRound: 1000 } }, { m: { name: text("Oven"), powerConsume: 5 } }, say, name)).toEqual([{ machine: "Oven", power: 5, seconds: 2, out: ["Plate", 1], in: [["Ore", 1]] }]);
    expect(readMakes({ f: { level: "l", outcomeEquipId: "vest" } }, { l: { chainList: [{ isDefault: true, costGoldId: "gold", costGoldNum: 9, costItemId: ["plate"], costItemNum: [4] }] } }, { vest: { partType: 0, suitID: "s" } }, { s: { list: [{ suitName: text("Fine Set") }] } }, say, name))
      .toEqual([{ name: "Vest", slot: "Armor", set: "Fine Set", needs: [["Plate", 4], ["Money", 9]] }]);
    const place = (skill: string[]) => ({ primAttrTermIds: ["t1"], secAttrTermIds: ["t2"], skillTermIds: skill });
    expect(readMatches({ "A+B": { list: ["blade"] } }, { t1: { tagId: "A", tagName: text("Strength") }, t2: { tagId: "B", tagName: text("Heat") } }, { p: place([]) }, { x: { gameGroupId: "p", gameName: text("Energy: The Hub") } }, say, name))
      .toEqual([{ name: "Long Blade", wants: ["Strength", "Heat"], where: ["The Hub"] }]);
  });
});

const EUROPE = "6eb2a235b30d05efd77bedb5cf60999e";
const link = (record: string) => `https://aki-gm-resources-oversea.aki-game.net/aki/gacha/index.html#/record?svr_id=${EUROPE}&player_id=900000001&lang=en&gacha_id=1&gacha_type=1&svr_area=global&record_id=${record}&resources_id=pool`;
/** The log as the game writes it now: the same trick the other way round. */
const scramble = (s: string) => [...s].map((ch) => { const b = ch.charCodeAt(0); return String.fromCharCode([0xa5, 0xef].map((k) => b ^ k).find((x) => (x ^ (x % 2 ? 0xa5 : 0xef)) === b)!); }).join("");

describe("Wuthering Waves", () => {
  it("finds the newest link in a plain log, a scrambled one and a pasted text", () => {
    const log = `noise ${link("old")}"\nmore\n${link("new")}", end`;
    expect(readable(scramble(log))).toBe(log);
    for (const t of [log, scramble(log), link("new")]) expect(findLink(t)?.get("record_id")).toBe("new");
    expect(findLink("nothing here")).toBeNull();
  });
  it("tells ten pulls of one second apart, the same way each time", () => {
    const pull = (name: string, time = "2026-12-20 12:00:00") => ({ time, name, qualityLevel: 3 });
    const first = readRows([pull("b"), pull("a")], 1);
    const later = readRows([pull("c", "2026-12-21 12:00:00"), pull("b"), pull("a")], 1);
    expect(new Set(first.map((r) => r[0])).size).toBe(2);
    expect(later.slice(1)).toEqual(first);
    expect(first[0]![1]).toBe(Date.UTC(2026, 11, 20, 11));
  });
  const banners: Schedule = { banners: [
    { type: "CHARACTER", featured: "New Resonator", start: "2026-12-10", end: "2026-12-25", status: "CONFIRMED" },
    { type: "CHARACTER", featured: "Leaked", start: "2026-12-10", end: "2026-12-25", status: "LEAKED" },
  ], events: [{ name: "Fair", start: "2026-12-10", end: "2026-12-25", status: "CONFIRMED" }, { name: "Guess", start: "2026-12-10", end: "2026-12-25", status: "PREDICTED" }] };
  it("shows only what the game itself announced", () => {
    const now = Date.UTC(2026, 11, 20);
    expect(featuredOn(banners, "CHARACTER", now)).toEqual(["New Resonator"]);
    expect(readSchedule(banners, now)).toMatchObject({ running: [{ name: "Resonator", prizes: ["New Resonator"] }], events: [{ name: "Fair" }] });
  });
  const query = (rows: unknown[], code = 0) => (a: Ask) => {
    if (a.url.endsWith("schedule.json")) return JSON.stringify(banners);
    return JSON.stringify({ code, data: JSON.parse(a.body!).cardPoolType === 1 ? rows : [] });
  };
  const job = async (rows: unknown[], code?: number) => {
    const t = await setup(waves, "asia", query(rows, code));
    await t.connector.turnOn(waves, t.account, "wuthering-history");
    return { ...t, read: () => t.connector.readFile(waves, t.account, "wuthering-history", scramble(link("r"))) };
  };
  it("reads the history behind the link, knows who was featured, and the server", async () => {
    const t = await job([{ time: "2026-12-20 12:00:02", name: "Lingyang", qualityLevel: 5 }, { time: "2026-12-20 12:00:01", name: "x", qualityLevel: 3 }, { time: "2026-12-20 12:00:00", name: "New Resonator", qualityLevel: 5 }]);
    await t.read();
    expect(t.data().pulls.character!.map((p) => p[5])).toEqual(["won", "", "lost"]);
    expect(t.data().guaranteed).toMatchObject({ "character/five": true });
    expect(t.store.state.accounts[0]!.server).toBe("europe");
  });
  it("says so when the link has run out", async () => {
    await expect((await job([], -1)).read()).rejects.toThrow("run out");
    await expect((await job([])).read()).rejects.toThrow("nothing in this history");
  });
  it("adds up what a goal takes, from where somebody stands", () => {
    const steps = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 2, [{ key: 5, value: 1 }]]));
    const costs = { ascensions: Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, [{ key: 1, value: n }]])), skill_trees: { a: { skill: { name: "Bang", type: "Resonance Skill", consume: steps } }, b: { skill: { name: "Bonus", consume: { "1": [{ key: 5, value: 100 }] } } } } };
    const goal = { id: "a", name: "A", level: 70, gear: 90, skills: 6 };
    expect([...resonatorNeeds(costs, goal, { level: 40, skills: [{ name: "Resonance Skill", level: 4 }] })]).toEqual([[1, 2 + 3 + 4], [5, 2]]);
    expect([...weaponNeeds({ ascensions: { "0": [{ key: 1, value: 1 }], "5": [{ key: 1, value: 6 }] } }, 1, 90)]).toEqual([[1, 7]]);
  });
  it("lists Echoes with their cost and sets, and finds pictures", () => {
    const sets = { 1: { name: { en: "Fine Set" }, icon: "/Game/Aki/UI/A/T_Set.T_Set" } };
    expect(readEchoes({ a: { en: "Small", intensity: 0, group: [1] }, b: { en: "Boss", intensity: 3, group: [1] } }, sets)).toEqual([{ name: "Boss", kind: "Cost 4", where: "Fine Set" }, { name: "Small", kind: "Cost 1", where: "Fine Set" }]);
    const p = find({ people: { 1: { en: "New Resonator", icon: "/Game/Aki/UI/A/T_Head.T_Head", background: "/Game/Aki/UI/A/T_Art.T_Art", element: 2, weapon: 3, rank: 5 } }, weapons: {}, echoes: {}, items: {}, sets });
    expect(p.person("new resonator")).toMatchObject({ element: "Fusion", kind: "Pistols", art: "https://static.nanoka.cc/assets/ww/A/T_Art.webp" });
    expect(p.piece("Fine Set")).toBe("https://static.nanoka.cc/assets/ww/A/T_Set.webp");
  });
});

describe("Wuthering Waves from a scanner's file", () => {
  const lists: Record<string, unknown> = {
    character: { 7: { en: "New Resonator", rank: 5, element: 2, weapon: 3 } }, weapon: { 21: { en: "Fine Pistols", rank: 5 } }, echo: { 1: { en: "Nightmare: Big Boss" } }, sonata: { 1: { name: { en: "Fine Set" } } },
    "en/item": { 41: { name: "Whisperin Core" } }, "en/character/7": { ascensions: { "1": [{ key: 41, value: 10 }] }, skill_trees: {} },
  };
  const start = () => setup(waves, "asia", (a) => (a.url.endsWith("manifest.json") ? JSON.stringify({ ww: { live: "4.0" } }) : JSON.stringify(lists[a.url.split("/ww/4.0/")[1]!.replace(".json", "")])));
  const scan = (more = {}) => JSON.stringify({ format: "WutheringToolsScan", version: 1, meta: {}, echoes: [
    { scanId: "scan-echo-1", echo: "NightmareBigBoss", echoSet: "FineSet", cost: 4, rank: 5, level: 25, stat: "CritRate", substats: [{ type: "ATK_FLAT", value: 40 }, { type: "CritDMG", value: 21 }], equippedBy: "NewResonator", locked: true },
    { scanId: "scan-echo-2", echo: "Blurry", echoSet: null, cost: 1, rank: null, level: 0, stat: "HP", substats: [], equippedBy: null },
  ], ...more });
  async function on() {
    const t = await start();
    await t.connector.turnOn(waves, t.account, "wuthering-file");
    return { ...t, read: (x: unknown) => t.connector.readFile(waves, t.account, "wuthering-file", typeof x === "string" ? x : JSON.stringify(x)) };
  }

  it("reads everything wavescan saves, and leaves out what it couldn't make out", async () => {
    const t = await on();
    await t.read(scan({ characters: [{ key: "NewResonator", level: 80, resonanceChain: 2, talents: { basic: 6, skill: 8, forte: 9, liberation: 7, intro: 1 }, weapon: { key: "FinePistols", level: 70, rank: 1 } }], weapons: [{ key: "FinePistols", level: 70, rank: 1, equippedBy: "NewResonator" }] }));
    const { bag, owned } = t.data().about;
    expect(bag!.pieces).toHaveLength(1);
    expect(bag!.pieces[0]).toMatchObject({ slot: "Cost 4", name: "Nightmare: Big Boss", set: "Fine Set", who: "New Resonator", main: ["Crit. Rate", "%"], subs: [["ATK", "40", 0], ["Crit. DMG", "21%", 0]] });
    expect(owned![0]).toMatchObject({ name: "New Resonator", element: "Fusion", kind: "Pistols", level: 80, rank: 2, gear: { name: "Fine Pistols", rarity: 5, level: 70 } });
    expect(owned![0]!.skills).toContainEqual({ name: "Forte Circuit", level: 9 });
  });
  it("adds the other tool's files one by one, and goals then count only what is missing", async () => {
    const t = await on();
    await t.read(scan());
    await t.read({ 41: 4, 99: 1 });
    await t.read([{ 21: { level: 50, ascension: 3, rank: 1 } }]);
    await t.read({ 7: { level: 1, ascension: 0, chain: 1, skills: { normal: 2, stats0: 1 }, weapon: { id: 21, level: 50, ascension: 3, rank: 1 }, echoes: {} } });
    const { bag, owned } = t.data().about;
    expect(bag!.pieces).toHaveLength(1);
    expect(bag).toMatchObject({ things: { "Whisperin Core": 4 }, gear: [{ name: "Fine Pistols", level: 50 }] });
    expect(owned![0]).toMatchObject({ name: "New Resonator", rank: 1, skills: [{ name: "Normal Attack", level: 2 }] });
    await t.store.do({ do: "setGoal", accountId: t.account.id, goal: { id: "7", name: "New Resonator", level: 40, gear: 1, skills: 1 } });
    await t.run("wuthering-costs");
    expect(t.data().about.needs).toMatchObject([{ name: "Whisperin Core", amount: 10, left: 6 }]);
  });
  it.each([["not a file at all", /can't be read/], [[{ 5: { level: 1, tuneLv: 0, stats: {} } }], /wavescan for Echoes/], [{ hello: 1 }, /isn't a file/], [["Some achievement"], /isn't a file/], [{ format: "WutheringToolsScan", version: 2 }, /newer/]])("refuses what it can't use and changes nothing (%#)", async (x, why) => {
    const t = await on();
    await expect(t.read(x)).rejects.toThrow(why);
    expect(t.data()?.about.bag).toBeUndefined();
  });
});

describe("Live Waveplates", () => {
  const values = { email: "me@example.com", password: "Pa55 wörd" };
  const now = Date.now();
  const role = { Base: { Energy: 100, MaxEnergy: 240, EnergyRecoverTime: now + 140 * 360_000, StoreEnergy: 12, MaxStoreEnergy: 480, StoreEnergyRecoverTime: 0 } };
  /** Kuro's side, made up. `codes` says what each question gets, in order. */
  async function kuroSide({ first = 0, codes = {} as Record<string, number[]>, regions = { Europe: JSON.stringify({ roleId: "600000001" }) } as Record<string, unknown> } = {}) {
    const forgotten: string[] = [], typed: unknown[] = [];
    const t = await setup(waves, "asia", (a) => {
      const what = new URL(a.url).pathname.split("/").at(-1)!;
      const n = codes[what]?.shift() ?? 0;
      if (what === "queryPlayerInfo") return JSON.stringify({ code: n, data: regions });
      if (what === "queryRole") return JSON.stringify({ code: n, data: { Europe: JSON.stringify(role) } });
      return JSON.stringify({ codes: n });
    }, {
      signIn: async (_key, plan, v) => { typed.push(plan.typed!.ask(v)); return JSON.stringify({ codes: first }); },
      forgetLogin: async (key) => void forgotten.push(key),
    });
    const on = () => t.connector.turnOn(waves, t.account, "wuthering-waveplates", values);
    return { ...t, forgotten, typed, on, go: () => t.connector.run(waves, t.account, "wuthering-waveplates"), names: () => t.asked.map((a) => new URL(a.url).pathname.split("/").at(-1)) };
  }

  it("writes a password the way the launcher does", () => {
    expect(rewrite("abc")).toBe("JjYW");
    const back = rewrite("Pa55 wörd").replace(/(..)(..)/g, "$2$1");
    expect(Buffer.from(back, "base64").toString("utf8")).toBe("Pa55 wörd");
  });
  it("sends what was typed in one question only, and never with the ones after it", async () => {
    const t = await kuroSide();
    await t.on();
    await t.go();
    expect(t.typed).toHaveLength(1);
    const all = JSON.stringify([t.asked, t.store.state]);
    for (const secret of [values.password, rewrite(values.password), values.email]) expect(all).not.toContain(secret);
    // The question itself only says where the values belong. The shell puts them in.
    expect(JSON.stringify((t.typed[0] as { ask: Ask }).ask)).toContain("{{typed:password}}");
    for (const a of t.asked) expect(kuro.hosts).toContain(new URL(a.url).host);
  });
  it("reads both numbers and finds the right server", async () => {
    const t = await kuroSide();
    await t.on();
    await t.go();
    expect(t.data().stamina.waveplates).toMatchObject({ value: 100, source: "imported" });
    expect(t.data().stamina.crystals).toMatchObject({ value: 12 });
    expect(t.store.state.accounts[0]!.server).toBe("europe");
  });
  it("renews a pass that ran out once, and asks for a new sign-in only when that is refused", async () => {
    const over = await kuroSide({ codes: { "generate.lg": [0, -3] } });
    await over.on();
    await over.go();
    expect(over.names()).toEqual(expect.arrayContaining(["auto.lg", "getToken.lg", "queryRole"]));
    const dead = await kuroSide({ codes: { "generate.lg": [0, -3], "auto.lg": [20000] } });
    await dead.on();
    await expect(dead.go()).rejects.toThrow("Sign in again");
    expect([...dead.connector.trouble.values()][0]!.signIn).toBe(true);
    await dead.connector.signInAgain(waves, dead.account, "wuthering-waveplates", values);
    expect(dead.connector.trouble.size).toBe(0);
  });
  it("waits while Kuro gets the numbers ready", async () => {
    const t = await kuroSide({ codes: { queryRole: [1005, 1005] } });
    await t.on();
    await t.go();
    expect(t.data().stamina.waveplates?.value).toBe(100);
  });
  it("stays off after a refusal, and stops where Kuro wants a human check", async () => {
    const wrong = await kuroSide({ first: 1 });
    await expect(wrong.on()).rejects.toThrow("refused the login (1)");
    const check = await kuroSide({ first: 41000 });
    await expect(check.on()).rejects.toThrow("human");
    expect(check.asked).toHaveLength(0);
    const half = await kuroSide({ codes: { "getToken.lg": [7] } });
    await expect(half.on()).rejects.toThrow("no way in");
    expect(half.forgotten).toHaveLength(1);
  });
  it("keeps the minutes until the next point", () => {
    const at = 1_800_000_000_000;
    const got = readBase({ Energy: 100, MaxEnergy: 240, EnergyRecoverTime: at + 140 * 360_000 - 60_000 }, { waveplates: 360, crystals: 720 }, at);
    expect(got.stamina).toEqual([{ staminaId: "waveplates", value: 100, at: at - 60_000 }]);
    expect(() => readBase({}, { waveplates: 360, crystals: 720 }, at)).toThrow("no Waveplates");
  });
});

describe("Silver Palace's files", () => {
  const rows = [
    { date: "2026-12-20 12:00:01", item_name: "Other", level: 3 }, { date: "2026-12-20 12:00:00", item_name: "Prize", level: 4 },
    { date: "2026-12-20 12:00:00", item_name: "x", level: 1 }, { date: "2026-12-20 12:00:00", item_name: "x", level: 0 },
  ];
  const read = (file: unknown) => silverFiles[0]!.readFile!(JSON.stringify(file), { pack: silver, server: "asia" } as Job) as { pulls: Record<string, PullRecord[]> };
  it("reads both tools' files, old and new, to the same pulls", () => {
    const wanted = read({ game: "silver-palace", schema_version: "1.1", pools: [{ pool_id: 2001, records: rows }] });
    expect(wanted.pulls.character!.map((p) => [p[2], p[3], p[5]])).toEqual([["Other", 5, "lost"], ["Prize", 5, "won"], ["x", 4, ""], ["x", 3, ""]]);
    expect(wanted.pulls.character![1]![1]).toBe(Date.UTC(2026, 11, 20, 12) - 8 * HOUR);
    expect(read({ game: "silver-palace", schema_version: "1.0", pool_id: 2001, records: rows })).toEqual(wanted);
    expect(read({ game: "silver_palace", format_version: 2, banners: { "2001": { records: rows } } })).toEqual(wanted);
    expect(read({ game: "silver_palace", format_version: 1, pool_id: "2001", records: rows })).toEqual(wanted);
  });
  it("refuses anything else", () => {
    expect(() => read({ game: "chess", pools: [] })).toThrow("doesn't look like");
    expect(() => read({ game: "silver-palace", pools: [] })).toThrow("no Revelations");
  });
});
