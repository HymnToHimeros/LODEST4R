import type { PayFolder, PaySource, PayView, RewardsView } from "../../design/screens/types";
import { goingOf } from "../core/events";
import { offsetOf } from "../core/flow";
import type { Longer, Pays } from "../core/live";
import { gotKey, gotOf, versionPays, type From, type PaySource as Source } from "../core/pays";
import type { Pictures } from "../core/pictures";
import type { Account, AccountData, AppState, Certainty, GamePack } from "../core/types";
import { freshOf, giverOf } from "./events";
import { often, type Giver } from "./gifts";
import { amount, list, SURE } from "./words";

// Fills the page of rewards: what one version gives, what comes round again and again, and everything that is there only once.

const ONCE: [group: Pays["group"], name: string][] = [["story", "Story"], ["exploring", "Exploring"], ["achievements", "Achievements"], ["firsts", "First times"]];
const AGAIN: [group: Pays["group"], name: string][] = [["day", "Every day"], ["week", "Every week"], ["rounds", "Endgame"], ["version", "Every month or version"]];

/** A record such as "All World Quests" stands for a whole part of a long list. */
function standsFor(p: Pays): From | undefined {
  if (p.group === "achievements" && p.id === "achievements") return { list: "achievements" };
  return p.id.startsWith("quests-") ? { list: "quests", part: p.name.replace(/^All /, "") } : undefined;
}

/** Headed by the part each belongs to, in the order in which they come. What has no part comes first. */
export function shelvesOf<T extends { part?: string }>(items: T[], view: (x: T) => PayView): { name: string; items: PayView[] }[] {
  const by = new Map<string, PayView[]>();
  for (const x of [...items.filter((i) => !i.part), ...items.filter((i) => i.part)]) by.set(x.part ?? "", [...(by.get(x.part ?? "") ?? []), view(x)]);
  return [...by].map(([name, items]) => ({ name, items }));
}

/** What lies in a folder: the few precious things in it, and not what comes by the thousand. */
function lying(of: PayView[]): string[] {
  const all = of.flatMap((p) => p.gives.filter((g) => g.pic)), few = all.filter((g) => /^\d?\d$/.test(g.much ?? ""));
  return [...new Set((few.length ? few : all).map((g) => g.pic!))].slice(0, 3);
}

const views = new WeakMap<Giver, { longer: unknown; kept: WeakMap<Pays, PayView> }>();
/** The same view for as long as the record, its pictures and the names of the long lists stay the same. */
function viewer(give: Giver, lists: Longer[] | undefined) {
  const had = views.get(give), { kept } = had && had.longer === lists ? had : { kept: new WeakMap<Pays, PayView>() }, longer = new Set(lists?.map((l) => l.id as string));
  views.set(give, { longer: lists, kept });
  return (p: Pays): PayView => {
    let v = kept.get(p);
    if (!v) {
      const from = standsFor(p), { once, ...rest } = give.pay(p);
      // Nobody has done all achievements at once, so those are ticked part by part.
      v = { ...rest, ...(once && from?.list !== "achievements" && { once }), ...(from && longer.has(from.list) && { each: from as PayView["each"] }) };
      kept.set(p, v);
    }
    return v;
  };
}

export function rewardsView(state: AppState, pack: GamePack, account: Account, d: AccountData, now: number, pics?: Pictures): RewardsView {
  const live = state.live?.[pack.id], give = giverOf(pack, pics), longer = new Map((live?.longer ?? []).map((l) => [l.id, l])), view = viewer(give, live?.longer);
  const all = [...(live?.gives ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), of = (group: Pays["group"]) => all.filter((p) => p.group === group);
  const v = versionPays(pack, live, goingOf(pack, offsetOf(pack, account), d, live), now), sum = v.sources.reduce((n, s) => n + give.pulls(s.gives), 0);
  const source = (s: Source): PaySource => {
    const p = all.find((x) => x.id === s.id), pulls = give.pulls(s.gives);
    return { id: s.id, name: s.name, often: p ? often(p) : "", pulls: pulls >= 1 ? give.words(pulls) : `less than one ${pack.pullWords[0]}`, money: give.money(s.gives), share: sum ? pulls / sum : 0, sure: SURE[s.sure], ...(p ? { pay: view(p) } : { page: "events" as const }) };
  };

  const whole = { pulls: 0, got: 0 }, gone = (got: number, of: number) => (got ? `${got >= 1 ? `About ${give.words(got)}` : `Less than one ${pack.pullWords[0]}`} of ${Math.floor(of)} ticked off` : "");
  const folder = ([id, name]: [Pays["group"], string]): PayFolder[] => {
    const items = of(id);
    if (!items.length) return [];
    // What every character gives once for itself is no part of the sum, because nobody can say how many there will be.
    const counted = items.filter((p) => p.times !== 0).map(view), pulls = counted.reduce((n, p) => n + p.pulls, 0), shelves = shelvesOf(items, view);
    const many = longer.get(id === "story" ? "quests" : "achievements"), names = shelves.map((s) => s.name).filter(Boolean);
    const got = counted.reduce((n, p) => n + Math.max(0, gotOf(d.own, p.each ? gotKey(undefined, p.each) : gotKey(p.id))), 0), sums: Record<string, number> = {};
    for (const p of items) if (p.times !== 0) for (const g of p.gives ?? []) if (g.currency) sums[g.currency] = (sums[g.currency] ?? 0) + g.amount;
    whole.pulls += pulls; whole.got += got;
    return [{
      id, name, shelves, money: give.money(sums), pulls: pulls >= 1 ? give.words(pulls) : "", pics: lying(counted),
      note: (id === "story" || id === "achievements") && many ? `${amount(many.count)} ${many.name}` : names.length > 1 ? list([...names.slice(0, 3), ...(names.length > 3 ? [`${names.length - 3} more`] : [])]) : items.length === 1 ? items[0]!.name : `${items.length} of them`,
      got: pulls ? Math.min(1, got / pulls) : 0, has: gone(got, pulls),
    }];
  };
  const once = ONCE.flatMap(folder), sure = v.sources.map((s) => s.sure), worst: Certainty = sure.every((s) => s === "exact") ? "exact" : "estimated";
  return {
    version: { name: v.name, days: `${v.days} days`, pulls: sum >= 1 ? give.words(sum) : "", sure: SURE[worst], sources: v.sources.map(source) },
    again: AGAIN.flatMap(([id, name]) => { const items = of(id).map(view); return items.length ? [{ name, items }] : []; }),
    once, whole: { pulls: whole.pulls >= 1 ? give.words(whole.pulls) : "", got: whole.pulls ? Math.min(1, whole.got / whole.pulls) : 0, has: gone(whole.got, whole.pulls) }, passes: shelvesOf(of("passes"), view), stamina: shelvesOf(of("stamina"), view),
    ...(longer.has("shops") && { shops: longer.get("shops")!.count }),
    read: all.length ? freshOf(state, pack.id, now).replace("from the makers' own notice boards", "from the games' own number tables") : freshOf(state, pack.id, now),
  };
}
