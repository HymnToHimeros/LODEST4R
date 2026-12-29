import { nextReset } from "./calc";
import { dayOf } from "./days";
import { plainName } from "./names";
import { standing } from "./rounds";
import type { About, Account, AccountData, Certainty, GamePack, CameIn, Help, ResetDef, RewardDef } from "./types";

// Savings that keep count by themselves. What was typed in stays as it is and is the starting point.
// What came in and went out since then is worked out from here, every time it is looked at. So nothing is
// missed while the computer was off, and typing in a new number starts again from that one.

const HOUR = 3_600_000;
/** Nobody hands an account over for longer than that without looking. */
const MOST = 1500;

export const offsetOf = (pack: GamePack, account: Pick<Account, "server">) => (pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!).utcOffset;

/** The reset a thing comes back with. */
export function resetOf(pack: GamePack, id: string): ResetDef | undefined {
  const by = pack.rewards?.find((r) => r.id === id)?.reset ?? pack.checklist.find((c) => c.id === id)?.reset;
  return pack.resets.find((r) => r.id === by);
}

/** When the last day of somebody's help is over: at the reset that follows it. */
export function helpEnds(pack: GamePack, offset: number, h: Help): number {
  const daily = pack.resets.find((r) => r.every === "day");
  const last = h.until ? Date.parse(h.until) + 24 * HOUR + ((daily?.hour ?? 0) - offset) * HOUR : Infinity;
  return Math.min(last, h.to ?? Infinity);
}

/** Whether it is over. Pages look at the clock only now and then, so one that was just ended may seem to end a moment from now. */
export const helpOver = (pack: GamePack, offset: number, h: Help, now: number) => now >= helpEnds(pack, offset, h) || (h.to !== undefined && h.to <= now + 5 * 60_000);

/** Whoever looks after the account right now. */
export function helpNow(pack: GamePack, offset: number, d: AccountData, now: number): Help | undefined {
  const h = d.help?.at(-1);
  // Pages look at the clock only now and then, so one that was just turned on may seem to begin a moment from now.
  return h && h.from <= now + 5 * 60_000 && !helpOver(pack, offset, h, now) ? h : undefined;
}
export const helps = (pack: GamePack, offset: number, d: AccountData, id: string, now: number) => helpNow(pack, offset, d, now)?.does.includes(id) ?? false;

/** What one round of it brings, with the person's own number for it if there is one. */
export function givesOf(pack: GamePack, r: RewardDef, h?: Help): Record<string, number> {
  const main = Object.keys(r.gives)[0], own = h?.gives?.[r.id];
  return main && own !== undefined ? { ...r.gives, [main]: own } : r.gives;
}

export interface Line { at: number; id: string; name: string; by: "help" | "done" | "code" | "event" | "record" | "pull"; gives: Record<string, number>; sure: Certainty }

/**
 * What somebody's help brings between two moments. Each thing counts when its round is over, because nobody can see when it was done.
 * If the help ends in the middle of a round, it counts on the last day. Rounds the person already ticked off are left out.
 */
export function helpLines(pack: GamePack, offset: number, d: AccountData, from: number, to: number): Line[] {
  const out: Line[] = [];
  const had = new Set<string>();
  const round = (r: ResetDef, id: string, at: number) => `${id}/${nextReset(r, offset, at)}`;
  for (const r of pack.rewards ?? []) {
    const reset = resetOf(pack, r.id);
    if (!reset) continue;
    for (const g of d.gains ?? []) if (g.id === r.id) had.add(round(reset, r.id, g.at));
    const at = d.checks[r.id], times = pack.checklist.find((c) => c.id === r.id)?.times ?? 1;
    if (at !== undefined && (d.counts[r.id] ?? times) >= times) had.add(round(reset, r.id, at));
  }
  for (const h of d.help ?? []) {
    const ends = helpEnds(pack, offset, h);
    // Ending by a change isn't the last day of anything.
    const over = h.to === undefined;
    for (const id of h.does) {
      const r = pack.rewards?.find((x) => x.id === id), reset = resetOf(pack, id);
      if (!r || !reset) continue;
      for (let t = h.from, i = 0; i < MOST && t < ends && t <= to; i++) {
        const next = nextReset(reset, offset, t);
        const when = next <= ends ? next : over ? ends : Infinity;
        const key = `${id}/${next}`;
        // Somebody looked shortly before the end, and it was still open.
        const missed = standing(reset, offset, d.rounds?.[id], next, to) === "missed";
        if (when > from && when <= to && !missed && !had.has(key)) {
          had.add(key);
          out.push({ at: when, id, name: r.name, by: "help", gives: givesOf(pack, r, h), sure: r.sure === "exact" ? "estimated" : r.sure });
        }
        t = next;
      }
    }
  }
  return out;
}

