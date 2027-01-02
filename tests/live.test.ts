import { describe, expect, it } from "vitest";
import type { Job } from "../app/core/connection";
import { Store, type Host } from "../app/core/host";
import { askFor, haveOf, mergeLive, momentAt, type Live } from "../app/core/live";
import { forPhone } from "../app/core/phone";
import { backupText } from "../app/core/state";
import { available } from "../app/ui/catalog";
import { Content } from "../app/ui/live";
import codes, { toldCodes } from "../connections/codes";

const NOW = Date.parse("2027-01-02T10:00:00Z");
const said = (lists: object, now = "2027-01-02T10:00:00Z") => JSON.stringify({ now, game: "genshin", lists });
const A = { id: "a", name: "A" }, B = { id: "b", name: "B" }, C = { id: "c", name: "C" };

describe("what the server says", () => {
  it("takes a whole list, then only what changed in it", () => {
    const one = mergeLive(undefined, said({ leaks: { stamp: "1", items: [A, B] }, codes: { stamp: "1", items: [C] } }), NOW);
    expect([one.leaks, one.codes, one.stamps]).toEqual([[A, B], [C], { leaks: "1", codes: "1" }]);
    const two = mergeLive(one, said({ leaks: { stamp: "2", items: [{ ...B, name: "B2" }, C], gone: ["a"] }, codes: { stamp: "1" } }), NOW);
    expect(two.leaks).toEqual([{ ...B, name: "B2" }, C]);
    expect(two.codes).toEqual([C]);
    // Without `gone` it is everything, also when there is less than before.
    expect(mergeLive(two, said({ leaks: { stamp: "3", items: [A] } }), NOW).leaks).toEqual([A]);
  });

  it("forgets a list the server no longer has, and asks anew for one that got lost", () => {
    const one = mergeLive(undefined, said({ leaks: { stamp: "1", items: [A] } }), NOW);
    expect(mergeLive(one, said({}), NOW).leaks).toBeUndefined();
    expect(haveOf({ ...one, leaks: undefined })).toEqual({});
    expect(haveOf(one)).toEqual({ leaks: "1" });
  });

  it("refuses anything else, and knows when this PC's clock is off", () => {
    for (const bad of ["<html>", "{}", '{"message":"down"}', "null"]) expect(() => mergeLive(undefined, bad, NOW)).toThrow();
    expect(mergeLive(undefined, said({}, "2027-01-02T10:05:00Z"), NOW).late).toBe(300_000);
  });

  it("asks without a word about the person", () => {
    const { url, headers } = askFor("genshin", { leaks: "2027-01-01T20:19:23.252000Z" });
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({ game: "genshin", have: '{"leaks":"2027-01-01T20:19:23.252000Z"}' });
    expect(Object.keys(headers)).toEqual(["apikey"]);
  });

  it("reads a moment on a game server's own clock", () => {
    expect(momentAt("2027-01-11T03:59", 1)).toBe(Date.parse("2027-01-11T02:59:00Z"));
    expect(momentAt("2027-01-11", 8)).toBe(Date.parse("2027-01-10T16:00:00Z"));
    expect(momentAt("2027-01-11T02:59:00Z", 8)).toBe(Date.parse("2027-01-11T02:59:00Z"));
  });
});

