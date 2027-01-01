import { affordable, comesBack, nextReset, notOpen, runKey } from "./calc";
import { helpEnds, helpLines, helpNow, offsetOf, resetOf } from "./flow";
import { chanceCurve, pullsFor, type Wish } from "./luck";
import { openEvents } from "./events";
import { plainName } from "./names";
import { comingUp } from "./versions";
import type { Account, AccountData, BannerDef, Certainty, CounterDef, GamePack } from "./types";

// The way to somebody one wants: what is saved, what comes in on the way there, and what would close the gap.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Rounds that have to be known before a habit says more than "every time". */
const ENOUGH = 5;
const LOOK = 14;

export interface Wanted { b: BannerDef; c: CounterDef; key: string }

/** Whether somebody can save for exactly this prize. Without a lost chance there is nothing to say under `featured`. */
export const aimable = (c: CounterDef) => Boolean(c.featured || c.onlyFeatured);

/** Every banner paid for with the same savings as the first one. */
export function wantable(pack: GamePack): Wanted[] {
  const first = pack.banners[0];
  if (!first) return [];
  return pack.banners.filter((b) => JSON.stringify(b.pays) === JSON.stringify(first.pays)).flatMap((b) => b.counters.filter(aimable).map((c) => ({ b, c, key: `${b.id}/${c.id}` })));
}

/** Nothing chosen yet means one of the first. */
export const copiesOf = (d: AccountData, all: Wanted[], key: string) => d.wish?.[key] ?? (!d.wish && key === all[0]?.key ? 1 : 0);

/** Where so many pulls make it certain, that works once for each banner. Whoever has it already waits for the next one, and on a `later` banner that count starts from nothing. */
export const wishesOf = (d: AccountData, all: Wanted[], later = false): Wish[] => all.map(({ b, c, key }) => ({
  counter: c, since: d.counters[key] ?? 0, sure: d.guaranteed[key] ?? false, copies: copiesOf(d, all, key), ...(c.featured?.within && { run: later || d.guaranteed[runKey(b)] ? 0 : d.counters[runKey(b)] ?? 0 }),
}));

/** Whether the one somebody saves for comes on another banner than the one running now. */
export function comesLater(pack: GamePack, d: AccountData, now: number, until?: number): boolean {
  if (!d.aim) return false;
  const running = (d.about.running ?? []).filter((r) => r.ends > now);
  if (running.length) return !running.some((r) => r.prizes.some((p) => plainName(p) === plainName(d.aim!.name)));
  // Nobody said what runs now, so the day has to tell.
  return until !== undefined && pack.versions !== undefined && comingUp(pack.versions, now).some((m) => m.what !== "stream" && m.at <= until);
}

export interface Source {
  id: string;
  name: string;
  /** once: it is open now and pays once. keeps: it comes back until the day. help: somebody else sees to it. */
  kind: "once" | "keeps" | "help";
  gives: Record<string, number>;
  sure: Certainty;
  /** How many times until then. */
  times?: number;
  /** How often it really was done lately, where that is known. */
  habit?: { done: number; of: number };
  ends?: number;
  /** Left out by the person. */
  off?: true;
}

export interface Way {
  name: string;
  /** The banner is running, so this is when it leaves. */
  runs?: true;
  /** Nothing if no day is known. */
  until?: number;
  wallet: Record<string, number>;
  odds: number;
  /** Pulls it takes for these odds. */
  need: number;
  most: number;
  saved: number;
  /** With what comes back until then, and with everything that is open as well. */
  kept: number;
  all: number;
  sources: Source[];
  chance: (pulls: number) => number;
  /** When there will be enough at this pace, if no day is set or it comes too late. */
  when?: number;
}

const add = (a: Record<string, number>, b: Record<string, number>) => { const out = { ...a }; for (const [c, n] of Object.entries(b)) out[c] = (out[c] ?? 0) + n; return out; };
const times = (a: Record<string, number>, n: number) => Object.fromEntries(Object.entries(a).map(([c, x]) => [c, x * n]));
/** The day is over when the next one begins on this account's server. */
const endOf = (day: string, pack: GamePack, offset: number) => { const t = Date.parse(`${day}T00:00:00Z`); return Number.isFinite(t) ? t + ((pack.resets.find((r) => r.every === "day")?.hour ?? 0) - offset) * HOUR : undefined; };

