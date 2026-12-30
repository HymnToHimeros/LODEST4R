import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Store, type Host } from "../app/core/host";
import { forPhone, fromPhone } from "../app/core/phone";
import { backupText, readState, type Action } from "../app/core/state";
import type { GamePack } from "../app/core/types";
import { listen, type Standing } from "../app/phone/line";
import { FarStore } from "../app/phone/store";
import { Refused, type News } from "../app/ui/far";

// The page on the person's own phone: what it may know, what it may do, and that both sides stay the same.

const pack = JSON.parse(readFileSync(join(__dirname, "../games/genshin/game.json"), "utf8")) as GamePack;
const resin = pack.stamina[0]!.id;
async function pc() {
  const store = new Store({ save: async () => true } as unknown as Host);
  await store.do({ do: "addPack", pack, server: "europe" });
  const id = store.state.accounts[0]!.id;
  await store.do({ do: "typeStamina", accountId: id, staminaId: resin, value: 120 }, { do: "settings", change: { phone: true, link: true } },
    { do: "grant", grant: { id: "g", appName: "Another app", packIds: ["genshin"], scopes: ["stamina"], keyHash: "secret-print" } }, { do: "connect", accountId: id, connectionId: pack.connections[0]!.id, warningAccepted: true });
  return { store, id };
}
const now = (s: Store, id: string) => s.state.data[id]!.stamina[resin]!.value;

describe("what a phone may know", () => {
  it("is everything about the games, and nothing about who else reads along", async () => {
    const { store, id } = await pc();
    expect(store.state.grants).toHaveLength(1);
    const text = forPhone(store.state), s = readState(text)!;
    expect(s.data[id]).toEqual(store.state.data[id]);
    expect([s.grants, s.settings.link, s.settings.phone]).toEqual([[], false, false]);
    expect(text).not.toContain("secret-print");
    expect(text).not.toContain("warningAcceptedAt");
  });
  it("is nothing until it is switched on, and a backup never switches it on", async () => {
    const { store } = await pc();
    expect(new Store({} as Host).state.settings.phone).toBe(false);
    const other = new Store({ save: async () => true } as unknown as Host);
    other.restore(backupText(store.state));
    await other.do();
    expect([other.state.accounts.length, other.state.settings.phone]).toEqual([1, false]);
  });
});

describe("what a phone may do", () => {
  it("is what a person does while playing", async () => {
    const { store, id } = await pc();
    expect(await fromPhone(store, JSON.stringify([{ do: "spendStamina", accountId: id, staminaId: resin, amount: 40 }]))).toBe("");
    expect(now(store, id)).toBe(80);
  });
  it("is never a connection, a setting, another app, a game or an account, and then none of it happens", async () => {
    const { store, id } = await pc(), before = store.state;
    const spend = { do: "spendStamina", accountId: id, staminaId: resin, amount: 40 };
    const bad: unknown[] = [
      { do: "connect", accountId: id, connectionId: "x", warningAccepted: true }, { do: "disconnect", accountId: id, connectionId: "x" }, { do: "settings", change: { link: true } }, { do: "settings", change: { showLeaks: true, link: true } }, { do: "settings" },
      { do: "grant", grant: {} }, { do: "revoke", grantId: "g" }, { do: "removePack", packId: "genshin", data: "delete" }, { do: "togglePack", packId: "genshin", on: false }, { do: "removeAccount", accountId: id }, { do: "updatePack", pack }, { do: "importStamina", accountId: id, staminaId: resin, value: 1, at: 1 },
      { do: "check", accountId: "nobody", itemId: "x", count: 1 }, { do: "no such thing" },
    ];
    for (const b of bad) expect(await fromPhone(store, JSON.stringify([spend, b])), JSON.stringify(b)).not.toBe("");
    for (const text of ["", "{}", "[]", "[null]", "[1]", "null", "[{\"do\":3}]"]) expect(await fromPhone(store, text), text).not.toBe("");
    expect(store.state).toBe(before);
    expect(await fromPhone(store, JSON.stringify([{ do: "settings", change: { showLeaks: true } }]))).toBe("");
  });
});

