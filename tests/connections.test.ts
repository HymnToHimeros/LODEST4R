import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { staminaNow } from "../app/core/calc";
import { NeedsPerson, type Ask } from "../app/core/connection";
import { Store, type HelperLook, type Host } from "../app/core/host";
import { act, newState } from "../app/core/state";
import type { GamePack } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import { contentOf } from "../app/ui/content";
import codes from "../connections/codes";
import screen from "../connections/screen";
import enka, { readShown } from "../connections/enka";
import good from "../connections/good";
import modules from "../connections/hoyolab";
import traffic from "../connections/traffic";
import { read } from "../connections/hoyolab/genshin";
import { weekdays } from "../connections/hoyolab/plan";
import { md5 } from "../app/core/md5";
import { stamp } from "../connections/hoyolab/site";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const id = "genshin-main";
const notes = {
  current_resin: 124, max_resin: 200, resin_recovery_time: String(76 * 480 - 180), finished_task_num: 4, total_task_num: 4,
  is_extra_task_reward_received: true, remain_resin_discount_num: 1, resin_discount_num_limit: 3,
};

/** 45 character wishes, newest first like the real list. The 5-stars are wish 10 and wish 30. */
let made = 45;
function wishes(url: string) {
  const q = new URL(url).searchParams;
  const all = q.get("gacha_type") === "301" ? Array.from({ length: made }, (_, i) => made - i) : [];
  const from = q.get("end_id") === "0" ? 0 : all.indexOf(Number(q.get("end_id")) - 1000) + 1;
  return { retcode: 0, data: { list: all.slice(from, from + 20).map((n) => ({
    id: String(1000 + n), time: "2026-12-20 12:00:00", name: n === 10 ? "New Star" : n === 30 ? "Qiqi" : "Filler", rank_type: n === 10 || n === 30 ? "5" : "3",
  })) } };
}

const link = (key: string, biz = "hk4e_global") => `https://webstatic-sea.hoyoverse.com/genshin/event/index.html?authkey_ver=1&sign_type=2&auth_appid=webview_gacha&region=os_euro&game_biz=${biz}&authkey=${encodeURIComponent(key)}#/log`;
let trail = link("made+up");
const all = [...modules, ...enka, ...good, ...traffic, ...codes, ...screen];
const helper: HelperLook[] = [];
let allowed: "yes" | "no" | "old" = "no";

