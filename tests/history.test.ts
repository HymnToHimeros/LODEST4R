import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Ask } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import { mergePulls } from "../app/core/calc";
import type { GamePack, PullRecord } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import modules from "../connections/hoyolab";
import { findKeys } from "../connections/hoyolab/history";
import skport from "../connections/skport";
import trails from "../connections/trails.json";
import wuthering from "../connections/wuthering";

// The pull history by the link a game leaves on this PC. All links, keys and answers are made up.

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const all = [...modules, ...skport, ...wuthering];
const link = (key: string, biz = "hk4e_global", more = "") => `https://webstatic-sea.hoyoverse.com/genshin/event/index.html?authkey_ver=1&authkey=${key}&game_biz=${biz}${more}#/log`;
const row = (id: number, more = {}) => ({ id: String(id), uid: "700000001", time: "2026-12-20 12:00:00", name: "Filler", rank_type: "3", ...more });

async function setup(game: string, server: string, found: () => string, answer: (a: Ask, q: URLSearchParams) => unknown, uid = "") {
  const pack = load(game), asked: Ask[] = [];
  const say = async (a: Ask) => { asked.push(a); return JSON.stringify(answer(a, new URL(a.url).searchParams)); };
  let text: string | null = null;
  const host = {
    load: async () => ({ text, previous: null }), save: async (t: string) => { text = t; return true; }, onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {}, setLink: async () => {}, remind: async () => {},
    lookHelper: async () => ({ state: "off", text: "", files: 0 }), askOpen: (hosts: string[], a: Ask) => { expect(hosts).toContain(new URL(a.url).host); return say(a); }, findHistory: async () => found(),
  } as unknown as Host;
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server });
  if (uid) await store.do({ do: "editAccount", accountId: `${game}-main`, name: "Main", server, uid });
  const connector = new Connector(store, host, (x) => all.find((m) => m.id === x), async () => {});
  const account = store.state.accounts[0]!, id = pack.connections.find((c) => connector.kind(c.id).trail)!.id;
  await connector.turnOn(pack, account, id);
  return { pack, store, connector, asked, account, id, read: () => connector.readTrail(pack, store.state.accounts[0]!, id), file: (t: string) => connector.readFile(pack, store.state.accounts[0]!, id, t), data: () => store.state.data[account.id]! };
}
const page = (type: string, ...rows: unknown[]) => (_: Ask, q: URLSearchParams) => ({ retcode: 0, data: { region: "os_euro", list: q.get("gacha_type") === type ? rows : [] } });

describe("the link a game leaves behind", () => {
  it("is known for every game whose connection looks for it", () => {
    for (const c of all) if (c.trail) expect(trails).toHaveProperty(c.trail);
  });
  it("is only taken if it belongs to this game", () => {
    expect(findKeys(`a ${link("one%2Bx")}\n${link("two", "hkrpg_global")}\nhttps://example.com/ ${link("one%2Bx")}`, "hk4e_global").map((q) => q.get("authkey"))).toEqual(["one+x"]);
  });
  it("is passed over when it has run out, and the next one is tried", async () => {
    const t = await setup("genshin", "asia", () => [link("old"), link("good")].join("\n"), (a, q) => (q.get("authkey") === "old" ? { retcode: -101, message: "authkey timeout" } : page("301", row(2), row(1))(a, q)));
    expect(await t.read()).toBe(2);
    // The answer says where the account is.
    expect(t.store.state.accounts[0]).toMatchObject({ server: "europe", uid: "700000001" });
    expect(await t.read()).toBe(0);
  });
  it("says what to do when every link has run out", async () => {
    const t = await setup("genshin", "europe", () => link("old"), () => ({ retcode: -100, message: "authkey error" }));
    await expect(t.read()).rejects.toThrow("has run out. It works for about a day. Open the wish history in the game");
    await expect(t.file("https://example.com/")).rejects.toThrow("no link");
  });
  it("never puts somebody else's history into this account", async () => {
    const t = await setup("genshin", "europe", () => link("good"), page("301", row(1)), "800000009");
    await expect(t.read()).rejects.toThrow("UID 700000001, not to this one (800000009)");
    expect(Object.values(t.data()?.pulls ?? {}).flat()).toEqual([]);
  });
  it("waits when it asked too fast", async () => {
    let n = 0;
    const t = await setup("star-rail", "europe", () => link("good", "hkrpg_global"), (a, q) => (n++ < 2 ? { retcode: -110, message: "visit too frequently" } : page("11", row(1))(a, q)));
    expect(await t.read()).toBe(1);
  });
  it("looks by itself once the game is closed, and says nothing if that brings nothing", async () => {
    let good = false;
    const t = await setup("genshin", "europe", () => { if (!good) throw new Error("no link"); return link("good"); }, page("301", row(1)));
    const played = async () => { await t.connector.opened([]); await t.connector.opened([t.pack.windowTitles[0]!]); await t.connector.opened([]); await new Promise((go) => setTimeout(go, 20)); };
    await played();
    expect([t.connector.trouble.size, t.asked.length]).toEqual([0, 0]);
    good = true;
    await played();
    expect(t.data().pulls.character).toHaveLength(1);
  });
});

