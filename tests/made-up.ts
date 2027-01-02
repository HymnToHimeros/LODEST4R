import type { Happening, Longer, Pays } from "../app/core/live";
import type { GamePack } from "../app/core/types";

// Made-up events and rewards for one game, in the shape in which the server hands them out. Nothing in here is real.
// The tests read them, and so does tests/screens.mjs, which looks at the pages they fill.

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** A moment in the server's spelling, with its own time zone in it. */
const at = (t: number) => new Date(t).toISOString().replace(/\.\d+Z$/, "Z");

export function madeUp(pack: GamePack, now: number, /** Pictures that can really be fetched. */ pictures: string[] = []) {
  const coin = pack.currencies[0]!, ticket = pack.currencies.find((c) => c.id === pack.banners[0]!.pays[1]?.currency);
  const money = (amount: number, most?: number) => ({ name: coin.name, amount, currency: coin.id, ...(most && { most }) });
  const tickets = (amount: number) => (ticket ? [{ name: ticket.name, amount, currency: ticket.id }] : []);
  const from = [{ name: "A made-up notice board", url: "https://example.org/board" }], sure = "exact" as const;
  const runs = { from: at(now - 4 * DAY), sure, sources: from };
  const happenings: Happening[] = [
    { id: "feast", name: "The Feast of Lanterns", kind: "event", ...runs, until: at(now + 5 * DAY), gives: [money(620), ...tickets(3)], how: "Light a lantern in each of the seven places.", needs: "Level 20", parts: [1, 2, 3].map((n) => ({ name: `Day ${n}`, how: "Light one.", gives: [money(200 + n)] })), ...(pictures[0] && { picture: pictures[0] }) },
    { id: "race", name: "A Race with an Awfully Long Name That Hardly Fits on One Line Anywhere", kind: "event", ...runs, until: at(now + 20 * DAY), gives: [money(420)], ...(pictures[1] && { picture: pictures[1] }) },
    { id: "unsaid", name: "Nobody Says How Much", kind: "event", ...runs, until: at(now + 16 * DAY), gives: [money(0)] },
    { id: "endless", name: "With This Version", kind: "event", ...runs, ends: "this", gives: [money(100)] },
    { id: "quiz", name: "A Quiz on the Web", kind: "web", ...runs, until: at(now + 30 * HOUR), gives: [money(40, 80)] },
    { id: "letter-one", name: "A Letter", kind: "gift", ...runs, until: at(now + 9 * DAY), gives: [money(300)] },
    { id: "letter-two", name: "Another Letter", kind: "gift", ...runs, until: at(now + 12 * DAY), gives: [money(300)] },
    { id: "for-good", name: "Here for Good", kind: "event", ...runs, stays: true, gives: [money(160)] },
    { id: "nothing", name: "Only Material", kind: "event", ...runs, until: at(now + 8 * DAY), gives: [{ name: "Some material", amount: 3 }] },
    { id: "soon", name: "Not Yet", kind: "event", from: at(now + 3 * DAY), until: at(now + 17 * DAY), sure, sources: from, gives: [money(420)] },
    { id: "over", name: "Long Gone", kind: "event", from: at(now - 70 * DAY), until: at(now - 50 * DAY), sure, sources: from, gives: [money(420)] },
  ];
  const line = (id: string, group: Pays["group"], name: string, every: Pays["every"], amount: number, more: Partial<Pays> = {}): Pays => ({ id, group, name, every, sure, sources: from, gives: [money(amount)], ...more });
  const gives: Pays[] = [
    line("daily", "day", "The Daily Round", "day", 60), line("weekly", "week", "The Weekly Round", "week", 225), line("other", "week", "Another Weekly Round", "week", 225, { insteadOf: "weekly" }),
    line("tower", "rounds", "The Tower", pack.versions?.days ?? 42, 800), line("story", "story", "All quests", "once", 1600), line("chests", "exploring", "Every chest", "once", 3200, { part: "The first region" }),
    line("achievements", "achievements", "All achievements", "once", 800), line("rank", "firsts", "Every level", "once", 320, { part: "Levels" }), line("somebody", "firsts", "Raising one of them", "once", 480, { part: "Levels", times: 0 }),
    line("card", "passes", "A Monthly Card", 30, 2700, { costs: [{ name: "US dollars", amount: 4.99 }] }), { ...line("domain", "stamina", "A Domain", "day", 0), gives: [{ name: "Some material", amount: 2, most: 3 }], costs: [{ name: pack.stamina[0]?.name ?? "Stamina", amount: 20 }] },
  ].map((p, order) => ({ ...p, order }));
  const lists: Record<Longer["id"], Pays[]> = {
    achievements: ["The First Book", "The Second Book"].flatMap((part, b) => [1, 2, 3].map((n) => line(`a${b}${n}`, "achievements", `Did it ${n} times`, "once", 5 * n, { part, how: "Do it." }))),
    quests: [1, 2].map((n) => line(`q${n}`, "story", `Chapter ${n}`, "once", 60, { part: "The Main Story" })),
    shops: [line("offer", "shops", "A Ticket", "month", 0, { part: "The Corner Shop", gives: tickets(5), costs: [{ name: "Dust", amount: 75 }] })],
    events: [line("long-ago", "version", "An Event of Long Ago", "once", 420)],
  };
  const longer: Longer[] = (Object.keys(lists) as Longer["id"][]).map((id) => ({ id, name: id === "shops" ? "offers" : id, count: lists[id].length, parts: new Set(lists[id].map((p) => p.part)).size }));
  return { short: { happenings, gives, longer }, lists };
}
/** The server's answer with these lists. */
export const answer = (game: string, now: number, lists: Record<string, unknown[]>) => JSON.stringify({ now: at(now), game, lists: Object.fromEntries(Object.entries(lists).map(([name, items]) => [name, { stamp: "1", items }])) });
