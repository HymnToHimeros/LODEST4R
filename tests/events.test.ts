import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GROUPS, type Pays } from "../app/core/live";
import { agree, giftsIn, inParts, linkIn, momentsIn, rows, short, span } from "../server/notices";
import type { Ask, Found, Source } from "../server/source";
import gifts from "../server/sources/check-in-gifts";
import endfield from "../server/sources/events-endfield";
import genshin from "../server/sources/events-genshin";
import silver from "../server/sources/events-silver-palace";
import rail from "../server/sources/events-star-rail";
import waves from "../server/sources/events-wuthering-waves";
import zenless from "../server/sources/events-zenless";
import { checked, field, parts, sum } from "../server/tables/kit";
import { madeFrom } from "../server/tables/make";
import more from "../server/tables/more.json";
import { REPOS } from "../server/tables/where";

// Every notice in here is made up. Only their form is that of the real boards.

const NOW = Date.parse("2027-01-02T12:00:00Z");
/** Answers by a piece of the address. Everything else is down. */
const web = (pages: Record<string, unknown>): Ask => async (url) => {
  const hit = Object.entries(pages).find(([part]) => url.includes(part));
  if (!hit) throw new Error(`${url} is down.`);
  return typeof hit[1] === "string" ? hit[1] : JSON.stringify(hit[1]);
};
const read = async (s: Source, pages: Record<string, unknown>) => {
  const { happenings = [] }: Found = await s.read(web(pages), NOW);
  return new Map(happenings.map((h) => [h.id, h]));
};
/** A board of the three games that hang up their notices in the same way. */
const hang = (...all: { title: string; short?: string; until?: string; picture?: string; text: string[] }[]) => ({
  getAnnList: { data: { list: [{ list: all.map((n, i) => ({ ann_id: i, title: n.title, subtitle: n.short ?? n.title, banner: n.picture, type_label: "Event", end_time: n.until ?? "" })) }] } },
  getAnnContent: { data: { list: all.map((n, i) => ({ ann_id: i, content: n.text.map((l) => `<p>${l}</p>`).join("") })) } },
});

