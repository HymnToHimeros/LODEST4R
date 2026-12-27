import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { staminaNow } from "../app/core/calc";
import { NeedsPerson, type Ask } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import { act, newState } from "../app/core/state";
import type { GamePack } from "../app/core/types";
import { Connector } from "../app/ui/connections";
import modules from "../connections/hoyolab";
import { read } from "../connections/hoyolab/genshin";
import { md5 } from "../connections/hoyolab/md5";
import { login, stamp } from "../connections/hoyolab/site";

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const id = "genshin-main";
const notes = {
  current_resin: 124, max_resin: 200, resin_recovery_time: String(76 * 480 - 180), finished_task_num: 4, total_task_num: 4,
  is_extra_task_reward_received: true, remain_resin_discount_num: 1, resin_discount_num_limit: 3,
};

/** A pretend Windows side and a pretend HoYoLAB. Every answer here is made up. */
async function setup(answers: Record<string, unknown> = {}) {
  const asked: Ask[] = [];
  const log: string[] = [];
  let text: string | null = null;
  const host: Host = {
    load: async () => ({ text, previous: null }),
    save: async (t) => { text = t; return true; },
    onOtherSave: () => {}, setTitles: async () => {}, setHotkeys: async () => {},
    signIn: async (key) => void log.push(`in ${key}`),
    forgetLogin: async (key) => void log.push(`forget ${key}`),
    ask: async (_key, a) => {
      asked.push(a);
      const name = ["getUserGameRolesByCookie", "dailyNote", "/info", "/sign"].find((n) => a.url.includes(n))!;
      const fine: Record<string, unknown> = {
        getUserGameRolesByCookie: { retcode: 0, data: { list: [{ game_uid: "800000001", region: "os_asia" }, { game_uid: "700000001", region: "os_euro" }] } },
        dailyNote: { retcode: 0, data: notes },
        "/info": { retcode: 0, data: { is_sign: false } },
        "/sign": { retcode: 0, data: {} },
      };
      return JSON.stringify(answers[name] ?? fine[name]);
    },
  };
  const store = new Store(host);
  await store.start();
  await store.do({ do: "addPack", pack, server: "europe" });
  const connector = new Connector(store, host, (x) => modules.find((m) => m.id === x));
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
    await connector.tick();
    expect(asked[1]!.url).toContain("role_id=700000001&server=os_euro");
    expect(data().stamina.resin).toMatchObject({ value: 124, source: "imported" });
    expect(data().counts).toEqual({ commissions: 1, bosses: 2 });
    // Not again before its time.
    await connector.tick();
    expect(asked).toHaveLength(2);
    await connector.tick(Date.now() + 11 * 60_000);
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
    expect(log).toEqual([`in ${id}_hoyolab`]);
    await connector.turnOff(pack, account, "hoyolab-check-in");
    expect(log).toEqual([`in ${id}_hoyolab`, `forget ${id}_hoyolab`]);
  });
  it("only ever asks websites on its own list", async () => {
    const { connector, account, asked } = await setup();
    for (const c of pack.connections) {
      await connector.turnOn(pack, account, c.id);
      await connector.run(pack, account, c.id);
    }
    for (const a of asked) expect(login.hosts).toContain(new URL(a.url).host);
    expect(pack.connections.every((c) => modules.some((m) => m.id === c.id))).toBe(true);
  });
  it("starts switched off", () => {
    expect(act(newState(), { do: "addPack", pack }, 0).connections).toEqual({});
  });
});
