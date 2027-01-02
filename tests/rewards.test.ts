import { describe, expect, it } from "vitest";
import { eventKey, goingOf, openEvents, withEvents } from "../app/core/events";
import { mergeLive } from "../app/core/live";
import { hasGot, tickGot } from "../app/core/pays";
import { emptyData, newState } from "../app/core/state";
import type { Account, AccountData, AppState } from "../app/core/types";
import { available } from "../app/ui/catalog";
import { eventsView, giverOf } from "../app/ui/events";
import { Lists } from "../app/ui/lists";
import { rewardsView } from "../app/ui/rewards";
import { answer, madeUp } from "./made-up";

const NOW = Date.parse("2027-01-02T10:00:00Z"), DAY = 86_400_000;
const GAMES = available.filter((p) => p.versions).map((p) => p.id);
function setup(game: string, change: (d: AccountData) => void = () => {}) {
  const pack = available.find((p) => p.id === game)!, made = madeUp(pack, NOW), live = mergeLive(undefined, answer(game, NOW, made.short), NOW);
  const account = { id: "me", packId: game, name: "Main", server: pack.servers[0]!.id } as Account, d = emptyData(), s: AppState = newState();
  change(d);
  s.packs[game] = { pack, enabled: true } as never; s.accounts = [account]; s.data.me = d; s.live = { [game]: live };
  return { pack, made, live, account, d, s, with: () => withEvents(pack, 1, d, live, NOW), events: () => eventsView(s, pack, account, d, NOW), rewards: () => rewardsView(s, pack, account, d, NOW) };
}
const coin = (game: string) => available.find((p) => p.id === game)!.currencies[0]!.id;

describe("what goes on, from all sides together", () => {
  it("makes something to do only of what gives something to pull with, and leaves the account alone", () => {
    const t = setup("genshin"), before = JSON.stringify(t.d), names = t.with().about.events!.map((e) => e.name);
    expect(names).toContain("The Feast of Lanterns");
    for (const not of ["Only Material", "Here for Good", "Not Yet", "Long Gone"]) expect(names).not.toContain(not);
    expect(JSON.stringify(t.d)).toBe(before);
    expect(t.with()).toBe(t.with());
  });
  it("counts all letters in the mail as one thing to do", () => {
    const open = openEvents(setup("genshin").with(), NOW), mail = open.filter((e) => e.id === "mail");
    expect(mail).toHaveLength(1);
    expect(mail[0]).toMatchObject({ name: "2 gifts in the game's mail", ids: ["letter-one", "letter-two"], gives: { [coin("genshin")]: 600 } });
  });
  it("lets what was typed in win, and believes the account about being done", () => {
    const t = setup("genshin", (d) => {
      d.lists.events = [{ id: "mine", name: "the feast of lanterns", until: "2027-01-20", amount: 100 }];
      d.about.events = [{ name: "A Race with an Awfully Long Name That Hardly Fits on One Line Anywhere", ends: NOW + 19 * DAY, done: true }, { name: "Only the Account Knows", ends: NOW + DAY, done: false }];
    }), all = goingOf(t.pack, 1, t.d, t.live), feast = all.filter((g) => /feast/i.test(g.name));
    expect(feast).toHaveLength(1);
    expect(feast[0]).toMatchObject({ by: "typed", money: { [coin("genshin")]: 100 } });
    expect(all.find((g) => g.id === "race")).toMatchObject({ done: "account", until: NOW + 19 * DAY });
    expect(all.find((g) => g.name === "Only the Account Knows")).toMatchObject({ by: "account" });
  });
  it("doesn't bring up again what was ticked off", () => {
    const t = setup("genshin", (d) => { d.own[eventKey("feast")] = 1; });
    expect(t.events().done.map((e) => e.id)).toEqual(["feast"]);
    expect(openEvents(t.with(), NOW).map((e) => e.id)).not.toContain("feast");
  });
  it("says so where nobody knows an amount, and adds none", () => {
    const e = setup("genshin").events(), all = e.rooms.flatMap((r) => r.shelves.flatMap((s) => s.items)), unsaid = all.find((x) => x.id === "unsaid")!;
    expect(unsaid.money).toBe("Primogems, nobody says how many");
    expect(unsaid.gives[0]!.much).toBeUndefined();
    expect(e.left.money).toContain("1,780 Primogems");
  });
  it("opens a page of the maker and nobody else's", () => {
    const link = (url: string) => { const t = setup("genshin"); (t.live.happenings!.find((h) => h.id === "feast") as { link?: string }).link = url; return t.events().rooms[0]!.shelves[0]!.items.find((e) => e.id === "feast")!.page; };
    expect(link("https://act.hoyoverse.com/x")).toBe("https://act.hoyoverse.com/x");
    for (const bad of ["http://act.hoyoverse.com/x", "https://nothoyoverse.com/", "https://hoyoverse.com.example.org/", "javascript:alert(1)"]) expect(link(bad)).toBeUndefined();
  });
  it("calls an end that only follows from the version a guess", () => {
    const t = setup("genshin"), g = goingOf(t.pack, 1, t.d, t.live).find((x) => x.id === "endless")!;
    expect(g.guess).toBe(true);
    expect(g.until).toBeGreaterThan(NOW);
  });
});