describe("what the readers of notices share", () => {
  it("reads times in every spelling, and knows whose clock is meant", () => {
    expect(momentsIn("2027/01/11 04:00 – 2027/01/18 03:59 (Server Time)")).toEqual(["2027-01-11T04:00", "2027-01-18T03:59"]);
    expect(momentsIn("Jan. 5, 2027 at 06:00 (UTC+8)")).toEqual(["2027-01-04T22:00:00Z"]);
    expect(rows('<p>Until <t class="t_lc">2027/01/18 03:59</t></p><p>&nbsp;</p>')).toEqual(["Until 2027/01/18 03:59 (server time)"]);
  });
  it("understands beginnings and ends that are told by a version", () => {
    const v = { name: "4.8", from: "2026-12-20T03:00:00Z", until: "2027-02-01T22:00:00Z" };
    expect(span(["After the Version 4.8 update – 2027/01/10 11:59 (server time)"], v)).toEqual({ from: v.from, named: "4.8", until: "2027-01-10T11:59" });
    expect(span(["2027/01/03 12:00 (server time) – before the next version update"], v)).toEqual({ from: "2027-01-03T12:00", until: v.until });
    expect(span(["2027/01/03 12:00 (server time) – end of Version 5.1"], v)).toEqual({ from: "2027-01-03T12:00", ends: "5.1" });
    expect(span(["Permanent after the Version 4.8 update"], v)).toMatchObject({ from: v.from, stays: true });
  });
  it("finds gifts, and doesn't guess an amount", () => {
    expect(giftsIn("genshin", "Win Primogems ×420, Mora ×20,000 and a Crown of Nothing ×1!")).toEqual([{ name: "Primogem", amount: 420, currency: "primogems" }, { name: "Mora", amount: 20000 }, { name: "Crown of Nothing", amount: 1 }]);
    expect(giftsIn("endfield", "Clear the stages to earn rewards including [Oroberyl] and [Some Ticket]. Bring [Lamp] along.", true)).toEqual([{ name: "Oroberyl", amount: 0, currency: "oroberyl" }, { name: "Some Ticket", amount: 0 }]);
    expect(giftsIn("star-rail", "Get Star Rail Special Passes ×2.")).toEqual([{ name: "Star Rail Special Pass", amount: 2, currency: "special-pass" }]);
    expect(agree([{ name: "Polychrome", amount: 0 }], [{ name: "Polychromes", amount: 300, currency: "polychromes" }])).toEqual([{ name: "Polychrome", amount: 300, currency: "polychromes" }]);
  });
  it("adds up what is told day by day", () => {
    expect(inParts("wuthering-waves", ["Day 1", "Astrite ×50", "Day 2", "Astrite ×100, Shell Credit ×5,000"])).toEqual({
      gives: [{ name: "Astrite", amount: 150, currency: "astrite" }, { name: "Shell Credit", amount: 5000 }],
      parts: [{ name: "Day 1", gives: [{ name: "Astrite", amount: 50, currency: "astrite" }] }, { name: "Day 2", gives: [{ name: "Astrite", amount: 100, currency: "astrite" }, { name: "Shell Credit", amount: 5000 }] }],
    });
  });
  it("only links to the makers' own pages, without what the game adds about the player", () => {
    expect(linkIn('<a href="https://act.hoyoverse.com/ys/event/x/index.html?game_biz=hk4e_global&amp;uid=1&amp;authkey=secret">Go</a>')).toBe("https://act.hoyoverse.com/ys/event/x/index.html?game_biz=hk4e_global");
    expect(linkIn("https://act.hoyoverse.com.example.org/ys/event")).toBeUndefined();
    expect(linkIn("https://example.org/act.hoyoverse.com/")).toBeUndefined();
  });
  it("cuts a long text after a whole sentence", () => expect(short(["● Walk there. Then walk back. ".repeat(20)], 60)).toMatch(/^Walk there\..*\.$/));
});