describe("a history file from another tracker", () => {
  const four = (list: unknown[], more = {}) => JSON.stringify({ info: { version: "v4.0" }, hk4e: [{ uid: 700000001, timezone: 1, list, ...more }] });
  it("is read in the shared format, with the second character banner counted in", async () => {
    const t = await setup("genshin", "europe", () => "", () => ({}));
    await t.file(four([row(1, { gacha_type: "301" }), row(3, { gacha_type: "400", name: "New Star", rank_type: "5" }), row(2, { gacha_type: "302" })]));
    expect(t.data().pulls.character).toEqual([["1", Date.UTC(2026, 11, 20, 11), "Filler", 3], ["3", Date.UTC(2026, 11, 20, 11), "New Star", 5]]);
    expect(t.data().pulls.weapon).toHaveLength(1);
  });
  it("lifts Zenless' ranks, in the older form too", async () => {
    const t = await setup("zenless", "europe", () => "", () => ({}));
    await t.file(JSON.stringify({ info: { uid: "1500000001", region_time_zone: 1 }, list: [row(1, { gacha_type: "2", rank_type: "4" })] }));
    expect(t.data().pulls.exclusive![0]![3]).toBe(5);
  });
  it("is refused whole when it is for somebody else, says too little or isn't one", async () => {
    const t = await setup("genshin", "europe", () => "", () => ({}), "800000009");
    await expect(t.file(four([row(1, { gacha_type: "301" })]))).rejects.toThrow("UID 700000001");
    await expect(t.file(four([row(1, { gacha_type: "301", name: undefined })], { uid: 800000009 }))).rejects.toThrow("leaves out names");
    await expect(t.file("{}")).rejects.toThrow("UIGF");
    await expect(t.file("{")).rejects.toThrow("can't be read");
    expect(Object.values(t.data()?.pulls ?? {}).flat()).toEqual([]);
  });
});

describe("Endfield without a login", () => {
  const web = "https://ef-webview.gryphline.com/page/gacha_char?u8_token=key&server=3&lang=en-us";
  it("reads the history by the game's own link", async () => {
    const t = await setup("endfield", "asia", () => web, (a, q) => (a.url.includes("confirm_server") ? { status: 0 } : a.url.includes("/api/content") ? { code: 0, data: { pool: { up6_name: "New Operator" } } } : a.url.includes("weapon/pool") ? { code: 0, data: [] }
      : { code: 0, data: { list: q.get("pool_type")?.endsWith("Special") ? [{ poolId: "p", charName: "New Operator", rarity: 6, gachaTs: "1800000003000", seqId: "3" }] : [], hasMore: false } }));
    expect(await t.read()).toBe(1);
    expect(t.store.state.accounts[0]!.server).toBe("america-europe");
  });
  it("says when the link has run out", async () => {
    const t = await setup("endfield", "asia", () => web, () => ({ code: 40100, msg: "Token is invalid" }));
    await expect(t.read()).rejects.toThrow("has run out");
  });
});

describe("the same pulls under other numbers", () => {
  const list = (numbers: string, ...what: [number, string][]): PullRecord[] => what.map(([at, name], i) => [`${numbers}${i}`, at, name, 3]);
  it("count once, each as often as it was read", () => {
    const old = list("a", [1, "Before"], [5, "x"], [5, "x"], [5, "y"], [9, "z"]), read = list("b", [5, "x"], [5, "x"], [5, "x"], [5, "y"], [9, "z"], [12, "new"]);
    expect(mergePulls(old, read).map((r) => r[0])).toEqual(["a0", "b0", "b1", "b2", "b3", "b4", "b5"]);
  });
  it("leaves the next piece of the same list as it is", () => {
    const old = list("a", [5, "x"], [9, "y"], [9, "z"]);
    expect(mergePulls(old, list("b", [10, "z"], [12, "x"]))).toHaveLength(5);
    // The rest of a ten that was read halfway.
    expect(mergePulls(old, list("b", [9, "z"], [12, "x"]))).toHaveLength(5);
    expect(mergePulls(old, [...old, ...list("b", [5, "x"])])).toHaveLength(4);
  });
  it("count once even if only the newest moment is in both", () => {
    expect(mergePulls(list("a", [9, "z"]), list("b", [9, "z"], [12, "x"])).map((r) => r[0])).toEqual(["b0", "b1"]);
    const ten = Array.from({ length: 10 }, (_, i): [number, string] => [9, i % 3 ? "x" : "y"]);
    expect(mergePulls(list("a", ...ten), list("b", ...ten))).toHaveLength(10);
  });
  it("stand in the order they were made, however long their numbers are", () => {
    const old: PullRecord[] = [["900000001", 1, "a", 3], ["900000002", 2, "b", 5]], read: PullRecord[] = [["556", 9, "d", 3], ["555", 8, "c", 3]];
    expect(mergePulls(old, read).map((r) => r[2])).toEqual(["a", "b", "c", "d"]);
    // One moment goes by number.
    expect(mergePulls([], [["10", 5, "b", 3], ["9", 5, "a", 3]]).map((r) => r[2])).toEqual(["a", "b"]);
  });
});