describe("the copy on this PC", () => {
  const setup = async () => {
    const shelf = new Map<string, string>(), asked: string[] = [], saved: string[] = [];
    let answer: () => string = () => said({ leaks: { stamp: "1", items: [A] } });
    const store = new Store({ save: async (t: string) => { saved.push(t); return true; } } as unknown as Host);
    await store.do({ do: "addPack", pack: available.find((p) => p.id === "genshin")! });
    const host = { askOpen: async (_: string[], a: { url: string }) => { asked.push(a.url); return answer(); } };
    const box = { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => void shelf.set(k, v), removeItem: (k: string) => void shelf.delete(k) };
    return { store, shelf, asked, saved, say: (f: () => string) => { answer = f; }, make: () => new Content(store, host, box) };
  };

  it("is never in the saved file or a backup, and the phone gets no pictures", async () => {
    const x = await setup();
    x.say(() => said({ leaks: { stamp: "1", items: [{ ...A, pictures: ["https://cdn4.telesco.pe/file/x.jpg"] }] } }));
    await x.make().tick(NOW);
    expect(x.store.state.live?.genshin?.leaks).toHaveLength(1);
    await x.store.do({ do: "settings", change: { onDesktop: true } });
    expect(x.store.state.live?.genshin?.leaks).toHaveLength(1);
    expect(x.saved.at(-1)).not.toContain("telesco");
    expect(backupText(x.store.state)).not.toContain('"live"');
    expect(forPhone(x.store.state)).not.toContain("telesco");
    expect(forPhone(x.store.state)).toContain('"leaks":[{"id":"a","name":"A"}]');
  });

  it("asks once an hour, and less and less often while nothing answers", async () => {
    const x = await setup(), c = x.make();
    await c.tick(NOW);
    await c.tick(NOW + 59 * 60_000);
    expect(x.asked).toHaveLength(1);
    x.say(() => { throw new Error("Are you online?"); });
    await c.tick(NOW + 60 * 60_000);
    expect([x.asked.length, c.trouble, x.store.state.live?.genshin?.leaks]).toEqual([2, "Are you online?", [A]]);
    await c.tick(NOW + 64 * 60_000);
    expect(x.asked).toHaveLength(2);
    await c.tick(NOW + 65 * 60_000);
    await c.tick(NOW + 70 * 60_000);
    expect(x.asked).toHaveLength(3);
  });

  it("is still there after a restart without the server, and goes out of sight when switched off", async () => {
    const x = await setup();
    await x.make().tick(NOW);
    x.store.tellLive({});
    x.say(() => { throw new Error("down"); });
    const c = x.make();
    c.open();
    expect((x.store.state.live?.genshin as Live).leaks).toEqual([A]);
    await x.store.do({ do: "settings", change: { server: false } });
    await c.tick(NOW + 2 * 3_600_000);
    expect(x.store.state.live).toBeUndefined();
    expect(x.asked).toHaveLength(1);
    await x.store.do({ do: "settings", change: { server: true } });
    await c.tick(NOW + 3 * 3_600_000);
    expect(x.store.state.live?.genshin?.leaks).toEqual([A]);
    expect(x.asked).toHaveLength(2);
  });

  it("takes a newer piece of the game by itself, but only from the line that came with the program", async () => {
    const x = await setup(), has = () => x.store.state.packs.genshin!.pack, line = has().version.split(".").slice(0, 2).join("."), newer = `${line}.9`;
    // Whatever else it says, only facts are taken from it.
    let piece: object = { ...has(), version: newer, notice: "From the server", windowTitles: ["Something else"], connections: has().connections.slice(0, 1), codes: { how: "Press here.", page: "https://example.com/{code}" } };
    x.say(() => (x.asked.at(-1)!.includes("/storage/") ? JSON.stringify(piece) : said({ pieces: { stamp: "1", items: [{ id: "99.9", name: "99.9.9" }, { id: line, name: newer }] } })));
    const good = piece, { windowTitles, connections, codes } = has();
    for (const bad of [{ ...good, version: `${line}.8` }, { ...good, id: "zenless" }, { ...good, stamina: "none" }]) {
      piece = bad;
      await x.make().tick(NOW);
      expect(has().notice).not.toBe("From the server");
    }
    piece = good;
    await x.store.do({ do: "typeStamina", accountId: "genshin-main", staminaId: "resin", value: 50 });
    await x.make().tick(NOW);
    expect([has().version, has().notice, x.store.state.data["genshin-main"]!.stamina.resin!.value]).toEqual([newer, "From the server", 50]);
    expect(has()).toMatchObject({ windowTitles, connections, codes });
    expect(x.asked.at(-1)).toContain(`/open/games/genshin-${line.replace(".", "-")}.json`);
    const before = x.asked.length;
    await x.make().tick(NOW);
    expect(x.asked).toHaveLength(before + 1);
  });

  it("says once that this PC's clock is wrong", async () => {
    const x = await setup(), c = x.make();
    x.say(() => said({}, new Date(Date.now() + 30_000).toISOString()));
    await c.tick(NOW);
    expect(x.store.notice).toBe("");
    x.say(() => said({}, new Date(Date.now() + 5 * 60_000).toISOString()));
    await c.tick(NOW + 3_600_000);
    expect(x.store.notice).toMatch(/clock is 5 minutes slow/);
    x.store.say("");
    await c.tick(NOW + 2 * 3_600_000);
    expect(x.store.notice).toBe("");
  });
});

describe("gift codes", () => {
  const live = { at: NOW, stamps: {}, codes: [{ id: "x", name: "NEWCODE", gives: ["Primogems, 60"], note: "Ends soon" }, { id: "y", name: "OTHER", gives: [] }] } as Live;
  it("come from the server while it is fresh, and otherwise from where they came before", async () => {
    expect(toldCodes({ live }, NOW + 3_600_000)).toEqual([{ code: "NEWCODE", gives: ["Primogems, 60"], note: "Ends soon" }, { code: "OTHER", gives: [] }]);
    expect([toldCodes({ live }, NOW + 25 * 3_600_000), toldCodes({}), toldCodes({ live: { at: NOW, stamps: {} } }, NOW)]).toEqual([undefined, undefined, undefined]);
    const job = (more: Partial<Job>) => ({ ask: async () => '[{"code":"OLDPLACE","rewards":[]}]', ...more }) as Job;
    const run = async (more: Partial<Job>) => (await codes.find((c) => c.id === "genshin-codes")!.run!(job(more))).about?.codes?.map((c) => c.code);
    expect(await run({ live: { ...live, at: Date.now() } })).toEqual(["NEWCODE", "OTHER"]);
    expect(await run({})).toEqual(["OLDPLACE"]);
  });
});