describe("Genshin Impact's board", () => {
  const board = hang(
    { title: "Version 7.3 \"Made Up\" Update Details", until: "2027-01-27 06:00:00", text: ["Update maintenance begins 2026/12/16 06:00 (UTC+8) and is estimated to take 5 hours.", "Maintenance Compensation: Primogems ×300", "Claim it before 2027/01/19 06:00 (UTC+8)."] },
    { title: "Winter Ball", short: "\"Winter Ball\" Is Now Open!", picture: "https://sdk.hoyoverse.com/ball.png", text: ["〓Event Duration〓", "2026/12/31 10:00 – 2027/01/18 03:59 (server time)", "〓Event Eligibility〓", "Adventure Rank 20 or above", "〓Event Details〓", "● Dance with everybody to obtain Primogems and other rewards."] },
    { title: "Event Wish \"Some Light\"", short: "Event Wish \"Some Light\"", text: ["Event Wish Duration", "After the Version 7.3 update – 2027/01/05 17:59 (server time)", "\"A Title\" Anna (Pyro)", "\"Another\" Ben (Cryo)", "● The 5-star character \"A Title\" Anna (Pyro) will receive a boost!"] },
    { title: "Long Over", text: ["〓Event Duration〓", "2026/12/17 10:00 – 2026/12/27 03:59 (server time)", "〓Event Details〓", "Gone."] },
  );
  const calendar = { events: [{ name: "Winter Ball", rewards: [{ name: "Primogem", amount: 420, rarity: 5 }] }], challenges: [{ name: "Some Moon", type_name: "ActTypeTower", start_time: Date.parse("2026-12-31T20:00:00Z") / 1000, end_time: Date.parse("2027-01-15T19:59:00Z") / 1000 }], banners: [] };
  const table = [{ id: "winter-ball", name: "Winter Ball", steps: 12, gives: [{ name: "Primogem", amount: 420, currency: "primogems" }, { name: "Mora", amount: 90000 }] }];

  it("knows when something runs, what it takes, what it gives and who is on the banner", async () => {
    const all = await read(genshin, { ...board, "genshin/calendar": calendar, "lists/genshin-events.json": table });
    expect([...all.keys()].sort()).toEqual(["some-light-7-3", "spiral-abyss-2027-01-01", "version-7-3-maintenance-compensation", "winter-ball-2026-12-31"]);
    expect(all.get("winter-ball-2026-12-31")).toMatchObject({ name: "Winter Ball", kind: "event", from: "2026-12-31T10:00", until: "2027-01-18T03:59", needs: "Adventure Rank 20 or above.", picture: "https://sdk.hoyoverse.com/ball.png", tasks: "winter-ball", gives: [{ name: "Primogem", amount: 420, currency: "primogems" }], sure: "exact" });
    expect(all.get("some-light-7-3")).toMatchObject({ kind: "banner", from: "2026-12-16T03:00:00Z", until: "2027-01-05T17:59", up: ["Anna"], also: ["Ben"] });
    expect(all.get("spiral-abyss-2027-01-01")).toMatchObject({ kind: "challenge", name: "Spiral Abyss", from: "2027-01-01T04:00", how: "Some Moon" });
    expect(all.get("version-7-3-maintenance-compensation")).toMatchObject({ kind: "gift", until: "2027-01-18T22:00:00Z", gives: [{ name: "Primogem", amount: 300, currency: "primogems" }] });
  });
  it("goes on without the calendar and the tables, and says that there is something without an amount", async () => {
    const all = await read(genshin, board);
    expect(all.get("winter-ball-2026-12-31")!.gives).toEqual([{ name: "Primogem", amount: 0, currency: "primogems" }]);
  });
  it("leaves everything as it was when the board has changed", () => expect(read(genshin, hang({ title: "Something else", text: ["Hello."] }))).rejects.toThrow());
});

describe("Star Rail's board", () => {
  it("reads the events of the version and the seasons of its modes from one long notice", async () => {
    const all = await read(rail, hang(
      { title: "Version 4.8 \"Made Up\" Update Details", text: ["Update start time: 2026/12/21 06:00 (UTC+8). It will take about 5 hours.", "6. New Events", "■ Paper Boats", "Event Period: 2027/01/05 12:00 – 2027/01/25 03:59 (server time)", "Requirement: Trailblaze Level 21", "Fold boats to win Stellar Jade ×500.", "7. Others", "Pure Fiction: A Tale", "2027/01/04 04:00 – 2027/02/15 03:59 (server time)"] },
      { title: "Event Warp Details", text: ["During the \"Red Thread\" Character Event Warp, the 5-star character Mia (Hunt: Fire) is boosted, and the 4-star Tom (Nihility: Ice) too.", "2026/12/21 11:00 – 2027/01/12 14:59 (server time)", "Mia (Hunt: Fire)", "Tom (Nihility: Ice)"] },
    ));
    expect(all.get("paper-boats-2027-01-05")).toMatchObject({ kind: "event", until: "2027-01-25T03:59", needs: "Trailblaze Level 21.", gives: [{ name: "Stellar Jade", amount: 500, currency: "jade" }] });
    expect(all.get("pure-fiction-2027-01-04")).toMatchObject({ kind: "challenge", name: "Pure Fiction", how: "A Tale" });
    expect(all.get("red-thread-2026-12-21")).toMatchObject({ kind: "banner", up: ["Mia"], also: ["Tom"] });
  });
});

