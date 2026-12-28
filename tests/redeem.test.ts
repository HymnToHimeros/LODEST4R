import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Ask } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import type { GamePack } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import { actionsFor, contentOf } from "../app/ui/content";
import lists from "../connections/codes";
import hoyolab from "../connections/hoyolab";
import { meaning } from "../connections/hoyolab/redeem";

const load = (id: string) => JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as GamePack;
const GAMES: Game[] = [["genshin", "hk4e_global", "os_euro", "GET"], ["star-rail", "hkrpg_global", "prod_official_eur", "POST"], ["zenless", "nap_global", "prod_gf_eu", "POST"]];
type Game = string[];

/** A pretend gift website. `answers` says what each code gets, in order. */
async function gifts(game: Game, known: string[], answers: Record<string, (number | { retcode: number; message?: string; data?: unknown })[]> = {}) {
  const pack = load(game[0]!);
  const sent: { ask: Ask; code: string; uid: string; region: string }[] = [], waits: number[] = [];
  const list = [...known];
  const host = {
    load: async () => ({ text: null, previous: null }), save: async () => true, onOtherSave: () => {}, openLogin: async () => {}, lookLogin: async () => "new", closeLogin: async () => {}, forgetLogin: async () => {}, forgetBrowser: async () => {},
    askOpen: async () => JSON.stringify(list.map((code) => ({ code, rewards: ["Coins x100"] }))),
    ask: async (_: string, a: Ask) => {
      if (a.url.includes("getUserGameRoles")) return JSON.stringify({ retcode: 0, data: { list: [{ game_uid: "700000001", region: game[2], game_biz: game[1] }] } });
      // Tried once when signing in, to see whether the account part still lives.
      if (a.url.includes("genAuthKey")) return JSON.stringify({ retcode: 0, data: { authkey: "x" } });
      const x = a.body ? JSON.parse(a.body) as Record<string, string> : Object.fromEntries(new URL(a.url).searchParams);
      sent.push({ ask: a, code: x.cdkey!, uid: x.uid!, region: x.region! });
      const next = answers[x.cdkey!]?.shift() ?? 0;
      return JSON.stringify(typeof next === "number" ? { retcode: next, message: "" } : next);
    },
  } as unknown as Host;
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "europe" });
  const all = [...hoyolab, ...lists];
  const connector = new Connector(store, host, (x) => all.find((m) => m.id === x), async (ms) => void waits.push(ms));
  const account = store.state.accounts[0]!, id = pack.codes!.auto!;
  return { pack, store, connector, account, id, sent, waits, list, codes: () => contentOf(store.state, pack, account, Date.now()).codes!, on: () => connector.turnOn(pack, account, id), run: () => connector.run(pack, account, id) };
}

describe("gift codes that redeem themselves", () => {
  it.each(GAMES)("does it in %s, for the right account, slowly, and only once", async (...game) => {
    const t = await gifts(game, ["ONE", "TWO", "OLD", "MINE"], { TWO: [-2017], OLD: [-2001] });
    await t.on();
    // The list it lives from came along.
    expect(t.store.state.connections[`${t.account.id}/${lists.find((l) => l.id.startsWith(game[0]!))!.id}`] ?? t.codes().open.length).toBeTruthy();
    await t.run();
    expect(t.sent.map((s) => s.code)).toEqual(["ONE", "TWO", "OLD", "MINE"]);
    expect(t.sent.every((s) => s.uid === "700000001" && s.region === game[2] && s.ask.method === game[3])).toBe(true);
    expect(t.waits.filter((w) => w >= 6000)).toHaveLength(3);
    expect(t.codes().open).toEqual([]);
    expect(t.codes().used.find((c) => c.code === "OLD")!.note).toBe("It has run out");
    expect(t.store.notice).toContain("2 codes were redeemed");
    await t.run();
    expect(t.sent).toHaveLength(4);
    // A new code starts it by itself, long before its time.
    t.list.push("FRESH");
    await t.connector.run(t.pack, t.account, `${game[0]}-codes`);
    await t.connector.tick();
    expect(t.sent.at(-1)!.code).toBe("FRESH");
  });
  it("leaves alone what the person used or typed in as used, and takes typed codes too", async () => {
    const t = await gifts(GAMES[0]!, ["ONE", "TWO"]);
    const act = actionsFor(t.store, t.pack, t.account.id);
    act.own!("codes", "ONE", 1);
    act.keep!("codes", { name: "typed1" });
    await t.on();
    await t.run();
    expect(t.sent.map((s) => s.code).sort()).toEqual(["TWO", "TYPED1"]);
  });
  it("keeps what it did when the login runs out halfway, and goes on afterwards", async () => {
    const t = await gifts(GAMES[0]!, ["ONE", "TWO", "THREE"], { TWO: [-1071] });
    await t.on();
    await expect(t.run()).rejects.toThrow("Sign in again");
    expect(t.codes().used.map((c) => c.code)).toEqual(["ONE"]);
    expect(t.connector.trouble.get(`${t.account.id}/${t.id}`)!.signIn).toBe(true);
    await t.connector.tick();
    expect(t.sent).toHaveLength(2);
    await t.run();
    expect(t.sent.map((s) => s.code)).toEqual(["ONE", "TWO", "TWO", "THREE"]);
  });
  it("rests when the website is busy, and never loses a code", async () => {
    const t = await gifts(GAMES[1]!, ["ONE", "TWO"], { ONE: [-2016, -2016] });
    await t.on();
    await t.run();
    expect(t.sent.map((s) => s.code)).toEqual(["ONE", "ONE"]);
    expect(t.codes().open).toHaveLength(2);
  });
  it("tries a code that didn't fit yet again only the next day, and an unknown answer holds up nothing", async () => {
    const t = await gifts(GAMES[2]!, ["LOW", "ODD", "TWO"], { LOW: [-2021], ODD: [-9999] });
    await t.on();
    await expect(t.run()).rejects.toThrow("-9999");
    await t.run();
    expect(t.sent.map((s) => s.code)).toEqual(["LOW", "ODD", "TWO"]);
    expect(t.codes().open.map((c) => c.code)).toEqual(["LOW", "ODD"]);
  });
  it("stops at a human check", async () => {
    const t = await gifts(GAMES[1]!, ["ONE", "TWO"], { ONE: [{ retcode: 0, data: { gt_result: { is_risk: true } } }] });
    await t.on();
    await expect(t.run()).rejects.toThrow("human");
    expect(t.codes().open).toHaveLength(2);
  });
  it("asks nobody anything without a new code", async () => {
    const t = await gifts(GAMES[0]!, []);
    await t.on();
    await t.run();
    expect(t.sent).toEqual([]);
  });
  it("knows a code for another region from one that was used", () => {
    expect(meaning(-2018, "Your current region is not eligible")!.how).toBe("never");
    expect(meaning(-2018, "Redemption code has already been used")!.how).toBe("had");
    expect(meaning(12345)).toBeUndefined();
  });
  it("is off until somebody turns it on, and only offered where it works", async () => {
    for (const g of ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"]) expect(Boolean(load(g).codes!.auto)).toBe(GAMES.some((x) => x[0] === g));
    expect((await gifts(GAMES[0]!, ["ONE"])).codes().auto).toBe(false);
  });
});