/** Was somebody else seeing to the events when one ended? */
const eventsBy = (pack: GamePack, offset: number, d: AccountData, at: number) =>
  (d.help ?? []).some((h) => h.does.includes("events") && h.from <= at && at <= helpEnds(pack, offset, h));

/** Events that ended without anybody looking, while somebody saw to them. */
export function eventLines(pack: GamePack, offset: number, d: AccountData, now: number): Line[] {
  if (!pack.rewards?.some((r) => r.id === "events")) return [];
  return (d.about.events ?? []).flatMap((e) => (e.ends <= now && !e.done && e.pays && eventsBy(pack, offset, d, e.ends)
    ? [{ at: e.ends, id: "events", name: e.name, by: "event" as const, gives: { [e.pays.currency]: e.pays.amount }, sure: "rule of thumb" as const }] : []));
}

export interface Flow {
  /** What there should be now. */
  wallet: Record<string, number>;
  /** Everything that came in and went out since the numbers were typed in or read, oldest first. */
  lines: Line[];
  /** What there was at the end of each day anything changed. */
  days: Record<string, Record<string, number>>;
  /** More was pulled than the savings could pay for, so something came in that nobody told. */
  short?: true;
}

export function flowOf(pack: GamePack, offset: number, d: AccountData, now: number): Flow {
  const wallet = { ...d.wallet };
  const start = (c: string) => (wallet[c] === undefined ? Infinity : d.walletAt?.[c] ?? Infinity);
  const first = Math.min(...Object.keys(wallet).map(start));
  if (d.still || !(first < now)) return { wallet, lines: [], days: {} };

  const read = (d.gains ?? []).filter((g) => g.by === "record");
  /** The game's own record says it better, for the time between two readings. */
  const told = (c: string, at: number) => read.some((g) => g.gives[c] !== undefined && g.from! >= start(c) && at > g.from! && at <= g.at);
  const lines: Line[] = [];
  for (const x of [...(d.gains ?? []), ...helpLines(pack, offset, d, first, now), ...eventLines(pack, offset, d, now)]) {
    const began = x.by === "record" ? (x as CameIn).from! : x.at;
    const gives = Object.fromEntries(Object.entries(x.gives).filter(([c, n]) => n > 0 && x.at <= now && (x.by === "record" ? began >= start(c) : began > start(c) && !told(c, x.at))));
    if (Object.keys(gives).length) lines.push({ at: x.at, id: x.id, name: x.name, by: x.by, gives, sure: x.sure });
  }

  const pulls: { at: number; banner: string }[] = [];
  for (const b of pack.banners) {
    const real = (d.pulls[b.id] ?? []).filter((r) => r[5] !== "free" && r[1] > first && r[1] <= now).map((r) => r[1]);
    // Pulls noted by hand show up in the history later, so each one of those stands for one noted before it was read.
    const open = [...real];
    for (const at of real) pulls.push({ at, banner: b.id });
    for (const n of d.noted ?? []) {
      if (n.banner !== b.id || n.at <= first) continue;
      for (let i = 0; i < n.count; i++) {
        const same = open.findIndex((at) => Math.abs(at - n.at) < 24 * HOUR);
        if (same >= 0) open.splice(same, 1);
        else pulls.push({ at: n.at, banner: b.id });
      }
    }
  }

  const coin = pack.banners[0]?.pays[0]?.currency;
  const days: Flow["days"] = {};
  let short = false;
  const all = [...lines.map((line) => ({ at: line.at, line })), ...pulls.map((pull) => ({ at: pull.at, pull }))].sort((a, b) => a.at - b.at);
  const done: Line[] = [];
  for (const x of all) {
    if ("line" in x) {
      for (const [c, n] of Object.entries(x.line.gives)) wallet[c] = wallet[c]! + n;
      done.push(x.line);
    } else {
      const b = pack.banners.find((y) => y.id === x.pull.banner)!;
      const mine = b.pays.filter((p) => x.at > start(p.currency));
      // How many there were is certain. What they were paid with is not written anywhere. The game takes tickets first, and only then what can be turned into them.
      const pay = mine.find((p) => p.currency !== coin && wallet[p.currency]! >= p.perPull) ?? mine.find((p) => p.currency === coin) ?? mine[0];
      if (!pay) continue;
      const takes = Math.min(wallet[pay.currency]!, pay.perPull);
      if (takes < pay.perPull) short = true;
      wallet[pay.currency] = Math.round((wallet[pay.currency]! - takes) * 100) / 100;
      done.push({ at: x.at, id: b.id, name: b.name, by: "pull", gives: { [pay.currency]: -takes }, sure: "estimated" });
    }
    days[dayOf(x.at)] = { ...wallet };
  }
  return { wallet, lines: done, days, ...(short && { short: true as const }) };
}