describe("Zenless Zone Zero's board", () => {
  it("takes the list after the update, each event's own notice, and what the wiki knows", async () => {
    const all = await read(zenless, { ...hang(
      { title: "Version 3.4 \"Made Up\" Update Announcement", text: ["Update start time: 2026/12/01 06:00 (UTC+8), it will take about 5 hours.", "7. New Events", "• Noodle Race", "Event Duration: 2026/12/28 10:00 – 2027/01/13 03:59 (server time)", "Requirements: Inter-Knot Lv. 20", "Run for noodles.", "8. Others"] },
      { title: "\"Noodle Race\" Event Details", picture: "https://sdk.hoyoverse.com/noodle.png", text: ["Event Duration", "2026/12/28 10:00 – 2027/01/13 03:59 (server time)", "Event Details", "• Run for noodles and win Denny ×50,000."] },
    ), "zenless/calendar": { events: [{ name: "Noodle Race", polychrome: 420 }] }, "fandom.com": { query: { pages: [{ title: "Noodle Race", revisions: [{ slots: { main: { content: "{{Card List|Polychrome;Boopon~x;Title}}" } } }] }] } } });
    expect(all.get("noodle-race-2026-12-28")).toMatchObject({ needs: "Inter-Knot Lv. 20.", picture: "https://sdk.hoyoverse.com/noodle.png", gives: [{ name: "Polychrome", amount: 420, currency: "polychromes" }, { name: "Boopon", amount: 0, currency: "boopons" }, { name: "Denny", amount: 50000 }] });
  });
});

describe("Wuthering Waves' board", () => {
  const sheet = (id: string, title: string, until: string) => ({ id, tabTitle: { en: title }, contentPrefix: [`https://aki-gm-resources-back.aki-game.net/${id}/`], startTimeMs: 0, endTimeMs: Date.parse(until) });
  it("joins the patch notes, each event's own notice and the banners on the website", async () => {
    const all = await read(waves, {
      "notice.json": { game: [sheet("notes", "Patch Notes for Version 4.0", "2027-02-01T20:00:00Z")], activity: [sheet("kites", "[Kite Day] Exploration Event", "2027-01-20T00:00:00Z")] },
      "/notes/en.json": { textContent: ["✦Maintenance Time✦ 2026/12/23 04:00 – 2026/12/23 11:00 (UTC+8)", "✦Maintenance Compensation: Astrite ×300", "✦New Events✦", "[Kite Day] Exploration Event", "Fly kites.", "✦Duration: 2027/01/01 10:00 – 2027/01/19 03:59 (server time)"].map((l) => `<p>${l}</p>`).join("") },
      "/kites/en.json": { banner: "https://aki-gm-resources-back.aki-game.net/kites.png", textContent: ["✦Event Duration✦", "2027/01/01 10:00 – 2027/01/19 03:59 (server time)", "✦Eligibility✦", "Union Level 14", "✦Rewards✦", "Day 1", "Astrite ×100", "Day 2", "Astrite ×200"].map((l) => `<p>${l}</p>`).join("") },
      "ArticleMenu.json": [{ articleId: 7, articleTitle: "[Version 4.0 Featured Resonator Convene] Phase I" }],
      "article/7.json": { articleContent: "<p>[High Wind] Featured Resonator Convene</p><p>✦Duration✦</p><p>2026/12/23 11:00 – 2027/01/13 09:59 (UTC+8)</p><p>5-Star Resonator: Lena, 4-Star Resonators: Kim and Ole receive a boost.</p>" },
    });
    expect(all.get("kite-day-2027-01-01")).toMatchObject({ kind: "event", until: "2027-01-19T03:59", needs: "Union Level 14.", gives: [{ name: "Astrite", amount: 300, currency: "astrite" }], picture: "https://aki-gm-resources-back.aki-game.net/kites.png" });
    expect(all.get("high-wind-2026-12-23")).toMatchObject({ kind: "banner", up: ["Lena"], also: ["Kim", "Ole"] });
    expect(all.get("version-4-0-maintenance-compensation")).toMatchObject({ kind: "gift", until: "2027-02-01T20:00:00Z" });
  });
});

