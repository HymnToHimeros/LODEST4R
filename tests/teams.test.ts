import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { Store, type Host } from "../app/core/host";
import { openFile } from "../app/core/live";
import type { Pictures } from "../app/core/pictures";
import { emptyData } from "../app/core/state";
import type { Owned } from "../app/core/types";
import type { Advisor, Question, Said } from "../app/ui/advisor";
import { here } from "../app/ui/advisor.work";
import { available } from "../app/ui/catalog";
import { openGames } from "../app/ui/games";
import { askOf, countKey, countOf, Teams } from "../app/ui/teams";
import { GAMES, READS, sumOfFiles } from "../logic/games";
import made from "../logic/made.json";
import { everything, search } from "../design/screens/whole/index-of";

const GAME = "silver-palace", pack = available.find((p) => p.id === GAME)!;
const who = (name: string, more: Partial<Owned> = {}): Owned => ({ id: name, name, rarity: 5, level: 80, rank: 0, ...more });
const wait = (ms = 0) => new Promise((done) => setTimeout(done, ms));
/** An answer with one team of two in it. */
const answer = (more: boolean, best = 40): Said => ({
  mode: "a long fight", copies: false, trust: ["Trust"], thanks: [], places: [], made: "2027-01-01T00:00:00Z",
  told: {
    ...(more && { more }), knows: true, byOnce: ["a+b"], wished: [], others: ["c"], strangers: ["Somebody New"],
    teams: [{ id: "a+b", now: best, once: 70, nowOfLead: 50, onceOfLead: 90, seats: [{ id: "a", role: "Main damage", lead: true }, { id: "b", role: "Heals" }], good: [], weak: [], lifts: [{ who: "a", text: "Level 80 to 90", to: 45 }], from: ["https://www.example.com/x"], kind: "Known team" }],
    fighters: [{ id: "a", best: { id: "a+b", now: best, once: 70, with: ["b"] }, lifts: [], builds: [{ weapon: "Blade", set: "4 Of One + Of Two", stats: "", with: [], teams: 2 }], swaps: [] }, { id: "b", ticked: true, lifts: [], builds: [], swaps: [] }],
    mates: { a: { name: "A", rarity: 5, element: "fire" }, b: { name: "B (Two)", as: "B", rarity: 4 }, c: { name: "C", rarity: 5, leaked: true } },
  },
});

/** A shelf like the browser's own. */
const shelfOf = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } });
async function setup({ quick = false, server = false, kept = async (_: string, __: string): Promise<string> => { throw new Error("offline"); } } = {}) {
  const store = new Store({ save: async () => true } as unknown as Host), box = new Map<string, string>(), asked: { q: Question; hear: (s: Said | Error) => void; off: boolean }[] = [], brought: string[] = [];
  await store.do({ do: "addPack", pack }, { do: "settings", change: { server } });
  const id = store.state.accounts[0]!.id;
  const own = (...people: Owned[]) => { const d = store.state.data[id] ?? emptyData(); store.state = { ...store.state, data: { ...store.state.data, [id]: { ...d, about: { ...d.about, owned: people } } } }; };
  own(who("Tinsley"), who("Gucia"));
  const advisor: Advisor = { bring: (_, text) => void brought.push(text), ask: (q, hear) => { const one = { q, hear, off: false }; asked.push(one); return () => { one.off = true; }; } };
  const teams = () => new Teams(store, { kept: async (name, url) => kept(name, url) }, advisor, quick, shelfOf(box));
  return { store, box, asked, brought, id, own, teams: teams(), again: teams };
}