/** The amount of each kind of money in a line of text, such as "Coins, 60". */
export function amountsIn(pack: GamePack, texts: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  const plain = (x: string) => plainName(x).replace(/s$/, "");
  for (const t of texts.flatMap((x) => x.split(/[;+]|(?<=\d),\s(?=\D)/))) {
    const n = Number(/(\d[\d,.]*)/.exec(t)?.[1]?.replace(/\D/g, ""));
    const name = plain(t.replace(/[x×]?\s*\d[\d,.]*\s*[x×]?/, "").replace(/,\s*$/, ""));
    const c = pack.currencies.find((x) => plain(x.name) === name);
    if (c && n > 0) out[c.id] = (out[c.id] ?? 0) + n;
  }
  return out;
}

/** What the list of events shows was earned since it was last read. */
export function eventGains(pack: GamePack, offset: number, d: AccountData, fresh: NonNullable<About["events"]>, now: number): CameIn[] {
  const read = d.aboutAt.events;
  if (!read) return [];
  const gain = (name: string, currency: string, amount: number, at: number, sure: Certainty): CameIn => ({ at, id: "events", name, by: "event", gives: { [currency]: amount }, sure });
  return (d.about.events ?? []).flatMap((e) => {
    if (e.done || !e.pays) return [];
    const f = fresh.find((x) => x.name === e.name && Math.abs(x.ends - e.ends) < HOUR);
    if (!f) return e.ends <= now && pack.rewards?.some((r) => r.id === "events") && eventsBy(pack, offset, d, e.ends) ? [gain(e.name, e.pays.currency, e.pays.amount, e.ends, "rule of thumb")] : [];
    const got = f.done ? e.pays.amount : f.pays?.currency === e.pays.currency ? e.pays.amount - f.pays.amount : 0;
    // It happened after the last look, so what was typed in between may have it already.
    return got > 0 && read >= (d.walletAt?.[e.pays.currency] ?? Infinity) ? [gain(e.name, e.pays.currency, got, now, "estimated")] : [];
  });
}

/** What the game's own monthly record says came in since it was last read. Nothing if it doesn't reach back that far. */
export function recordGains(d: AccountData, months: Record<string, { currency: string; amount: number }[]>, now: number): { gains: CameIn[]; seen: NonNullable<AccountData["seen"]> } {
  const seen = { ...d.seen }, gains: CameIn[] = [];
  const fresh: Record<string, Record<string, number>> = {};
  for (const [m, list] of Object.entries(months)) for (const e of list) (fresh[e.currency] ??= {})[m] = (fresh[e.currency]![m] ?? 0) + e.amount;
  for (const [c, now_] of Object.entries(fresh)) {
    const old = seen[c];
    const last = old && Object.keys(old.months).sort().at(-1)!;
    const after = last ? Object.keys(now_).filter((m) => m >= last).sort() : [];
    const whole = after[0] === last && after.every((m, i) => !i || nextMonth(after[i - 1]!) === m);
    if (old && whole && old.at >= (d.walletAt?.[c] ?? Infinity)) {
      const amount = after.reduce((n, m) => n + now_[m]! - (old.months[m] ?? 0), 0);
      if (amount >= 0) gains.push({ at: now, from: old.at, id: "record", name: "", by: "record", gives: { [c]: amount }, sure: "exact" });
    }
    seen[c] = { at: now, months: now_ };
  }
  return { gains, seen };
}
const nextMonth = (m: string) => { const [y, n] = m.split("-").map(Number); return n === 12 ? `${y! + 1}-01` : `${y}-${String(n! + 1).padStart(2, "0")}`; };

/** Keeps the list short: readings that follow each other become one, and what is long past goes. */
export function addGains(list: CameIn[] = [], more: CameIn[], now: number): CameIn[] {
  const out = list.filter((g) => now - g.at < 400 * 24 * HOUR);
  for (const g of more) {
    const c = Object.keys(g.gives)[0]!;
    const i = g.by === "record" ? out.findIndex((x) => x.by === "record" && x.at === g.from && x.gives[c] !== undefined) : -1;
    if (i < 0) out.push(g);
    else out[i] = { ...out[i]!, at: g.at, gives: { [c]: out[i]!.gives[c]! + g.gives[c]! } };
  }
  return out;
}