describe("Endfield's board", () => {
  const note = (tab: string, title: string, header: string, lines: string[], startAt = 0) => ({ tab, title, header, startAt, data: { html: lines.map((l) => `<p>${l}</p>`).join("") } });
  it("reads the update notes, and the times of the server for America and Europe", async () => {
    const all = await read(endfield, { aggregate: { data: { list: [
      note("updates", "Update Notes", "Some Version", ["▼// Update & Maintenance Time", "Americas / Europe Server: 2026/12/10 23:00 – 2026/12/11 05:00 (UTC-5)", "▼// Bug fix compensation details", "· Maintenance Compensation: [Oroberyl]×900", "▼// New Headhunting", "1. [Loud Bells] Chartered Headhunting", "· Availability: 2026/12/11 05:00 – 2027/01/06 11:59 (server time)", "· Details: The 6★ operator [Ida] appears more often.", "▼// New Events", "1. [Snow Shift] Limited-time event", "· Event Time:", "Asia Server: 2026/12/20 12:00 – 2027/01/04 03:59 (UTC+8)", "Americas / Europe Server: 2026/12/20 12:00 – 2027/01/05 03:59 (UTC-5)", "· Event Details: Shovel snow to earn rewards including [Oroberyl]×600 and [T-Creds]."]),
    ] } }, "lists/endfield-events.json": [{ id: "snow-shift", name: "Snow Shift", steps: 9, gives: [{ name: "Oroberyl", amount: 600, currency: "oroberyl" }, { name: "T-Creds", amount: 80000 }] }] });
    expect(all.get("snow-shift-2026-12-20")).toMatchObject({ kind: "event", until: "2027-01-05T08:59:00Z", tasks: "snow-shift", gives: [{ name: "Oroberyl", amount: 600, currency: "oroberyl" }, { name: "T-Creds", amount: 80000 }] });
    expect(all.get("loud-bells-2026-12-11")).toMatchObject({ kind: "banner", up: ["Ida"], until: "2027-01-06T11:59" });
    expect(all.get("maintenance-compensation-2026-12-11")).toMatchObject({ kind: "gift", ends: "this", gives: [{ name: "Oroberyl", amount: 900, currency: "oroberyl" }] });
  });
});

describe("Silver Palace's open calendar", () => {
  it("leaves out what has no end, because that isn't something that runs", async () => {
    const all = await read(silver, { "events-calendar": { version: "1.0", events: [
      { id: "banner-one", names: { en: "Glass Rain (Nora)" }, starts: "2026-12-14T11:00:00+08:00", ends: "2027-01-04T11:59:59+08:00" }, { id: "version-two", names: { en: "Version 1.1" }, starts: "2027-01-25T11:00:00+08:00" },
    ] } });
    expect([...all.values()]).toEqual([{ id: "glass-rain-2026-12-14", name: "Glass Rain", kind: "banner", from: "2026-12-14T03:00:00Z", until: "2027-01-04T04:00:00Z", up: ["Nora"], version: "1.0", sure: "exact" }]);
  });
});

describe("the gifts of the daily check-in", () => {
  it("adds up the month, and calls things as the game does", async () => {
    const zzz = gifts.find((s) => s.game === "zenless")!, { gives } = await zzz.read(web({ "/home?": { retcode: 0, data: { month: 1, awards: [{ name: "Polychromes", cnt: 20 }, { name: "Dennies", cnt: 5000 }, { name: "Polychromes", cnt: 40 }] } } }), NOW);
    expect(gives).toEqual([expect.objectContaining({ id: "check-in", every: "month", how: expect.stringContaining("January"), gives: [{ name: "Polychrome", amount: 60, currency: "polychromes" }, { name: "Denny", amount: 5000 }] })]);
    expect(gives![0]!.parts).toHaveLength(3);
  });
  it("takes an empty calendar for a fault", () => expect(gifts[0]!.read(web({ "/home?": { retcode: 0, data: { month: 1, awards: [] } } }), NOW)).rejects.toThrow());
});

