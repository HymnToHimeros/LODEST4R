import { affordable } from "./calc";
import type { AccountData, BannerDef, Certainty, GamePack } from "./types";

// The long view on saving: what came in, what was spent and what was left, month by month.
// Everything is counted in pulls on the banners that share the first banner's savings.

const two = (n: number) => String(n).padStart(2, "0");
/** On this computer's calendar. */
export const monthOf = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}`; };
export const dayOf = (t: number) => `${monthOf(t)}-${two(new Date(t).getDate())}`;
const start = (month: string, more = 0) => { const [y, m] = month.split("-").map(Number); return new Date(y!, m! - 1 + more, 1).getTime(); };

export interface Month {
  month: string;
  earned?: { pulls: number; sure: Certainty; by: "record" | "savings" | "typed"; /** In pulls, most first. */ parts: { name: string; pulls: number }[]; /** Only counted from this day on. */ since?: string };
  spent?: { pulls: number; typed?: true };
  /** Pulls on banners with tickets of their own. */
  apart: number;
  /** What was there at the end of the month, or now. */
  left?: { pulls: number; sure: Certainty };
}

const main = (b: BannerDef) => !b.apart;

export function savingsLog(pack: GamePack, d: AccountData, now: number, most = 24): Month[] {
  const first = pack.banners[0];
  if (!first) return [];
  const worth = (amounts: Record<string, number>) => affordable(first, amounts);
  const price = (currency: string) => first.pays.find((p) => p.currency === currency)?.perPull;
  const spent = new Map<string, number>(), apart = new Map<string, number>();
  let oldest = Infinity;
  for (const b of pack.banners) for (const [, at, , , , sign] of d.pulls[b.id] ?? []) {
    if (sign === "free") continue;
    oldest = Math.min(oldest, at);
    const list = main(b) ? spent : apart;
    list.set(monthOf(at), (list.get(monthOf(at)) ?? 0) + 1);
  }
  const days = Object.keys(d.purse ?? {}).sort();
  const here = monthOf(now);
  const from = [Number.isFinite(oldest) ? monthOf(oldest) : here, ...Object.keys(d.log ?? {}), days[0]?.slice(0, 7) ?? here].sort()[0]!;
  const months: string[] = [];
  for (let i = 0; i < most; i++) {
    const m = monthOf(start(here, -i));
    if (m < from) break;
    months.unshift(m);
  }
  /** The savings as last seen before a day. */
  const before = (day: string) => { const at = days.findLast((x) => x < day); return at === undefined ? undefined : worth(d.purse![at]!); };
  const has = Object.keys(d.wallet).length > 0;

  const rows = months.map((month): Month => {
    const log = d.log?.[month];
    const known = log?.spent ?? (Number.isFinite(oldest) && month >= monthOf(oldest) ? spent.get(month) ?? 0 : undefined);
    const row: Month = { month, apart: apart.get(month) ?? 0, ...(known !== undefined && { spent: { pulls: known, ...(log?.spent !== undefined && { typed: true as const }) } }) };
    const end = month === here ? (has ? worth(d.wallet) : undefined) : before(`${monthOf(start(month, 1))}-01`);
    if (end !== undefined && (month === here || days.some((x) => x.startsWith(month)))) row.left = { pulls: end, sure: month === here ? "exact" : "estimated" };
    const parts = (log?.read ?? []).flatMap((e) => {
      const per = price(e.currency);
      if (!per) return [];
      return e.parts?.length ? e.parts.map(([name, n]) => ({ name, pulls: n / per })) : [{ name: e.name ?? pack.currencies.find((c) => c.id === e.currency)?.name ?? "", pulls: e.amount / per }];
    }).filter((p) => p.pulls > 0).sort((a, b) => b.pulls - a.pulls);
    if (log?.earned !== undefined) row.earned = { pulls: log.earned, sure: "exact", by: "typed", parts };
    else if (parts.length) row.earned = { pulls: Math.floor(parts.reduce((n, p) => n + p.pulls, 0) + 1e-6), sure: "exact", by: "record", parts };
    else if (end !== undefined && known !== undefined) {
      const at = before(`${month}-01`);
      const day = days.find((x) => x.startsWith(month));
      const begin = at ?? (day ? worth(d.purse![day]!) : undefined);
      if (begin !== undefined && (at !== undefined || day! < dayOf(now))) {
        // Counting from the middle of a month, only the pulls since then belong to it.
        const since = at === undefined ? new Date(`${day}T23:59:59`).getTime() : 0;
        const used = since ? pack.banners.filter(main).reduce((n, b) => n + (d.pulls[b.id] ?? []).filter((r) => r[5] !== "free" && r[1] > since && monthOf(r[1]) === month).length, 0) : known;
        row.earned = { pulls: Math.max(0, end - begin + used), sure: "estimated", by: "savings", parts: [], ...(at === undefined && { since: day! }) };
      }
    }
    return row;
  });
  // Where nobody looked at the savings back then, they follow from the month after: what was left, less what came in, plus what went out.
  for (let i = rows.length - 2; i >= 0; i--) {
    const [row, next] = [rows[i]!, rows[i + 1]!];
    if (row.left || !next.left || !next.earned || next.earned.since || !next.spent) continue;
    const pulls = next.left.pulls - next.earned.pulls + next.spent.pulls;
    if (pulls < 0) break;
    row.left = { pulls, sure: "estimated" };
  }
  return rows;
}

/** How many pulls come in during an average month, from the last whole ones. */
export function pace(rows: Month[], now: number): number | undefined {
  const whole = rows.filter((r) => r.month < monthOf(now) && r.earned && !r.earned.since).slice(-6);
  return whole.length ? whole.reduce((n, r) => n + r.earned!.pulls, 0) / whole.length : undefined;
}