/** A pretend Windows side and a pretend HoYoLAB. Every answer here is made up. */
async function setup(answers: Record<string, unknown | unknown[]> = {}, looks: ("closed" | "waiting" | "same" | "new")[] = []) {
  const asked: Ask[] = [];
  const log: string[] = [];
  let text: string | null = null;
  const host: Host = {
    savePicture: async () => "own:x.png", dropPicture: async () => {}, copy: async () => {}, openPage: async () => {}, load: async () => ({ text, previous: null }),
    save: async (t) => { text = t; return true; },
    onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {},
    signIn: async () => "",
    openLogin: async (key) => void log.push(`open ${key}`),
    lookLogin: async () => looks.shift() ?? "new",
    closeLogin: async () => void log.push("close"),
    forgetLogin: async (key) => void log.push(`forget ${key}`),
    kept: async () => "",
    findHistory: async (game) => { log.push(`look ${game}`); return trail; },
    askOpen: async (hosts, a) => { asked.push(a); if (a.url.includes("getGachaLog")) return JSON.stringify(a.url.includes("authkey=old") ? { retcode: -101, message: "authkey timeout" } : wishes(a.url)); return JSON.stringify(answers[new URL(a.url).host] ?? {}); },
    startHelper: async (n, quietly) => void log.push(`start ${n}${quietly ? " quietly" : ""}`), helperAllowed: async () => allowed, allowHelper: async (on) => { allowed = on ? "yes" : "no"; log.push(`allow ${on}`); }, stopHelper: async () => void log.push("stop"), remind: async () => {}, setLink: async () => {},
    lookHelper: async () => (helper.shift() ?? { state: "off", text: "", files: 0 }),
    forgetBrowser: async (key) => void log.push(`erase ${key}`),
    ask: async (_key, a) => {
      asked.push(a);
      const name = ["changeDataSwitch", "getUserGameRolesByCookie", "dailyNote", "/info", "/sign", "genAuthKey", "/index", "act_calendar", "character/list", "character/detail", "sync/avatar/list", "avatar/auth", "batch_compute", "month_info"].find((n) => a.url.includes(n))!;
      const fine: Record<string, unknown> = {
        getUserGameRolesByCookie: { retcode: 0, data: { list: [{ game_uid: "1", region: "prod_official_eur", game_biz: "hkrpg_global" }, { game_uid: "800000001", region: "os_asia", game_biz: "hk4e_global" }, { game_uid: "700000001", region: "os_euro", game_biz: "hk4e_global" }] } },
        changeDataSwitch: { retcode: 0 },
        dailyNote: { retcode: 0, data: notes },
        "/info": { retcode: 0, data: { is_sign: false } },
        "/sign": { retcode: 0, data: {} },
        month_info: { retcode: 0, data: { data_month: 12, optional_month: [], month_data: { current_primogems: 1600, group_by: [] } } },
        genAuthKey: { retcode: 0, data: { authkey: "never used" } },
        "/index": { retcode: 0, data: { world_explorations: [
          { id: 2, parent_id: 0, name: "Big place", exploration_percentage: 905 }, { id: 3, parent_id: 2, name: "Small place", exploration_percentage: 400 }, { id: 4, parent_id: 0, name: "Done place", exploration_percentage: 1000 },
        ] } },
        act_calendar: { retcode: 0, data: {
          avatar_card_pool_list: [{ pool_name: "Some Wish", countdown_seconds: 86400, pool_status: 2, avatars: [{ name: "New Star", rarity: 5 }, { name: "Helper", rarity: 4 }] }],
          act_list: [{ name: "Fair", countdown_seconds: 3600, is_finished: false, reward_list: [{ item_id: 201, num: 420 }, { item_id: 202, num: 9 }] }, { name: "Old fair", countdown_seconds: 3600, is_finished: true, reward_list: [{ item_id: 201, num: 420 }] }],
          fixed_act_list: [{ name: "Abyss", countdown_seconds: 7200, is_finished: false, tower_detail: { max_star: 36, total_star: 33 } }],
        } },
        "sync/avatar/list": { retcode: 0, data: { list: [{
          id: 10, name: "New Star", element_attr_id: 1, level_current: 80, promote_level: 6, max_level: 90, weapon: { id: 77, name: "Long Spear", level_current: 90, max_level: 90 },
          skill_list: [{ group_id: 5, level_current: 6, max_level: 10 }, { group_id: 6, level_current: 1, max_level: 1 }],
        }] } },
        "avatar/auth": { retcode: 0, data: {} },
        batch_compute: { retcode: 0, data: {
          has_user_info: true,
          overall_consume: [{ id: 1, name: "Old Book", num: 20, lack_num: 12 }, { id: 2, name: "Fang", num: 9, lack_num: 0 }],
          overall_material_consume: { avatar_skill_consume: [{ consume: [{ id: 1, name: "Old Book", num: 20 }], avatars: [{ id: 10 }], dungeon_calendar: { dungeon_name: "Quiet Hall", drop_day: ["1", "4", "7"] } }] },
        } },
        "character/list": { retcode: 0, data: { list: [{ id: 10 }] } },
        "character/detail": { retcode: 0, data: {
          property_map: { 6: { name: "ATK Percentage" }, 20: { name: "CRIT Rate" } },
          list: [{
            base: { id: 10, name: "New Star", element: "Pyro", rarity: 5, level: 90, actived_constellation_num: 2, weapon_type: 13 },
            weapon: { name: "Long Spear", rarity: 5, level: 90, affix_level: 1 },
            relics: ["Flower", "Plume"].map((pos_name, i) => ({ pos: i + 1, pos_name, name: pos_name, rarity: 5, level: 20, set: { name: "Fine Set" }, main_property: { property_type: 5, value: "311" }, sub_property_list: [{ property_type: 20, value: "10.5%", times: 2 }] })),
            skills: [{ skill_type: 1, name: "Poke", level: 9 }, { skill_type: 2, name: "Passive", level: 1 }],
          }],
        } },
      };
      const mine = answers[name];
      return JSON.stringify((Array.isArray(mine) ? mine.shift() : mine) ?? fine[name]);
    },
  };
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "europe" });
  const connector = new Connector(store, host, (x) => all.find((m) => m.id === x), async () => {});
  const account = store.state.accounts[0]!;
  const data = () => store.state.data[id]!;
  return { store, connector, account, asked, log, data };
}