describe("the team page", () => {
  it("works nothing out before somebody looks, then shows better and better answers, and keeps the last one", async () => {
    const { teams, asked, box, id, again } = await setup();
    expect(teams.view(pack, id)).toMatchObject({ busy: "first", teams: [] });
    expect(asked).toHaveLength(0);
    teams.open(GAME, id); teams.open(GAME, id);
    expect(asked).toHaveLength(1);
    asked[0]!.hear(answer(true));
    expect(teams.view(pack, id)).toMatchObject({ busy: "finer", knows: true });
    expect(box.size).toBe(0);
    asked[0]!.hear(answer(false, 44));
    const view = teams.view(pack, id)!;
    expect(view.busy).toBeUndefined();
    expect(view.teams[0]).toMatchObject({ now: 44, seats: [{ name: "A", group: "Fire", lead: true }, { name: "B (Two)" }], known: [{ name: "example.com" }], lifts: [{ who: { name: "A" } }] });
    expect(view.others).toMatchObject([{ name: "C", leaked: true }]);
    expect(view.trust.join()).toContain("Somebody New");
    expect(view.trust.join()).toContain("1 January 2027");
    // The same things give the very same answer, so that nothing is drawn anew for nothing.
    expect(teams.view(pack, id)).toBe(view);
    teams.open(GAME, id);
    expect(asked).toHaveLength(1);
    // After a restart it is there at once.
    const later = again();
    expect(later.view(pack, id)!.teams[0]!.now).toBe(44);
    later.open(GAME, id);
    expect(asked).toHaveLength(1);
  });

  it("asks anew once something about the account has changed, and calls the old question off", async () => {
    const { teams, asked, own, id, store } = await setup();
    teams.open(GAME, id); asked[0]!.hear(answer(true));
    // The same people read once more are no news.
    own(who("Tinsley"), who("Gucia")); teams.open(GAME, id);
    expect(asked).toHaveLength(1);
    own(who("Tinsley", { level: 90 }), who("Gucia"));
    expect(teams.view(pack, id)!.busy).toBe("finer");
    teams.open(GAME, id);
    expect(asked.map((a) => a.off)).toEqual([true, false]);
    // Whatever the old one still says isn't heard.
    asked[0]!.hear(answer(false, 99)); asked[1]!.hear(answer(false, 50));
    expect(teams.view(pack, id)!.teams[0]!.now).toBe(50);
    await store.do({ do: "settings", change: { showLeaks: !store.state.settings.showLeaks } });
    teams.open(GAME, id);
    expect(asked[2]!.q.ask.leaks).toBe(store.state.settings.showLeaks);
  });

  it("only gives a first answer over a running game, and shows there what the window worked out", async () => {
    const { teams, asked, box, id, again, store, own } = await setup({ quick: true });
    teams.open(GAME, id);
    expect(asked[0]!.q.quick).toBe(true);
    asked[0]!.hear(answer(false));
    expect(box.size).toBe(0);
    const window = new Teams(store, { kept: async () => "" }, { bring: () => {}, ask: (_, hear) => { hear(answer(false, 61)); return () => {}; } }, false, shelfOf(box));
    window.open(GAME, id);
    const over = again();
    expect(over.view(pack, id)!.teams[0]!.now).toBe(61);
    over.open(GAME, id);
    expect(asked).toHaveLength(1);
    own(who("Gucia")); over.open(GAME, id);
    expect(asked).toHaveLength(2);
  });

  it("waits a moment for the names the app uses, and no longer than that", async () => {
    const { teams, asked, id } = await setup(), nothing = () => undefined, early: Pictures = { person: nothing, gear: nothing, piece: nothing, thing: nothing, early: true };
    teams.open(GAME, id, early);
    expect(asked).toHaveLength(0);
    teams.open(GAME, id, { ...early, early: false, everyone: ["Tinsley"] });
    expect(asked[0]!.q.ask.names).toEqual(["Tinsley"]);
  });

  it("says so when it can't be worked out, and asks again once something changes", async () => {
    const { teams, asked, id, own } = await setup();
    teams.open(GAME, id); asked[0]!.hear(new Error("No memory."));
    expect(teams.view(pack, id)).toMatchObject({ none: "The teams couldn't be worked out. No memory." });
    expect(teams.view(pack, id)!.busy).toBeUndefined();
    teams.open(GAME, id);
    expect(asked).toHaveLength(1);
    own(who("Gucia")); teams.open(GAME, id);
    expect(asked).toHaveLength(2);
  });

  it("leaves nothing behind of an account that was removed", async () => {
    const { box, again, id } = await setup();
    box.set(`lodest4r-teams-${id}`, "{}"); box.set("lodest4r-teams-gone", "{}"); box.set("something-else", "1");
    again();
    expect([...box.keys()].sort()).toEqual([`lodest4r-teams-${id}`, "something-else"].sort());
  });

  it("keeps no answer that comes after the account is gone, as when somebody signs out while it still thinks", async () => {
    const { store, box, asked, teams, id } = await setup();
    teams.open(GAME, id);
    store.state = { ...store.state, accounts: [] };
    asked[0]!.hear(answer(false));
    expect([...box.keys()]).toEqual([]);
  });

  it("counts whom somebody ticked, with extra copies, and leaves out whom they left out", async () => {
    const { store, id } = await setup(), d = () => store.state.data[id]!;
    await store.do({ do: "own", accountId: id, key: countKey("a"), value: countOf(2) }, { do: "own", accountId: id, key: countKey("b"), value: countOf("out") }, { do: "own", accountId: id, key: "print/x", value: 3 });
    expect(askOf(d(), true)).toMatchObject({ ticked: { a: 2 }, out: ["b"], leaks: true });
    await store.do({ do: "own", accountId: id, key: countKey("a"), value: countOf(null) });
    expect(askOf(d(), false)).toMatchObject({ ticked: {}, out: ["b"], leaks: false });
  });

  it("goes by pieces typed in by hand, not by what a connection found for the same character", () => {
    const piece = (set: string) => ({ slot: "Head", name: set, set, rarity: 5, level: 15, main: ["HP", "1"] as [string, string], subs: [] });
    const d = { about: { owned: [who("March 7th", { pieces: [piece("Found")] }), who("Kafka", { pieces: [piece("Found")] })], bag: { gear: [{ name: "Spare", level: 1, rank: 1 }] } }, typedPieces: [{ id: "1", who: "march 7TH", ...piece("Typed") }], own: {} };
    const ask = askOf(d as never, false);
    expect(ask.people.map((p) => p.pieces!.map((x) => x.set))).toEqual([["Typed"], ["Found"]]);
    expect(ask.weapons).toEqual([{ name: "Spare", level: 1, rank: 1 }]);
  });

  it("stands on the pages of a game, answers presses, and is found by the search", async () => {
    const { store, teams, asked, id } = await setup(), games = () => openGames(store, store.state, Date.now(), undefined, undefined, teams);
    const g = games()[0]!;
    g.act.teams!(); asked[0]!.hear(answer(false));
    g.act.count!("c", 0); await wait();
    expect(store.state.data[id]!.own[countKey("c")]).toBe(1);
    const found = search(everything([games()[0]!], []), "best team");
    expect(found[0]).toMatchObject({ name: "Best team for A", page: "team" });
    // Without the team builder a game has no such page.
    expect(openGames(store, store.state, Date.now())[0]!.content.team).toBeUndefined();
  });
});