/** Of the last rounds that are over, how many were done. Only from the first one anything is known about. */
export function habitOf(pack: GamePack, offset: number, d: AccountData, id: string, now: number): { done: number; of: number } | undefined {
  const reset = resetOf(pack, id);
  const all = (d.gains ?? []).filter((g) => g.id === id && g.by === "done");
  if (!reset || !all.length) return undefined;
  const rounds = new Set(all.map((g) => nextReset(reset, offset, g.at)));
  const here = nextReset(reset, offset, now);
  const list: number[] = [];
  for (let t = nextReset(reset, offset, Math.min(...all.map((g) => g.at))); t < here && list.length < 400; t = nextReset(reset, offset, t)) list.push(t);
  const last = list.slice(-LOOK);
  return last.length ? { done: last.filter((t) => rounds.has(t)).length, of: last.length } : undefined;
}

/** What brings pulls between now and then. `lying` is what still lies around by the marks on the map, in the main money. */
export function sourcesOf(pack: GamePack, offset: number, d: AccountData, now: number, until: number, lying = 0): Source[] {
  const first = pack.banners[0];
  if (!first) return [];
  const counts = (g: Record<string, number>) => first.pays.some((p) => (g[p.currency] ?? 0) > 0);
  const off = (id: string) => d.plan.without?.includes(id) && { off: true as const };
  const out: Source[] = [];
  const help = helpNow(pack, offset, d, now);
  const helped = help ? Math.min(until, helpEnds(pack, offset, help)) : now;

  const byHelp = new Map<string, Source>();
  for (const l of help ? helpLines(pack, offset, d, now, helped) : []) {
    const had = byHelp.get(l.id);
    byHelp.set(l.id, { id: `help-${l.id}`, name: l.name, kind: "help", gives: add(had?.gives ?? {}, l.gives), sure: l.sure, times: (had?.times ?? 0) + 1, ...off(`help-${l.id}`) });
  }
  out.push(...[...byHelp.values()].filter((s) => counts(s.gives)));

  const trials = (d.about.trials ?? []).filter((t) => t.ends > now);
  const matched = new Set<string>();
  for (const r of pack.rewards ?? []) {
    const reset = resetOf(pack, r.id), item = pack.checklist.find((c) => c.id === r.id);
    if (!reset || !counts(r.gives)) continue;
    // Something that is paid for only counts if the person says they have it.
    if (!item && !(r.income && d.plan.from.includes(r.income))) continue;
    const from = help?.does.includes(r.id) ? helped : now;
    if (from >= until) continue;
    const at = d.checks[r.id];
    const trial = trials.find((t) => plainName(t.name).startsWith(plainName(reset.name)));
    if (trial) matched.add(trial.name);
    const here = nextReset(reset, offset, from);
    const done = (item && at !== undefined && comesBack(item, pack.resets, offset, at) > from && (d.counts[r.id] ?? item.times ?? 1) >= (item.times ?? 1)) || (from === now && trial !== undefined && trial.done >= (r.paid ?? trial.of));
    // One that runs right now is something to do, not something that will come.
    const long = reset.every === "month" || reset.every === "days";
    // One that isn't open yet is still to come.
    const open = long && from === now && (trial !== undefined || !notOpen(reset, offset, now));
    if (open && !done) out.push({ id: r.id, name: r.name, kind: "once", gives: trial ? times(r.gives, 1 - Math.min(1, trial.done / (r.paid ?? trial.of))) : r.gives, sure: r.sure === "exact" && trial?.done ? "estimated" : r.sure, ends: trial?.ends ?? here, ...off(r.id) });
    let n = done || open ? 0 : 1;
    for (let t = here; t < until && n < 1500; t = nextReset(reset, offset, t)) n++;
    if (!n) continue;
    const habit = item && habitOf(pack, offset, d, r.id, now);
    const known = habit && habit.of >= ENOUGH ? habit : undefined;
    const id = long ? `${r.id}-later` : r.id;
    out.push({ id, name: r.name, kind: "keeps", gives: times(r.gives, known ? (n * known.done) / known.of : n), sure: known || r.sure !== "exact" ? "estimated" : r.sure, times: n, ...(known && { habit: known }), ...off(id) });
  }
  // Whatever comes in every day without being anything to do.
  for (const i of pack.income ?? []) if (d.plan.from.includes(i.id) && !pack.rewards?.some((r) => r.income === i.id)) out.push({ id: `income-${i.id}`, name: i.name, kind: "keeps", gives: { [first.pays[0]!.currency]: i.perDay * Math.max(0, Math.floor((until - now) / DAY)) }, sure: "estimated", ...off(`income-${i.id}`) });

  for (const e of help?.does.includes("events") ? [] : openEvents(d, now)) {
    if (!counts(e.gives)) continue;
    const id = e.id === "mail" ? "event-mail" : `event-${plainName(e.name)}`;
    out.push({ id, name: e.name, kind: "once", gives: e.gives, sure: e.guess ? "estimated" : "exact", ends: e.ends, ...off(id) });
  }
  if (lying > 0) out.push({ id: "chests", name: "Chests still on your map", kind: "once", gives: { [first.pays[0]!.currency]: lying }, sure: "rule of thumb", ...off("chests") });
  if (d.plan.extra > 0) out.push({ id: "extra", name: "Extra you expect", kind: "keeps", gives: { [first.pays[0]!.currency]: d.plan.extra }, sure: "estimated", ...off("extra") });
  return out;
}