describe("HoYoLAB", () => {
  it("stamps requests the way HoYoLAB expects", () => {
    for (const t of ["", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(64), "salt=ü&t=1", "x".repeat(1000)]) expect(md5(t)).toBe(createHash("md5").update(t).digest("hex"));
    expect(stamp(1_700_000_000_000, () => 0)).toMatch(/^1700000000,AAAAAA,[0-9a-f]{32}$/);
  });
  it("keeps the minutes until the next point", () => {
    const now = 1_800_000_000_000;
    const got = read(notes, 480, now).stamina![0]!;
    const entry = { ...got, source: "imported" as const };
    expect(staminaNow(pack.stamina[0]!, entry, now)!.value).toBe(124);
    // HoYoLAB said the next point is five minutes away.
    expect(staminaNow(pack.stamina[0]!, entry, now + 299_000)!.value).toBe(124);
    expect(staminaNow(pack.stamina[0]!, entry, now + 300_000)!.value).toBe(125);
    expect(staminaNow(pack.stamina[0]!, entry, now)!.fullAt).toBe(now + (76 * 480 - 180) * 1000);
  });
  it("asks nothing at all while everything is off", async () => {
    const { connector, asked, log } = await setup();
    await connector.tick();
    expect([asked, log]).toEqual([[], []]);
  });
  it("fills in Resin and ticks for the right server", async () => {
    const { connector, account, asked, data } = await setup();
    await connector.turnOn(pack, account, "hoyolab-notes");
    asked.length = 0; // The sign-in itself asked once.
    await connector.tick();
    expect(asked[1]!.url).toContain("role_id=700000001&server=os_euro");
    expect(data().stamina.resin).toMatchObject({ value: 124, source: "imported" });
    expect(data().counts).toEqual({ commissions: 1, bosses: 2 });
    // Not again before its time.
    await connector.tick();
    expect(asked).toHaveLength(2);
    await connector.tick(Date.now() + 11 * 60_000);
    expect(asked).toHaveLength(2);
    await connector.tick(Date.now() + 61 * 60_000);
    expect(asked).toHaveLength(4);
  });
  it("never replaces typed Resin or removes a tick", async () => {
    const { store, connector, account, data } = await setup();
    await store.do({ do: "typeStamina", accountId: id, staminaId: "resin", value: 50 }, { do: "check", accountId: id, itemId: "bosses", count: 3 });
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.run(pack, account, "hoyolab-notes");
    expect(data().stamina.resin).toMatchObject({ value: 50, source: "typed" });
    expect(data().pending.resin!.value).toBe(124);
    expect(data().counts.bosses).toBe(3);
  });
  it("doesn't ask when both say the same", async () => {
    const { store, connector, account, data } = await setup();
    await store.do({ do: "typeStamina", accountId: id, staminaId: "resin", value: 124 });
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.run(pack, account, "hoyolab-notes");
    expect(data().pending).toEqual({});
    expect(data().stamina.resin!.source).toBe("imported");
  });
  it("checks in once and then leaves it alone", async () => {
    const { connector, account, asked, data } = await setup();
    await connector.turnOn(pack, account, "hoyolab-check-in");
    asked.length = 0;
    await connector.tick();
    expect(asked.map((a) => a.method)).toEqual(["GET", "POST"]);
    expect(data().counts["check-in"]).toBe(1);
    await connector.tick(Date.now() + 60_000);
    expect(asked).toHaveLength(2);
  });
  it("counts an earlier check-in as done", async () => {
    for (const answers of [{ "/info": { retcode: 0, data: { is_sign: true } } }, { "/sign": { retcode: -5003, data: null } }]) {
      const { connector, account, data } = await setup(answers);
      await connector.turnOn(pack, account, "hoyolab-check-in");
      await connector.run(pack, account, "hoyolab-check-in");
      expect(data().counts["check-in"]).toBe(1);
    }
  });
  it("stops and hands over when HoYoLAB wants a person", async () => {
    for (const answers of [{ "/sign": { retcode: 0, data: { gt_result: { is_risk: true } } } }, { "/sign": { retcode: 1034 } }, { "/info": { retcode: -100 } }]) {
      const { store, connector, account, asked, data } = await setup(answers);
      await connector.turnOn(pack, account, "hoyolab-check-in");
      await expect(connector.run(pack, account, "hoyolab-check-in")).rejects.toBeInstanceOf(NeedsPerson);
      const n = asked.length;
      await connector.tick(Date.now() + 30 * 86_400_000);
      expect(asked).toHaveLength(n);
      expect(data()?.checks["check-in"]).toBeUndefined();
      expect(store.state.connections[`${id}/hoyolab-check-in`]!.on).toBe(true);
    }
  });
  it("shares one login, and erases it with the last connection", async () => {
    const { connector, account, log } = await setup();
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.turnOn(pack, account, "hoyolab-check-in");
    await connector.turnOff(pack, account, "hoyolab-notes");
    // What came in was tried under a name of its own, which is gone again at once.
    expect(log.splice(0)).toEqual([`erase ${id}_hoyolab`, `open ${id}_hoyolab`, "close", `forget ${id}_hoyolab-new`]);
    await connector.turnOff(pack, account, "hoyolab-check-in");
    expect(log).toEqual([`forget ${id}_hoyolab`, `erase ${id}_hoyolab`]);
  });
  it("doesn't take a dead login for a sign-in", async () => {
    const dead = { retcode: -100 };
    const { connector, account, store, log, asked } = await setup({ getUserGameRolesByCookie: [dead] }, ["waiting", "same", "same", "waiting", "new"]);
    await connector.turnOn(pack, account, "hoyolab-check-in");
    // Too old, then fine, and then whose account it is.
    expect(asked.map((a) => a.url.includes("getUserGameRolesByCookie"))).toEqual([true, true, true]);
    expect(log.filter((l) => !l.startsWith("forget")).at(-1)).toBe("close");
    expect(store.state.connections[`${id}/hoyolab-check-in`]!.on).toBe(true);
  });
  it("stays off when the window is closed first", async () => {
    const { connector, account, store } = await setup({}, ["waiting", "closed"]);
    await expect(connector.turnOn(pack, account, "hoyolab-check-in")).rejects.toThrow("closed before");
    expect(store.state.connections).toEqual({});
  });
  it("offers to sign in again when a login has died, and then carries on", async () => {
    const { connector, account, data } = await setup({ "/info": [{ retcode: -100 }] });
    await connector.turnOn(pack, account, "hoyolab-check-in");
    await connector.tick();
    expect(connector.trouble.get(`${id}/hoyolab-check-in`)).toMatchObject({ signIn: true });
    await connector.openSite(pack, account, "hoyolab-check-in");
    expect(connector.trouble.size).toBe(0);
    expect(data().counts["check-in"]).toBe(1);
  });
  it("switches Real-Time Notes on when they are off", async () => {
    const { connector, account, asked, data } = await setup({ dailyNote: [{ retcode: 10102 }] });
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.run(pack, account, "hoyolab-notes");
    expect(JSON.parse(asked.find((a) => a.url.includes("changeDataSwitch"))!.body!)).toEqual({ switch_id: 3, is_public: true, game_id: 2 });
    expect(data().stamina.resin!.value).toBe(124);
  });
  it("finds the right server by itself when there is only one account", async () => {
    const { connector, account, store, data } = await setup({ getUserGameRolesByCookie: { retcode: 0, data: { list: [{ game_uid: "8", region: "os_asia", game_biz: "hk4e_global" }] } } });
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.run(pack, account, "hoyolab-notes");
    expect(store.state.accounts[0]!.server).toBe("asia");
    expect(data().stamina.resin!.value).toBe(124);
  });
  it("only ever asks websites on its own list", async () => {
    const { connector, account, asked } = await setup();
    for (const c of pack.connections.filter((c) => modules.some((m) => m.id === c.id))) {
      await connector.turnOn(pack, account, c.id);
      await (connector.kind(c.id).trail ? connector.readTrail(pack, account, c.id) : connector.run(pack, account, c.id));
    }
    // Redeeming brings the list of codes along, which has a website of its own.
    const allowed = [...modules, ...codes].flatMap((m) => [...(m.login?.hosts ?? []), ...(m.login?.open ?? []), ...(m.open ?? [])]);
    for (const a of asked) expect(allowed).toContain(new URL(a.url).host);
    // The pull history needs no login, so it must never be sent one.
    for (const m of modules) for (const h of [...(m.login?.open ?? []), ...(m.login ? [] : m.open!)]) for (const x of modules) expect(x.login?.hosts ?? []).not.toContain(h);
    expect(pack.connections.every((c) => all.some((m) => m.id === c.id))).toBe(true);
  });
  it("reads the whole wish history once, and only what is new after that", async () => {
    made = 45;
    const { connector, account, asked, data, store } = await setup();
    await connector.turnOn(pack, account, "genshin-history");
    await connector.readTrail(pack, account, "genshin-history");
    const log = () => asked.filter((a) => a.url.includes("getGachaLog"));
    expect(new URL(log()[0]!.url).searchParams.get("authkey")).toBe("made+up");
    expect(log()).toHaveLength(6); // Three pages, and one empty look at each of the other three banners.
    expect(data().pulls.character).toHaveLength(45);
    expect(data().pulls.character![0]).toEqual(["1001", Date.UTC(2026, 11, 20, 11), "Filler", 3]);
    expect(data().counters["character/five"]).toBe(15);
    expect(data().guaranteed["character/five"]).toBe(true);
    expect(data().counters["weapon/five"]).toBeUndefined();
    const banner = () => contentOf(store.state, pack, store.state.accounts[0]!, Date.now()).pulls!.banners[0]!;
    expect(banner()).toMatchObject({ since: 15, sure: true, kept: 45, last: [{ name: "Qiqi", pulls: 20, won: false }, { name: "New Star", pulls: 10, won: true, least: true }] });
    made = 48;
    asked.length = 0;
    await connector.readTrail(pack, account, "genshin-history");
    expect(log()).toHaveLength(4);
    expect(data().pulls.character).toHaveLength(48);
    expect(data().counters["character/five"]).toBe(18);
  });
  it("asks before the wish history replaces a typed counter", async () => {
    made = 45;
    const { connector, account, data, store } = await setup();
    const key = "character/five";
    await store.do({ do: "setCounter", accountId: id, key, pulls: 40 });
    await connector.turnOn(pack, account, "genshin-history");
    await connector.readTrail(pack, account, "genshin-history");
    expect([data().counters[key], data().countPending[key]]).toEqual([40, { since: 15, sure: true }]);
    await store.do({ do: "settleCounter", accountId: id, key, take: "import" });
    expect([data().counters[key], data().guaranteed[key], data().countPending]).toEqual([15, true, {}]);
    // It came from the history, so the next import may move it.
    made = 46;
    await connector.readTrail(pack, account, "genshin-history");
    expect(data().counters[key]).toBe(16);
  });
  it("keeps the stronger login apart, but the window shared", async () => {
    const { connector, account, log } = await setup();
    await connector.turnOn(pack, account, "hoyolab-notes");
    await connector.turnOn(pack, account, "hoyolab-redeem");
    log.length = 0;
    await connector.turnOff(pack, account, "hoyolab-redeem");
    expect(log).toEqual([`forget ${id}_hoyolab-codes`]);
  });
  it("erases the login of a connection that no longer exists", async () => {
    const { connector, account, store, log } = await setup();
    await connector.turnOn(pack, account, "hoyolab-notes");
    store.state.connections[`${id}/hoyolab-wishes`] = { on: true, warningAcceptedAt: 1 };
    log.length = 0;
    await connector.tick();
    expect(log).toEqual([`forget ${id}_hoyolab-account`]);
    expect(Object.keys(store.state.connections)).toEqual([`${id}/hoyolab-notes`]);
  });
  it("fills in characters, areas, events and challenges", async () => {
    const { connector, account, store } = await setup();
    await store.do({ do: "addOwned", accountId: id, owned: { id: "t", name: "By Hand", rarity: 4, level: 20, rank: 0 } }, { do: "setArea", accountId: id, name: "done place", share: 0.5 });
    await connector.turnOn(pack, account, "hoyolab-account");
    await connector.run(pack, account, "hoyolab-account");
    const c = contentOf(store.state, pack, store.state.accounts[0]!, Date.now());
    expect(c.roster!.people.map((p) => p.name)).toEqual(["New Star", "By Hand"]);
    expect(c.roster!.people[0]).toMatchObject({ rank: "C2", kind: "Pyro, Polearm", sets: ["2 of Fine Set"], skills: [{ name: "Poke", level: 9 }], gear: { name: "Long Spear" } });
    expect(c.roster!.people[0]!.pieces[0]).toMatchObject({ main: "ATK 311", subs: ["CRIT Rate 10.5%"] });
    // A typed area stays as typed.
    expect(c.backlog!.areas).toMatchObject([{ name: "done place", share: 0.5, typed: true }, { name: "Big place", share: 0.905, note: "Least explored: Small place, 40%" }]);
    expect(c.backlog).toMatchObject({ pulls: 2, events: [{ name: "Fair", worth: "420 Primogems" }] });
    expect(c.challenges!.find((x) => x.name === "Abyss")).toMatchObject({ done: 33, of: 36 });
    expect(c.pulls!.running).toMatchObject([{ prizes: [{ name: "New Star" }] }]);
  });
  it("works out what a goal still needs, as soon as the goal changes", async () => {
    const { connector, account, asked, store } = await setup({ "sync/avatar/list": [{ retcode: -502002 }] });
    const goal = { id: "10", name: "New Star", level: 90, gear: 80, skills: 9 };
    await connector.turnOn(pack, account, "hoyolab-plan");
    asked.length = 0;
    await connector.tick();
    expect(asked).toHaveLength(0); // No goal, nothing to ask.
    await store.do({ do: "setGoal", accountId: id, goal });
    await connector.tick();
    // The calculator's own switch was off, so it was turned on once.
    expect(asked.filter((a) => a.url.includes("avatar/auth"))).toHaveLength(1);
    const sent = JSON.parse(asked.at(-1)!.body!).items[0];
    expect(sent).toMatchObject({ avatar_id: 10, avatar_level_current: 80, avatar_level_target: 90, skill_list: [{ id: 5, level_current: 6, level_target: 9 }], weapon: { level_target: 90 } });
    const show = (day: number) => contentOf(store.state, pack, store.state.accounts[0]!, Date.UTC(2026, 11, day, 12)).planner!;
    // The 28th is a Monday, the 29th a Tuesday.
    expect(show(28).groups).toMatchObject([{ today: true, items: [{ name: "Old Book", left: 12, note: "Quiet Hall", who: [{ name: "New Star" }] }] }]);
    expect(show(29).groups).toMatchObject([{ today: false, items: [{ note: "Quiet Hall, Mon, Thu, Sun", who: [{ name: "New Star" }], on: expect.arrayContaining([0, 1, 4]) }] }]);
    const n = asked.length;
    await connector.tick();
    expect(asked).toHaveLength(n);
  });
  it("reads weekdays whichever way they are counted", () => {
    for (const raw of [["1", "4", "7"], [1, 4, 0], [0, 3, 6]]) expect([...weekdays(raw)!].sort()).toEqual([0, 1, 4]);
    expect(weekdays([1, 2, 3, 4, 5, 6, 7])).toBeUndefined();
  });
  it("starts switched off", () => {
    expect(act(newState(), { do: "addPack", pack }, 0).connections).toEqual({});
  });
});