describe("newer team data from the server", () => {
  const sum = "abc123", index = (x: object) => JSON.stringify({ [GAME]: { made: "2099-01-01T00:00:00Z", needs: READS, sum, bytes: 1, ...x } });
  const look = async (shelf: string, file = JSON.stringify({ sum }), server = true) => {
    const gets: string[] = [], s = await setup({ server, kept: async (_, url) => { gets.push(url); return url.endsWith("index.json") ? shelf : file; } });
    s.teams.open(GAME, s.id); await wait(); await wait();
    return { ...s, gets };
  };
  it("is fetched once a day, and only if it is newer and can be read", async () => {
    const { gets, brought, asked, teams, id } = await look(index({}));
    expect(gets).toEqual([openFile("logic/index.json"), openFile(`logic/${GAME}.json`)]);
    expect(brought).toHaveLength(1);
    // What was asked before the news is asked again, now with them.
    teams.open(GAME, id); await wait();
    expect(asked).toHaveLength(2);
    expect(gets).toHaveLength(2);
    for (const x of [index({ made: "2020-01-01T00:00:00Z" }), index({ needs: READS + 1 }), index({ sum: "../x" }), "{}", "<html>"]) expect((await look(x)).brought, x).toHaveLength(0);
    expect((await look(index({}), JSON.stringify({ sum: "other" }))).brought).toHaveLength(0);
  });
  it("isn't asked for when the server is switched off in Settings", async () => {
    expect((await look(index({}), undefined, false)).gets).toEqual([]);
  });
});

