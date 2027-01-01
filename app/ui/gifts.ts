import type { GiftView, KnownFrom, PartView, PayView } from "../../design/screens/types";
import { pullsIn } from "../core/goal";
import { moneyOf } from "../core/events";
import type { Gift, Part, Pays, Place, Sure } from "../core/live";
import type { Pictures } from "../core/pictures";
import { said } from "../core/said";
import type { GamePack } from "../core/types";
import { amount, count, list, SURE } from "./words";

// Says what something gives: each thing with its picture, and all of it together in pulls.

/** Puts what something gives into words and pictures, for one game. */
export class Giver {
  private made = new WeakMap<Gift, GiftView>();
  private main: Set<string>;
  constructor(readonly pack: GamePack, readonly pics?: Pictures) { this.main = new Set(pack.banners[0]?.pays.map((p) => p.currency)); }

  /** The picture of anything that can be got, whatever it is. */
  pic = (name: string) => this.pics?.thing(name) ?? this.pics?.gear(name) ?? this.pics?.person(name)?.face;
  private coin = (id?: string) => this.pack.currencies.find((c) => c.id === id)?.name;

  one = (g: Gift): GiftView => {
    let v = this.made.get(g);
    if (!v) {
      const sign = g.currency && this.pics?.signs?.[g.currency] ? g.currency : undefined, pic = sign ? undefined : this.pic(g.name), much = g.most ? (g.amount ? `${amount(g.amount)} to ${amount(g.most)}` : `up to ${amount(g.most)}`) : g.amount ? amount(g.amount) : undefined;
      v = { name: g.amount === 1 && !g.most ? g.name : this.coin(g.currency) ?? g.name, ...(much && { much }), ...(sign && { sign }), ...(pic && { pic }) };
      this.made.set(g, v);
    }
    return v;
  };
  /** What can be pulled with comes first, then the other money, then the rest as it was. */
  all = (gives: Gift[] = []): GiftView[] => {
    const place = (g: Gift) => (g.currency && this.main.has(g.currency) ? 0 : g.currency ? 1 : 2);
    return gives.map((g, i) => [g, i] as const).sort(([a, i], [b, j]) => place(a) - place(b) || i - j).map(([g]) => this.one(g));
  };
  /** "620 Primogems and 2 Intertwined Fates". Empty if nothing in it can be pulled with. */
  money = (sum: Record<string, number>, all = false): string => {
    const coins = this.pack.currencies.filter((c) => (sum[c.id] ?? 0) > 0 && (all || this.main.has(c.id)));
    return list(coins.slice(0, 3).map((c) => `${amount(Math.round(sum[c.id]!))} ${c.name}`));
  };
  pulls = (sum: Record<string, number>) => pullsIn(this.pack, sum);
  /** "about 57 wishes". */
  words = (pulls: number) => { const n = Math.floor(pulls); return count(n, this.pack.pullWords[0], this.pack.pullWords[1]); };
  part = (p: Part): PartView => ({ name: p.name, gives: this.all(p.gives), ...(p.how && { how: p.how }), ...(p.needs && { needs: p.needs }) });

  pay = (p: Pays): PayView => {
    const sum = moneyOf(p.gives), money = this.money(sum), other = this.money(sum, true) || (p.gives?.[0] ? [this.one(p.gives[0]).much, this.one(p.gives[0]).name].filter(Boolean).join(" ") : "");
    return {
      id: p.id, name: p.name, often: often(p), gives: this.all(p.gives), money, pulls: this.pulls(sum), ...known(p),
      ...(!money && other && { other }), ...(p.costs?.length && { costs: this.all(p.costs) }), ...(p.how && { how: p.how }), ...(p.needs && { needs: p.needs }),
      ...(p.parts?.length && { parts: p.parts.map(this.part) }), ...(p.steps && { steps: p.steps }), ...(p.every === "once" && p.times === undefined && p.group !== "passes" && p.group !== "shops" && { once: true }),
    };
  };
}

const ROUNDS: Record<number, string> = { 14: "Every two weeks", 21: "Every three weeks", 28: "Every four weeks", 42: "Every six weeks" };
/** How often it can be had. */
export function often(p: Pick<Pays, "every" | "times" | "group">): string {
  // What every character has for itself is there as often as there are characters.
  if (p.times === 0) return p.every === "once" && (p.group === "firsts" || p.group === "exploring") ? "Once with each" : "As often as you like";
  const every = { day: "Every day", week: "Every week", month: "Every month", version: "Once per version", once: "Once" }[p.every as "day"] ?? ROUNDS[p.every as number] ?? `Every ${p.every} days`;
  return p.times && p.times > 1 ? (p.every === "once" ? `${amount(p.times)} times in all` : `${every}, up to ${amount(p.times)} times`) : every;
}

const site = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
/** How sure it is, where it stands and when somebody last looked. */
export const known = (x: { sure: Sure; sources?: Place[]; seen?: string }): KnownFrom => ({ sure: SURE[x.sure], from: (x.sources ?? []).map((s) => ({ name: s.name || site(s.url), url: s.url })), ...(x.seen && { seen: said(`${x.seen}T12:00:00`, { day: "numeric", month: "long" }) }) });