const file = {
  format: "GOOD", version: 3,
  characters: [{ key: "NewStar", level: 90, constellation: 1, ascension: 6, talent: { auto: 1, skill: 9, burst: 10 } }],
  artifacts: [
    { setKey: "FineSet", slotKey: "sands", rarity: 5, level: 20, mainStatKey: "atk_", location: "NewStar", lock: true, substats: [{ key: "critRate_", value: 10.1 }, { key: "hp", value: 1195 }] },
    { setKey: "FineSet", slotKey: "flower", rarity: 5, level: 0, mainStatKey: "hp", location: "", lock: false, substats: [{ key: "critDMG_", value: 7.8 }] },
  ],
  weapons: [{ key: "LongSpear", level: 90, ascension: 6, refinement: 1, location: "NewStar", lock: true }],
  materials: { OldBook: 12 },
};

describe("files, the listener and public profiles", () => {
  it("fills the bag from a file, and keeps what HoYoLAB knew", async () => {
    const { connector, account, store, data } = await setup();
    await connector.turnOn(pack, account, "hoyolab-account");
    await connector.run(pack, account, "hoyolab-account");
    await expect(connector.readFile(pack, account, "good-file", JSON.stringify(file))).rejects.toThrow("switched off");
    await connector.turnOn(pack, account, "good-file");
    await connector.readFile(pack, account, "good-file", JSON.stringify(file));
    // Same character, newer constellation, but the element still comes from HoYoLAB.
    expect(data().about.owned).toMatchObject([{ id: "10", name: "New Star", rank: 1, element: "Pyro", rarity: 5, gear: { name: "Long Spear" } }]);
    const bag = contentOf(store.state, pack, store.state.accounts[0]!, Date.now()).bag!;
    expect(bag.items.map((i) => [i.main, i.who, i.score, i.left])).toEqual([["ATK%", "New Star", "37%", undefined], ["HP", undefined, "14%", "5 upgrades to go"]]);
    expect([bag.weapons, bag.things]).toMatchObject([[{ name: "Long Spear" }], [{ name: "Old Book", count: 12 }]]);
    await expect(connector.readFile(pack, account, "good-file", "{}")).rejects.toThrow("isn't a GOOD file");
  });
  it("goes on listening and takes over what it hears, and always stops the helper", async () => {
    allowed = "no";
    const { connector, account, data, log, store } = await setup();
    await connector.turnOn(pack, account, "traffic");
    // Turning it on asks Windows once.
    expect(log.splice(0)).toEqual(["allow true"]);
    const told: string[] = [];
    store.subscribe(() => { if (connector.hearing && told.at(-1) !== connector.hearing) told.push(connector.hearing); });
    const at = Date.now() - 1000;
    const live = { who: { uid: "700000001", name: "Himeros", level: 60 }, primogems: 3200, resin: 41, intertwined: 9, acquaint: null, wishes: [], trips: [Math.round(at / 1000) + 3600] };
    const wish = { at, banner: 301, got: [["Filler", 3], ["New Star", 5], ["Filler", 3]] };
    helper.push(
      { state: "preparing", text: "", files: 0 }, { state: "listening", text: "", files: 0 }, { state: "on", text: "", files: 1, file, live },
      { state: "on", text: "", files: 1, live: { ...live, primogems: 2720, wishes: [wish] } }, { state: "on", text: "", files: 1, live: { ...live, primogems: 2720, wishes: [wish] } },
    );
    expect(await connector.listen(pack, account, "traffic")).toBe(true);
    expect(told.some((t) => t.includes("written down as you play"))).toBe(true);
    expect(data().about.bag!.pieces).toHaveLength(2);
    expect(store.state.accounts[0]).toMatchObject({ uid: "700000001", name: "Himeros", level: 60 });
    expect(data().pulls.character).toHaveLength(3);
    expect(data().counters["character/five"]).toBe(1);
    expect([data().wallet, data().stamina.resin!.value]).toEqual([{ primogems: 2720, intertwined: 9 }, 41]);
    expect(data().heard!.at).toBeGreaterThan(at);
    // What the listener itself has to say wins over the usual words.
    helper.push({ state: "listening", text: "The login was missed.", files: 0 });
    await connector.listen(pack, account, "traffic");
    expect(told.at(-1)).toBe("The login was missed.");
    helper.push({ state: "failed", text: "No.", files: 0 });
    await expect(connector.listen(pack, account, "traffic")).rejects.toThrow("No.");
    expect(await connector.listen(pack, account, "traffic")).toBe(false);
    expect(log.splice(0)).toEqual(["start traffic", "stop", "start traffic", "stop", "start traffic", "stop", "start traffic", "stop"]);
    // Turned off, Windows takes the permission back.
    await connector.turnOff(pack, account, "traffic");
    expect(log).toEqual(["allow false"]);
  });
  it("starts to listen by itself when the game opens, and only then", async () => {
    allowed = "no";
    const { connector, account, log } = await setup();
    const title = pack.windowTitles[0]!;
    await connector.opened([]);
    await connector.opened([title]);
    expect(log).toEqual([]);
    await connector.turnOn(pack, account, "traffic");
    log.length = 0;
    // The game was there already, so its sign-in is over.
    await connector.opened([title]);
    expect(log).toEqual([]);
    await connector.opened([]);
    await connector.opened([title]);
    expect(log.splice(0)).toEqual(["start traffic quietly", "stop"]);
    // Without the permission Windows would have to ask over the game, so nothing starts.
    allowed = "old";
    await connector.opened([]);
    await connector.opened([title]);
    expect(log).toEqual([]);
  });
  it("reads the history again after a wish, soon and an hour later, and says how listening went without saying who plays", async () => {
    const { store, connector, account, log, data } = await setup();
    await store.do({ do: "connect", accountId: id, connectionId: "traffic", warningAccepted: true }, { do: "connect", accountId: id, connectionId: "genshin-history", warningAccepted: true });
    const at = Date.now(), notes = { signedIn: true, bag: 900, characters: 60, spent: 10, pulls: 0, missed: 10, messages: ["24736: 4=223 9=700000001"], after: { things: 3, own: 2, packed: 0, unread: 1, talks: 1, strange: 7, dust: 28, kinds: "21789x3 24736x1" } };
    const path = { way: "whole", packets: 900, understood: 800, holes: 0, biggest: 9000, notes };
    await connector.tick(at - 2 * 3_600_000);
    await connector.tick(at - 50 * 60_000);
    log.length = 0;
    // The wish itself wasn't understood, but the fates are gone.
    helper.push({ state: "on", text: "", files: 0, live: { who: { uid: "700000001", name: "Aether" }, wished: at }, path });
    await connector.listen(pack, account, "traffic");
    const looks = () => log.filter((x) => x.startsWith("look ")).length;
    await connector.tick(at + 60_000);
    expect(looks()).toBe(0);
    await connector.tick(at + 3 * 60_000);
    expect(looks()).toBe(1);
    expect(data().pulls.character!.length).toBe(made);
    await connector.tick(at + 30 * 60_000);
    expect(looks()).toBe(1);
    await connector.tick(at + 66 * 60_000);
    await connector.tick(at + 200 * 60_000);
    expect(looks()).toBe(2);
    const said = connector.report(pack)!;
    expect(said).toContain("missed 10");
    expect(said).toContain("24736: 4=223");
    expect(said).toContain("the bag changed 3 times");
    expect(said).toContain("21789x3 24736x1");
    expect(said).not.toMatch(/700000001|Aether|authkey|https/);
  });

  it("keeps the history up to date by itself, whether or not anything listens", async () => {
    [made, trail] = [45, link("first")];
    const { store, connector, asked, data } = await setup();
    await store.do({ do: "connect", accountId: id, connectionId: "genshin-history", warningAccepted: true });
    const t = Date.now(), min = 60_000, reads = () => { const n = asked.filter((a) => a.url.includes("getGachaLog")).length; asked.length = 0; return n > 0; };
    // When LODEST4R opens, and once more an hour later.
    await connector.tick(t);
    expect([reads(), data().pulls.character!.length, connector.past(pack).link]).toEqual([true, 45, "good"]);
    await connector.tick(t + 5 * min);
    expect(reads()).toBe(false);
    made = 46;
    await connector.tick(t + 66 * min);
    expect([reads(), data().pulls.character!.length]).toEqual([true, 46]);
    // While the game runs, with the same link: now and then, not all the time.
    await connector.opened([pack.windowTitles[0]!]);
    await connector.tick(t + 1 * min);
    expect(reads()).toBe(false);
    made = 47;
    await connector.tick(t + 80 * min);
    expect([reads(), data().pulls.character!.length]).toEqual([true, 47]);
    // The person opens the history in the game: a new link, read at the next look.
    trail = `${link("second")}\n${link("first")}`;
    made = 48;
    await connector.tick(t + 83 * min);
    expect([reads(), data().pulls.character!.length]).toEqual([true, 48]);
    // The game is closed.
    made = 49;
    await connector.opened([]);
    await new Promise((r) => setTimeout(r, 50));
    expect([reads(), data().pulls.character!.length]).toEqual([true, 49]);
    [made, trail] = [45, link("made+up")];
  });
  it("asks a link that has run out only once, and says what to do", async () => {
    trail = link("old");
    const { store, connector, asked, data } = await setup();
    await store.do({ do: "connect", accountId: id, connectionId: "genshin-history", warningAccepted: true });
    const t = Date.now(), min = 60_000, asks = () => { const n = asked.filter((a) => a.url.includes("getGachaLog")).length; asked.length = 0; return n; };
    await connector.opened([pack.windowTitles[0]!]);
    await connector.tick(t);
    expect([asks(), connector.past(pack).link]).toEqual([1, "over"]);
    for (const m of [3, 12, 30, 66, 90]) await connector.tick(t + m * min);
    expect(asks()).toBe(0);
    trail = link("made+up");
    await connector.tick(t + 93 * min);
    expect([asks() > 0, connector.past(pack).link, data().pulls.character!.length]).toEqual([true, "good", made]);
  });
  it("counts a wish once, whether it is heard first or read first", async () => {
    made = 45;
    const { store, connector, account, data } = await setup();
    await store.do({ do: "connect", accountId: id, connectionId: "traffic", warningAccepted: true }, { do: "connect", accountId: id, connectionId: "genshin-history", warningAccepted: true });
    await connector.readTrail(pack, account, "genshin-history");
    const at = Date.UTC(2026, 11, 20, 11), before = data().counters["character/five"];
    // The listener tells late about what the history has already.
    helper.push({ state: "on", text: "", files: 0, live: { who: { uid: "700000001" }, wishes: [{ at: at + 5000, banner: 301, got: [["Filler", 3]] }], wished: at + 5000 } });
    await connector.listen(pack, account, "traffic");
    expect([data().pulls.character!.length, data().counters["character/five"]]).toEqual([45, before]);
    // One that is new is heard first and read later.
    made = 46;
    helper.push({ state: "on", text: "", files: 0, live: { who: { uid: "700000001" }, wishes: [{ at: at + 5000, banner: 301, got: [["Filler", 3]] }, { at: at + 9000, banner: 301, got: [["Filler", 3]] }], wished: at + 9000 } });
    await connector.listen(pack, account, "traffic");
    await connector.readTrail(pack, account, "genshin-history");
    expect(data().pulls.character!.length).toBe(46);
    made = 45;
  });

  it("never writes one account's numbers into another", async () => {
    allowed = "yes";
    const { connector, account, store } = await setup();
    await store.do({ do: "editAccount", accountId: account.id, name: account.name, server: account.server, uid: "700000009" });
    await connector.turnOn(pack, account, "traffic");
    helper.push({ state: "on", text: "", files: 1, file, live: { who: { uid: "700000001" }, primogems: 5 } });
    await connector.listen(pack, account, "traffic");
    expect(store.state.data[id]).toBeUndefined();
    // Nothing is lost: it waits until the person says whose it is.
    expect(connector.question).toMatchObject({ uid: "700000001" });
    await connector.settle(account.id);
    expect(connector.question).toBeNull();
    expect(store.state.accounts[0]).toMatchObject({ uid: "700000009", heardAs: "700000001" });
    expect([store.state.data[id]!.wallet, store.state.data[id]!.about.bag!.pieces.length]).toEqual([{ primogems: 5 }, 2]);
    // Said once is enough.
    helper.push({ state: "on", text: "", files: 1, live: { who: { uid: "700000001" }, primogems: 6 } });
    await connector.listen(pack, account, "traffic");
    expect([connector.question, store.state.data[id]!.wallet]).toEqual([null, { primogems: 6 }]);
    // With an account of that number there, it goes to that one.
    await store.do({ do: "addAccount", account: { id: "second", packId: pack.id, name: "Second", server: "europe", uid: "700000001" } }, { do: "useAccount", packId: pack.id, accountId: account.id });
    await connector.turnOn(pack, store.state.accounts[1]!, "traffic");
    helper.push({ state: "on", text: "", files: 1, file, live: { who: { uid: "700000001" }, primogems: 5 } });
    await connector.listen(pack, account, "traffic");
    expect(store.state.data.second!.wallet).toEqual({ primogems: 5 });
    expect(store.state.data[id]!.wallet).toEqual({ primogems: 6 });
    // It isn't said who plays, and there are two: only the person can tell. Here it is somebody new.
    helper.push({ state: "listening", text: "", files: 0, live: { who: { uid: null, name: "Third", level: 7 }, primogems: 8 } });
    await connector.listen(pack, account, "traffic");
    expect(connector.question).toMatchObject({ name: "Third" });
    await connector.settle(null);
    expect(store.state.accounts[2]).toMatchObject({ name: "Third", level: 7 });
    expect(store.state.data[store.state.accounts[2]!.id]!.wallet).toEqual({ primogems: 8 });
  });
  it("saves to the only account when the game doesn't say who plays, and goes on after a list it can't read", async () => {
    allowed = "yes";
    const { connector, account, store } = await setup();
    await store.do({ do: "editAccount", accountId: account.id, name: account.name, server: account.server, uid: "700000009" });
    await connector.turnOn(pack, account, "traffic");
    helper.push({ state: "on", text: "", files: 1, file: {}, live: { who: { uid: null }, primogems: 5 } }, { state: "on", text: "", files: 1, live: { who: { uid: null }, primogems: 4 } });
    expect(await connector.listen(pack, account, "traffic")).toBe(true);
    expect([connector.question, store.state.accounts[0]!.uid, store.state.data[id]!.wallet]).toEqual([null, "700000009", { primogems: 4 }]);
    expect(connector.trouble.get(`${id}/traffic`)!.text).toContain("couldn't be saved");
  });
  it("asks Windows again after an update, once and never in front of a game", async () => {
    allowed = "yes";
    const { connector, account, log } = await setup();
    await connector.turnOn(pack, account, "traffic");
    expect(log.splice(0)).toEqual([]);
    allowed = "old";
    await connector.opened([pack.windowTitles[0]!]);
    await connector.prepare();
    expect(log).toEqual([]);
    await connector.opened([]);
    await connector.prepare();
    await connector.prepare();
    expect(log).toEqual(["allow true"]);
  });
  it("signs in anew when the website still looks signed in but this part has run out", async () => {
    const dead = { retcode: -100, message: "Please login" };
    const { connector, account, log } = await setup({ genAuthKey: [dead, { retcode: 0, data: { authkey: "fresh" } }] });
    await connector.turnOn(pack, account, "hoyolab-redeem");
    // The old sign-in is erased, so the page really asks again.
    expect(log).toEqual([`erase ${id}_hoyolab`, `open ${id}_hoyolab`, "close", `erase ${id}_hoyolab`, `open ${id}_hoyolab`, "close", `forget ${id}_hoyolab-new`]);
  });
  it("reads a public profile without removing anyone else", async () => {
    const shown = [{
      avatarId: 10, propMap: { 4001: { val: "80" } }, talentIdList: [1, 2], skillLevelMap: { 5: 6 },
      equipList: [{ reliquary: { level: 21 }, flat: { nameTextMapHash: "3", rankLevel: 5, equipType: "EQUIP_DRESS", setId: 7, reliquaryMainstat: { mainPropId: "FIGHT_PROP_CRITICAL", statValue: 31.1 }, reliquarySubstats: [{ appendPropId: "FIGHT_PROP_HP", statValue: 299 }] } }],
    }];
    const who = { 10: { Element: "Ice", SkillOrder: [5], NameTextMapHash: 1, QualityType: "QUALITY_ORANGE", WeaponType: "WEAPON_BOW" } };
    expect(readShown(shown, who, { 1: "New Star", 2: "Fine Set" }, { 7: { Name: "2" } })).toMatchObject([{ name: "New Star", element: "Cryo", rank: 2, level: 80, pieces: [{ level: 20, set: "Fine Set", main: ["CRIT Rate", "31.1%"], subs: [["HP", "299", 0]] }] }]);
    const { connector, account, asked } = await setup();
    await connector.turnOn(pack, account, "enka-profile");
    await expect(connector.run(pack, account, "enka-profile")).rejects.toThrow("UID");
    expect(asked).toEqual([]);
  });
});