const curves = new Map<string, number[]>();
/** The same sum is asked for every few seconds. */
export function curveOf(pack: GamePack, wishes: Wish[]): number[] {
  if (!wishes.some((w) => w.copies > 0)) return [];
  const key = `${pack.id} ${pack.version} ${JSON.stringify(wishes.map((w) => [w.since, w.sure, w.copies, w.run]))}`;
  const had = curves.get(key);
  if (had) return had;
  const made = chanceCurve(wishes);
  if (curves.size > 40) curves.delete(curves.keys().next().value!);
  curves.set(key, made);
  return made;
}

export const NINE = 0.9;

/** Nothing until somebody is chosen. `wallet` is what there is now, with everything counted by itself. */
export function wayTo(pack: GamePack, account: Pick<Account, "server">, d: AccountData, now: number, wallet: Record<string, number> = d.wallet, lying = 0): Way | undefined {
  const first = pack.banners[0], all = wantable(pack);
  if (!d.aim || !first || !all.length) return undefined;
  const offset = offsetOf(pack, account);
  const running = (d.about.running ?? []).filter((r) => r.ends > now && r.prizes.some((p) => plainName(p) === plainName(d.aim!.name))).sort((a, b) => a.ends - b.ends)[0];
  const day = d.plan.until ? endOf(d.plan.until, pack, offset) : undefined;
  const until = running?.ends ?? (day && day > now ? day : undefined);
  const curve = curveOf(pack, wishesOf(d, all, comesLater(pack, d, now, until)));
  if (!curve.length) return undefined;
  const odds = d.aim.odds ?? NINE;
  const most = curve.length - 1;
  const need = odds >= 1 ? most : pullsFor(curve, odds);
  const have = (more: Source[]) => affordable(first, more.filter((s) => !s.off).reduce((w, s) => add(w, s.gives), { ...wallet }));
  const sources = until ? sourcesOf(pack, offset, d, now, until, lying) : [];
  const saved = affordable(first, wallet), kept = have(sources.filter((s) => s.kind !== "once")), sum = have(sources);

  // The first day on which what keeps coming is enough. Two years ahead says nothing any more, and nobody has to know if the day is made.
  let when: number | undefined;
  if (saved < need && (!until || sum < need)) {
    const enough = (days: number) => have(sourcesOf(pack, offset, d, now, now + days * DAY, lying)) >= need;
    if (enough(730)) { let low = 0, high = 730; while (high - low > 1) { const mid = (low + high) >> 1; if (enough(mid)) high = mid; else low = mid; } when = now + high * DAY; }
  }
  return {
    name: d.aim.name, ...(running && { runs: true as const }), ...(until && { until }), wallet, odds, need, most, saved, kept, all: sum, sources,
    chance: (n) => curve[Math.max(0, Math.min(n, most))] ?? 0, ...(when !== undefined && { when }),
  };
}

/** Pulls there will be by a day, if everything that comes back is kept up. The same sum as on the way to somebody. */
export function savedBy(pack: GamePack, offset: number, d: AccountData, now: number, wallet: Record<string, number>, until: number): number {
  const first = pack.banners[0];
  if (!first) return 0;
  // What is expected once has to be there by the day that was picked, not before.
  const picked = d.plan.until ? endOf(d.plan.until, pack, offset) : undefined;
  const come = until > now ? sourcesOf(pack, offset, d, now, until).filter((s) => !s.off && s.kind !== "once" && (s.id !== "extra" || (picked !== undefined && until >= picked))) : [];
  return affordable(first, come.reduce((w, s) => add(w, s.gives), { ...wallet }));
}

/** How many pulls something is worth on its own, to a tenth. */
export const worthIn = (pack: GamePack, gives: Record<string, number>) => Math.round(pullsIn(pack, gives) * 10) / 10;
/** The same down to the smallest coin, for what is added up. */
export const pullsIn = (pack: GamePack, gives: Record<string, number>) => (pack.banners[0]?.pays ?? []).reduce((n, p) => n + (gives[p.currency] ?? 0) / p.perPull, 0);