describe("what a game gives", () => {
  it.each(GAMES)("%s: the ring adds up to what stands in it, and nothing is counted twice", (game) => {
    const t = setup(game), v = t.rewards().version, ids = v.sources.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["daily", "weekly", "tower", "events"]));
    for (const not of ["other", "card", "story", "somebody"]) expect(ids).not.toContain(not);
    expect(v.sources.reduce((n, s) => n + s.share, 0)).toBeCloseTo(1);
    expect(v.sure).toBe("Estimated");
    const usual = t.pack.versions?.days ?? 42, days = parseInt(v.days, 10), first = t.pack.banners[0]!, each = first.pays[0]!.perPull, more = first.pays[1] ? 3 : 0;
    // The day, the week, the tower as often as it comes round, and the events so far: 620, 420, 100, 40 and two letters.
    const pulls = (60 * days + 225 * (days / 7) + 800 * (days / usual) + 620 + 420 + 100 + 40 + 600) / each + more;
    expect(Math.abs(parseInt(v.pulls.replace(/\D/g, ""), 10) - pulls)).toBeLessThanOrEqual(1);
  });
  it("leaves what each character gives for itself out of the sum", () => {
    const firsts = setup("genshin").rewards().once.find((f) => f.id === "firsts")!;
    expect(firsts.money).toBe("320 Primogems");
    expect(firsts.shelves.flatMap((s) => s.items.map((i) => i.id))).toContain("somebody");
  });
  it("shows nothing made up while the server is off", () => {
    const t = setup("genshin"); t.s.settings.server = false; t.s.live = {};
    const r = t.rewards();
    expect([r.again, r.once, r.passes, r.version.sources]).toEqual([[], [], [], []]);
    expect(r.read).toContain("switched off in Settings");
  });
  it("ticks off one thing, a whole part, and all of a part but one", () => {
    const from = { list: "achievements", part: "The First Book" }, own: Record<string, number> = {};
    const put = (id: string | undefined, on: boolean) => { const t = tickGot(own, id, from, 1, on); if (t.under) for (const k of Object.keys(own)) if (k.startsWith(`${t.key}/`)) delete own[k]; if (t.value) own[t.key] = t.value; else delete own[t.key]; };
    put("a01", true); expect([hasGot(own, "a01", from), hasGot(own, "a02", from)]).toEqual([true, false]);
    put(undefined, true); expect([hasGot(own, "a01", from), hasGot(own, "a02", from)]).toEqual([true, true]);
    put("a02", false); expect([hasGot(own, "a01", from), hasGot(own, "a02", from)]).toEqual([true, false]);
    put(undefined, false); expect(own).toEqual({});
  });
});

describe("the long lists", () => {
  const open = (kept: (name: string) => Promise<string>) => { const t = setup("genshin"), store = { state: t.s, refresh: () => {} }; return { ...t, give: giverOf(t.pack), lists: new Lists(store as never, { kept }) }; };
  const settled = () => new Promise((go) => setTimeout(go, 0));
  it("fetches one only once it is opened, and adds up each part", async () => {
    const asked: string[] = [], t = open(async (name) => { asked.push(name); return JSON.stringify(t.made.lists.achievements); });
    expect(asked).toEqual([]);
    expect(t.lists.list(t.give, "achievements").state).toBe("asking");
    await settled();
    const l = t.lists.list(t.give, "achievements");
    expect(asked).toEqual(["list-genshin-achievements.json"]);
    expect(l.parts.map((p) => [p.name, p.money, p.items.length])).toEqual([["The First Book", "30 Primogems", 3], ["The Second Book", "30 Primogems", 3]]);
  });
  it("finds what gives something, and says what a name stands for", async () => {
    const t = open(async (name) => JSON.stringify(t.made.lists[/-(\w+)\.json$/.exec(name)![1] as "shops"]));
    t.lists.find(t.give, "me", "primogem", NOW); await settled();
    const found = t.lists.find(t.give, "me", "primogem", NOW), named = t.lists.find(t.give, "me", "the tower", NOW);
    expect(found.asking).toBe(false);
    expect(found.items[0]).toMatchObject({ pay: { name: "Every chest" }, gives: { much: "3,200" } });
    expect(named.items[0]!.pay.name).toBe("The Tower");
  });
  it("says so when a list can't be reached", async () => {
    const t = open(async () => { throw new Error("No way there."); });
    t.lists.list(t.give, "quests"); await settled();
    expect(t.lists.list(t.give, "quests")).toMatchObject({ state: "none", parts: [] });
  });
});
