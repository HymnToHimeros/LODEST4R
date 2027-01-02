import type { FoundPays, LongList, LongListName, PartView } from "../../design/screens/types";
import { begun, goingOf, isOver } from "../core/events";
import { offsetOf } from "../core/flow";
import type { Host, Store } from "../core/host";
import { pullsIn } from "../core/goal";
import { openFile, type Gift, type Pays } from "../core/live";
import { plainName } from "../core/names";
import type { Giver } from "./gifts";

// The long lists of a game: every achievement, quest, offer and earlier event with what it gives.
// They are large and few people need them, so the app only asks for one once somebody opens it. A copy stays on this PC for a few days.

const DAYS = 3;
/** So long it waits before it tries again by itself. */
const AGAIN = 60_000;
type Name = LongListName | "steps";
interface Kept { state: LongList["state"]; why?: string; until?: number; items: Pays[] }
const ASKING: Kept = { state: "asking", items: [] };
const TITLES: Record<LongListName, string> = { achievements: "Achievements", quests: "Quests", shops: "Shops", events: "Earlier events" };

/** One thing in the search: where it stands, and its words without spaces and signs. */
interface Line { pay: Pays; where: string; name: string; gifts: [word: string, gift: Gift][] }
const MANY = 60;

export class Lists {
  private kept = new Map<string, Kept>();
  private drawn = new Map<string, { from: unknown[]; is: unknown }>();

  constructor(private store: Store, private host: Pick<Host, "kept">) {}

  /** The same answer for as long as nothing it is made from has changed. */
  private once<T>(key: string, from: unknown[], make: () => T): T {
    const had = this.drawn.get(key);
    if (had?.from.length === from.length && had.from.every((x, i) => x === from[i])) return had.is as T;
    const is = make();
    this.drawn.set(key, { from, is });
    return is;
  }

  private get(game: string, name: Name): Kept {
    const key = `${game}-${name}`, had = this.kept.get(key);
    if (!this.store.state.settings.server) return this.once(`off-${key}`, [], () => ({ state: "none" as const, why: "The LODEST4R server is switched off in Settings, and this list comes from there.", items: [] }));
    if (had && !(had.until && had.until < Date.now())) return had;
    this.kept.set(key, ASKING);
    void this.ask(key, name);
    return ASKING;
  }
  private async ask(key: string, name: Name) {
    try {
      const items = JSON.parse(await this.host.kept(`list-${key}.json`, openFile(`lists/${key}.json`), DAYS)) as Pays[];
      if (!Array.isArray(items)) throw new Error("It isn't a list.");
      this.kept.set(key, { state: "here", items });
    } catch {
      this.kept.set(key, { state: "none", why: name === "steps" ? "The single steps can't be reached right now." : "This list can't be reached right now. It is asked for again in a minute.", until: Date.now() + AGAIN, items: [] });
      setTimeout(() => this.store.refresh(), AGAIN + 500);
    }
    this.store.refresh();
  }

  list(give: Giver, name: LongListName): LongList {
    const k = this.get(give.pack.id, name);
    return this.once(`${give.pack.id}-${name}`, [k, give], () => {
      const by = new Map<string, Pays[]>();
      for (const p of k.items) { const part = p.part ?? ""; if (by.has(part)) by.get(part)!.push(p); else by.set(part, [p]); }
      const parts = [...by].map(([part, items]) => {
        const sum: Record<string, number> = {};
        // An offer can be bought many times or never, so a sum of them would mean nothing.
        if (name !== "shops") for (const p of items) for (const g of p.gives ?? []) if (g.currency) sum[g.currency] = (sum[g.currency] ?? 0) + g.amount;
        return { name: part, money: give.money(sum), pulls: pullsIn(give.pack, sum), items: items.map(give.pay) };
      });
      return { state: k.state, ...(k.why && { why: k.why }), parts };
    });
  }

  steps(give: Giver, id: string, of: "steps" | "events"): { state: LongList["state"]; parts: PartView[] } {
    const k = this.get(give.pack.id, of);
    return this.once(`${give.pack.id}-${of}/${id}`, [k, give], () => ({ state: k.state, parts: k.items.find((p) => p.id === id)?.parts?.map(give.part) ?? [] }));
  }

  /** Everything with such a name, and everything that gives something with such a name, the most first. */
  find(give: Giver, account: string, words: string, now = Date.now()): FoundPays {
    const { state } = this.store, game = give.pack.id, live = state.live?.[game], d = state.data[account], who = state.accounts.find((a) => a.id === account), wanted = plainName(words);
    if (wanted.length < 2) return { asking: false, total: 0, items: [] };
    const names = (live?.longer ?? []).map((l) => l.id), lists = names.map((n) => this.get(game, n));
    const lines = this.once(`${game}-lines`, [live?.gives, ...lists], () => [...this.lines(live?.gives ?? [], (p) => p.part ?? ""), ...lists.flatMap((k, i) => this.lines(k.items, (p) => (p.part ? `${TITLES[names[i]!]}, ${p.part}` : TITLES[names[i]!])))]);
    const on = d && who ? goingOf(give.pack, offsetOf(give.pack, who), d, live).filter((g) => begun(g, now) && !isOver(g, now) && g.gives?.length) : [];
    const running = this.lines(on.map((g): Pays => ({ id: g.id, name: g.name, group: "version", every: "once", sure: g.sure, gives: g.gives ?? [], ...(g.sources && { sources: g.sources }), ...(g.how && { how: g.how }), ...(g.parts && { parts: g.parts }) })), () => "Running now");
    return this.once(`${game}-find`, [wanted, lines, give, on.length, live], () => {
      const hits = [...running, ...lines].flatMap((l) => {
        const gift = l.gifts.filter(([w]) => w.includes(wanted)).sort(([a, x], [b, y]) => Number(b === wanted) - Number(a === wanted) || (y.most ?? y.amount) - (x.most ?? x.amount))[0]?.[1];
        const named = l.name === wanted ? 3 : l.name.startsWith(wanted) ? 2 : l.name.includes(wanted) ? 1 : 0;
        return gift || named ? [{ l, gift, named }] : [];
      });
      // Whoever types the name of a thing one can get wants to know where it comes from. Whoever types the name of a place wants that place.
      const place = (h: (typeof hits)[number]) => (h.named === 3 ? 0 : h.gift ? 2 : h.named === 2 ? 1 : 3), much = (g?: Gift) => (g ? g.most ?? g.amount : 0);
      hits.sort((a, b) => place(a) - place(b) || much(b.gift) - much(a.gift) || a.l.pay.name.localeCompare(b.l.pay.name));
      return { asking: lists.some((k) => k.state === "asking"), total: hits.length, items: hits.slice(0, MANY).map(({ l, gift }) => ({ pay: give.pay(l.pay), where: l.where, ...(gift && { gives: give.one(gift) }) })) };
    });
  }
  private lines = (items: Pays[], where: (p: Pays) => string): Line[] => items.map((p) => ({ pay: p, where: where(p), name: plainName(p.name), gifts: (p.gives ?? []).map((g) => [plainName(g.name), g]) }));
}