describe("the thinking itself", () => {
  const packed = (game: string, change: object = {}) => {
    const files = Object.fromEntries(Object.entries(FILES[game]!).map(([k, f]) => { const text = readFileSync(`logic/${game}/${f}`, "utf8"); return [k, f.endsWith(".txt") ? text : JSON.parse(text)]; }));
    return { game, made: "2099-02-03T00:00:00Z", needs: READS, sum: sumOfFiles(files), files, ...change };
  };
  const FILES: Record<string, Record<string, string>> = {};
  const say = (a: Advisor, q: Question) => new Promise<Said[]>((done, failed) => { const all: Said[] = []; a.ask(q, (s) => { if (s instanceof Error) return failed(s); all.push(s); if (!s.told.more) done(all); }); });
  const q: Question = { game: GAME, ask: { people: ["Tinsley", "Gucia", "Gratia", "Cynthia II"].map((n) => who(n)) }, quick: true };

  it("has every file a game needs, and the note of when they were made is up to date", async () => {
    for (const game of GAMES) {
      FILES[game] = ((await import(`../logic/${game}/app.ts`)) as { FILES: Record<string, string> }).FILES;
      for (const f of Object.values(FILES[game]!)) expect(existsSync(`logic/${game}/${f}`), `${game}/${f}`).toBe(true);
      // If this fails, files were changed without running: node logic/tools/pack.ts
      expect((made as Record<string, { sum: string }>)[game]!.sum, `${game}: run node logic/tools/pack.ts`).toBe(packed(game).sum);
    }
    expect(Object.keys(made).sort()).toEqual([...GAMES].sort());
  });
  it("answers from the files that came with the app, or from newer ones, and never from broken ones", async () => {
    const a = here(), day = (made as Record<string, { made: string }>)[GAME]!.made;
    expect((await say(a, q)).map((s) => [s.made, s.told.teams.length > 0])).toEqual([[day, true]]);
    a.bring(GAME, "<html>"); expect((await say(a, q))[0]!.made).toBe(day);
    for (const bad of [{ needs: READS + 1 }, { sum: "1" }, { game: "genshin" }]) { a.bring(GAME, JSON.stringify(packed(GAME, bad))); expect((await say(a, q))[0]!.made, JSON.stringify(bad)).toBe(day); }
    a.bring(GAME, JSON.stringify(packed(GAME))); expect((await say(a, q))[0]!.made).toBe("2099-02-03T00:00:00Z");
    // Whole by its number, but with something inside nobody can work with.
    const files = { ...packed(GAME).files, people: "nobody" }; a.bring(GAME, JSON.stringify(packed(GAME, { files, sum: sumOfFiles(files) })));
    expect((await say(a, q))[0]!.told.teams.length).toBeGreaterThan(0);
  });
  it("stops when it is called off, and says so when a game has no team data", async () => {
    const a = here(), heard: unknown[] = [];
    a.ask({ ...q, quick: false }, (s) => heard.push(s))();
    await wait(50);
    expect(heard).toEqual([]);
    await expect(say(a, { ...q, game: "lantern-reach" })).rejects.toThrow("no team data");
  });
});