describe("reading the makers' own tables", () => {
  const byName = (l: { name: string }[]) => [...l].sort((a, b) => a.name.localeCompare(b.name));
  const crystal = (amount: number) => ({ name: "Crystal", amount, currency: "crystals" });
  it("finds a scrambled field again by what it holds, and says so when it can't", () => {
    const rows = [{ QX: 1, ZB: [5, 6] }, { QX: 2, ZB: [7] }, { QX: 3 }];
    expect(field(rows, Array.isArray)).toBe("ZB");
    expect(() => field(rows, (x) => x === "nothing like this")).toThrow(/changed the table/);
  });
  it("adds the same things up, what counts toward pulls in front", () => expect(sum([{ name: "Gold", amount: 5 }, crystal(10)], undefined, [crystal(2), { name: "Gold", amount: 1, most: 3 }])).toEqual([crystal(12), { name: "Gold", amount: 6, most: 8 }]));
  it("goes on when one table has changed, and stops at a broken record", () => {
    const missing: string[] = [];
    parts(missing)("Shops", () => { throw new Error("no such table"); });
    expect(missing).toEqual(["! Shops: no such table"]);
    const good: Pays = { id: "a", name: "A", group: "day", every: "day", sure: "exact", gives: [crystal(1)] };
    expect(checked([{ ...good, gives: good.gives! }])).toHaveLength(1);
    for (const bad of [{ gives: [] }, { name: " " }, { gives: [crystal(NaN)] }, { gives: [{ ...crystal(5), most: 2 }] }]) expect(() => checked([{ ...good, gives: good.gives!, ...bad }])).toThrow();
    expect(() => checked([{ ...good, gives: good.gives! }, { ...good, gives: good.gives! }])).toThrow(/its id/);
  });
  it("knows which version the lists are from", () => {
    const g: Pays = { id: "a", name: "A", group: "day", every: "day", sure: "exact", sources: [{ name: "A wiki", url: "https://example.org" }] };
    expect(madeFrom([g, { ...g, sources: [{ name: "The game's own tables, version 7.3", url: "https://example.org" }] }])).toBe("7.3");
    expect(madeFrom([g])).toBeUndefined();
  });
  it("fetches every table that is read", () => {
    for (const [game, repo] of Object.entries(REPOS)) {
      const code = readFileSync(`server/tables/${game}.ts`, "utf8"), asked = [...code.matchAll(/\b(?:table|files|rows)(?:<[^(]*>)?\("([\w/]+)"/g)].map((m) => m[1]!);
      const fetched = repo.files.map((f) => new RegExp(`^${f.replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*")}${f.endsWith("/") ? "" : "$"}`));
      expect(asked.length, game).toBeGreaterThan(10);
      const ends = ["", "ExcelConfigData.json", "ConfigData.json", "TemplateTb.json", ".json"], folders = ["/BinData/", "/ExcelOutput/", "/ExcelBinOutput/", "/FileCfg/"];
      for (const t of asked) expect(folders.some((d) => ends.some((e) => fetched.some((f) => f.test(`${d}${t}${e}`)))), `${game}: ${t}`).toBe(true);
    }
  });
  it("names a source and how sure it is for everything that isn't from a table", () => {
    for (const list of Object.values(more)) for (const g of checked(list as Parameters<typeof checked>[0])) {
      expect(g.sources?.length, g.id).toBeGreaterThan(0);
      expect(g.sources!.every((s) => s.url.startsWith("https://"))).toBe(true);
      expect(GROUPS).toContain(g.group);
      if (g.parts) expect(byName(sum(...g.parts.map((p) => p.gives)))).toEqual(byName(g.gives));
    }
  });
});
