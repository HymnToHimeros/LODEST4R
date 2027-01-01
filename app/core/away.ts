import { affordable, prizes, staminaOf, withCaps } from "./calc";
import { flowOf, helpEnds, offsetOf } from "./flow";
import { momentAt, type Live } from "./live";
import { comingUp } from "./versions";
import type { Account, AccountData, Certainty, GamePack } from "./types";

// What happened while nobody was looking: what came in, what was pulled, what ran full, what left and what began.
// Only what is known gets a line. A quiet account says nothing.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface News {
  id: string;
  kind: "code" | "help" | "came" | "pulls" | "full" | "played" | "left" | "new" | "over" | "codes" | "coming" | "leaks";
  /** The thing it is about, such as a prize, a code or a stamina. */
  name: string;
  n?: number;
  /** What came in, by kind of money. */
  gives?: Record<string, number>;
  at: number;
  sure: Certainty;
  /** Something was lost by it, or is being lost right now. */
  bad?: true;
  who?: string;
}
export interface Away {
  /** Pulls the savings paid for then and now. Missing if nothing is known about one of the two. */
  pulls?: { was: number; now: number };
  news: News[];
}

const plus = (a: Record<string, number> = {}, b: Record<string, number>) => { const out = { ...a }; for (const [c, n] of Object.entries(b)) out[c] = (out[c] ?? 0) + n; return out; };

/** `told` is what the LODEST4R server says about the game, without the leaks if those are switched off. */
export function awayOf(pack: GamePack, account: Account, d: AccountData, from: number, now: number, told: Pick<Live, "codes" | "leaks" | "newcomers"> = {}): Away {
  const offset = offsetOf(pack, account), news: News[] = [];
  const inside = (t: number) => t > from && t <= now;
  const flow = flowOf(pack, offset, d, now);

  for (const [code, r] of Object.entries(d.redeemed ?? {})) if (r.how === "done" && inside(r.at)) {
    const line = flow.lines.find((l) => l.by === "code" && l.name === code);
    news.push({ id: `code ${code}`, kind: "code", name: code, at: r.at, sure: "exact", ...(line && { gives: line.gives }) });
  }
  const fresh = <T extends { since?: string }>(all: T[] = []) => all.filter((x) => x.since && inside(Date.parse(x.since)));
  const list = (kind: News["kind"], all: { name: string; since?: string }[]) => { if (all.length) news.push({ id: kind, kind, name: all.slice(0, 4).map((x) => x.name).join(", ") + (all.length > 4 ? " and more" : ""), n: all.length, at: Math.max(...all.map((x) => Date.parse(x.since!))), sure: "exact" }); };
  list("codes", fresh(told.codes).filter((c) => !d.own[`codes/${c.name}`] && !d.redeemed?.[c.name] && !(c.until && momentAt(c.until, offset) <= now)));
  list("coming", fresh(told.newcomers));
  list("leaks", fresh(told.leaks));
  // One line for each thing somebody else saw to, however many days it was.
  const groups = new Map<string, News>();
  for (const l of flow.lines) {
    if (!inside(l.at) || l.by === "code" || l.by === "pull" || l.by === "done") continue;
    const key = l.by === "record" ? "record" : `${l.by} ${l.by === "event" ? l.name : l.id}`;
    const had = groups.get(key);
    const who = l.by === "help" ? d.help?.findLast((h) => h.does.includes(l.id) && h.from <= l.at)?.who : undefined;
    groups.set(key, { id: key, kind: l.by === "help" ? "help" : "came", name: l.name, n: (had?.n ?? 0) + 1, gives: plus(had?.gives, l.gives), at: l.at, sure: l.sure, ...(who && { who }) });
  }
  news.push(...groups.values());

  for (const b of pack.banners) {
    const all = d.pulls[b.id] ?? [], drawn = all.filter((r) => inside(r[1]));
    if (!drawn.length) continue;
    news.push({ id: `pulls ${b.id}`, kind: "pulls", name: b.name, n: drawn.length, at: drawn.at(-1)![1], sure: "exact" });
    for (const c of b.counters.slice(0, 1)) for (const p of prizes(c, all)) if (inside(p.at)) news.push({ id: `prize ${b.id} ${p.at} ${p.name}`, kind: "new", name: p.name, ...(p.pulls > 0 && { n: p.pulls }), at: p.at, sure: "exact" });
  }

  const staminas = withCaps(pack.stamina, d.caps);
  for (const def of staminas) {
    const live = staminaOf(staminas, d.stamina, def.id, now);
    if (!live?.full || def.after || !inside(live.fullAt)) continue;
    const lost = Math.floor((now - live.fullAt) / 1000 / def.secondsPerPoint);
    // Where the overflow fills something else, nothing is lost.
    const spills = staminas.some((x) => x.after === def.id);
    news.push({ id: `full ${def.id}`, kind: "full", name: def.shortName ?? def.name, ...(!spills && lost > 0 && { n: lost }), at: live.fullAt, sure: "estimated", bad: true });
  }

  const played = (d.plays ?? []).filter((p) => p.away && inside(p.to));
  if (played.length) news.push({ id: "played", kind: "played", name: "", n: played.length, at: played[0]!.to, sure: played.every((p) => p.known) ? "exact" : "estimated" });
  const help = d.help?.at(-1), over = help && helpEnds(pack, offset, help);
  if (help && over && help.to === undefined && inside(over)) news.push({ id: "over", kind: "over", name: "", at: over, sure: "exact", ...(help.who && { who: help.who }) });

  for (const r of d.about.running ?? []) if (inside(r.ends)) news.push({ id: `left ${r.name}`, kind: "left", name: r.prizes[0] ?? r.name, at: r.ends, sure: "exact" });
  if (pack.versions && now - from < 60 * DAY) for (const m of comingUp(pack.versions, from)) if (inside(m.at) && m.what !== "stream") news.push({ id: `${m.what} ${m.at}`, kind: "new", name: m.what === "half" ? `The second half${m.version ? ` of version ${m.version}` : ""}` : m.version ? `Version ${m.version}` : "A new version", at: m.at, sure: m.known ? "exact" : "rule of thumb" });

  const first = pack.banners[0];
  const before = first && Object.keys(d.wallet).length > 0 && Object.values(d.walletAt ?? {}).every((t) => t <= from) ? affordable(first, flowOf(pack, offset, d, from).wallet) : undefined;
  return { ...(first && before !== undefined && { pulls: { was: before, now: affordable(first, flow.wallet) } }), news: news.sort((a, b) => Number(b.bad ?? false) - Number(a.bad ?? false) || b.at - a.at) };
}