describe("both sides stay the same", () => {
  const hold = () => { let go!: () => void; const p = new Promise<void>((r) => { go = r; }); return { p, go }; };
  async function pair() {
    const { store, id } = await pc();
    let made = 1, wait: Promise<void> = Promise.resolve();
    const far = new FarStore({} as Host, async (a: Action[]) => { await wait; const e = await fromPhone(store, JSON.stringify(a)); if (e) throw new Error(e); return ++made; });
    const news = (n = made) => far.show(JSON.parse(forPhone(store.state)), n);
    news();
    return { store, id, far, news, slow: () => { const h = hold(); wait = h.p; return h.go; } };
  }
  const spend = (id: string, amount: number): Action => ({ do: "spendStamina", accountId: id, staminaId: resin, amount });

  it("shows a press at once, and never jumps back while the PC is still at it", async () => {
    const { store, id, far, news, slow } = await pair(), go = slow();
    const [a, b] = [far.do(spend(id, 20)), far.do(spend(id, 20))];
    expect(now(far, id)).toBe(80);
    // News from before the press comes in between.
    news();
    expect(now(far, id)).toBe(80);
    go();
    await Promise.all([a, b]);
    expect([now(store, id), now(far, id)]).toEqual([80, 80]);
    // An old answer that was still on its way.
    await store.do({ do: "typeStamina", accountId: id, staminaId: resin, value: 5 });
    news(1);
    expect(now(far, id)).toBe(80);
    news(4);
    expect(now(far, id)).toBe(5);
  });
  it("takes back what the PC refused, and says so", async () => {
    const { store, id, far } = await pair();
    await far.do({ do: "removeAccount", accountId: id });
    expect(far.state.accounts).toHaveLength(1);
    expect(store.state.accounts).toHaveLength(1);
    expect(far.notice).toContain("only be done on your PC");
  });
});

describe("the line to the PC", () => {
  const seen: Record<string, () => void> = {};
  beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal("document", { hidden: false, addEventListener: (n: string, f: () => void) => { seen[n] = f; }, removeEventListener: () => {} }); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const run = (answers: (() => Promise<News>)[]) => {
    const asked: number[][] = [], told: News[] = [], how: Standing[] = [];
    const stop = listen({ news: (m, t, signal) => { asked.push([m, t]); return answers.shift()?.() ?? new Promise((_, no) => signal.addEventListener("abort", () => no(new Error("gone")))); } }, (n) => told.push(n), (s) => how.push(s));
    return { asked, told, how, stop };
  };
  const n = (made: number, turn: number, state: unknown = {}): News => ({ made, turn, state, front: null });

  it("asks for what is newer than what it has", async () => {
    const r = run([async () => n(5, 9), async () => n(5, 10, null)]);
    await vi.advanceTimersByTimeAsync(10);
    expect(r.asked).toEqual([[0, 0], [5, 9], [5, 10]]);
    expect(r.told).toHaveLength(2);
    r.stop();
  });
  it("says when the PC is gone, keeps trying, and finds it again", async () => {
    const no = async () => { throw new Error("no"); };
    const r = run([async () => n(5, 9), no, no, no, async () => n(6, 11)]);
    await vi.advanceTimersByTimeAsync(400);
    expect(r.how.at(-1)).toBe("lost");
    await vi.advanceTimersByTimeAsync(6000);
    expect([r.how.at(-1), r.told.at(-1)!.made]).toEqual(["open", 6]);
    r.stop();
  });
  it("stops for good when the code is old", async () => {
    const r = run([async () => { throw new Refused("old"); }]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect([r.how, r.asked.length]).toEqual([["refused"], 1]);
  });
  it("asks again at once when the phone is taken up", async () => {
    const r = run([async () => n(5, 9)]);
    await vi.advanceTimersByTimeAsync(5);
    const before = r.asked.length;
    seen.visibilitychange!();
    await vi.advanceTimersByTimeAsync(400);
    expect(r.asked.length).toBe(before + 1);
    expect(r.how).not.toContain("lost");
    r.stop();
  });
});
