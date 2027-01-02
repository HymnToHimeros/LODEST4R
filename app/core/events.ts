import { momentAt, type Gift, type Happening, type Live } from "./live";
import { plainName } from "./names";
import type { About, AccountData, GamePack, Kept } from "./types";
import { comingUp } from "./versions";

// What goes on in a game, put together from three places: what the person typed in, what a connection read from the account,
// and what the LODEST4R server found on the makers' own notice boards. They are told apart by their names.
// What was typed in always wins. What the account says about being done comes before what anybody else thinks.

const DAY = 86_400_000;

/** One thing that goes on, with its moments as plain numbers. */
export interface Going extends Omit<Happening, "from" | "until" | "claim" | "ends"> {
  from?: number;
  until?: number;
  claim?: number;
  /** Nobody says when it ends, so that follows from the days of the versions. */
  guess?: true;
  by: "typed" | "account" | "server";
  done?: "account" | "ticked";
  /** What there is to earn that can be pulled with, as far as anybody says how much. By currency. */
  money: Record<string, number>;
}

/** The ones somebody takes part in. The others are only worth knowing. */
const TO_DO = new Set<Happening["kind"]>(["event", "web", "login", "gift"]);
export const isToDo = (g: Pick<Going, "kind">) => TO_DO.has(g.kind);
/** Under this an event is ticked off, kept with the other numbers of the account. */
export const eventKey = (id: string) => `event/${id}`;

/** Everything in a list of gifts that is money of the game, by its id. */
export const moneyOf = (gives: Gift[] | undefined, times = 1): Record<string, number> => {
  const sum: Record<string, number> = {};
  for (const g of gives ?? []) if (g.currency && g.amount) sum[g.currency] = (sum[g.currency] ?? 0) + g.amount * times;
  return sum;
};
/** What the first banner can be paid with. */
const pullMoney = (pack: GamePack) => pack.banners[0]?.pays.map((p) => p.currency) ?? [];
const pullable = (pack: GamePack, all: Record<string, number>) => Object.fromEntries(pullMoney(pack).flatMap((c) => (all[c] ? [[c, all[c]!]] : [])));

const dayAt = (text: string) => Date.parse(`${text}T00:00:00Z`);
/** When something is over that only names a version: "5.0", all of "7.x", or "this" one, which ran when it was written. */
function overWith(pack: GamePack, ends: string, written: number): number | undefined {
  const v = pack.versions;
  if (!v) return undefined;
  if (ends === "this") return comingUp(v, written, 1).find((m) => m.what === "version")?.at;
  const major = /^(\d+)\.x$/.exec(ends)?.[1];
  let from = 0, ours = false;
  for (const x of v.list) {
    const told = x.from ?? x.expected;
    from = told ? dayAt(told) : from + v.days * DAY;
    const fits = major ? x.name.split(".")[0] === major : x.name === ends;
    if (ours && !fits) return from;
    if (fits) ours = true;
  }
  // The last version of a long row isn't known yet, and then nobody can say when the row ends.
  return ours && !major ? from + v.days * DAY : undefined;
}

function typedOnes(pack: GamePack, list: Kept[]): Going[] {
  const coin = pullMoney(pack)[0];
  return list.map((k): Going => {
    // A day that was typed in lasts until its evening, by the clock of this computer.
    const until = k.until ? new Date(`${k.until}T23:59:59`).getTime() : NaN, amount = Number(k.amount) || 0;
    return {
      id: k.id, name: k.name, kind: "event", by: "typed", sure: "exact", ...(k.note && { how: String(k.note) }), ...(Number.isFinite(until) && { until }),
      money: coin && amount > 0 ? { [coin]: amount } : {}, ...(coin && amount > 0 && { gives: [{ name: pack.currencies.find((c) => c.id === coin)!.name, amount, currency: coin }] }),
    };
  });
}

const made = new WeakMap<About, { of: unknown[]; is: Going[] }>();
const NONE: Happening[] = [];

/** Everything that is known about, whenever it begins or ends. What ends first comes first. */
export function goingOf(pack: GamePack, offset: number, d: AccountData, live?: Live): Going[] {
  const told = live?.happenings ?? NONE, typed = d.lists.events, read = d.about.events, had = made.get(d.about);
  const of = [told, typed, d.own, offset, pack];
  if (had?.of.every((x, i) => x === of[i])) return had.is;

  const own = typedOnes(pack, typed ?? []), taken = new Set(own.map((g) => plainName(g.name)));
  const server = told.filter((h) => !taken.has(plainName(h.name))).map((h): Going => {
    const at = (m?: string) => { const t = m ? momentAt(m, offset) : NaN; return Number.isFinite(t) ? t : undefined; };
    const { from, until, claim, ends, ...rest } = h, begins = at(from), told = at(until);
    const guess = told === undefined && ends ? overWith(pack, ends, begins ?? at(h.since) ?? live!.at) : undefined, over = told ?? guess, late = at(claim);
    return { ...rest, by: "server", ...(begins !== undefined && { from: begins }), ...(over !== undefined && { until: over }), ...(late !== undefined && { claim: late }), ...(guess !== undefined && { guess: true }), money: pullable(pack, moneyOf(h.gives)) };
  });
  const all = [...own, ...server];
  for (const e of read ?? []) {
    const name = plainName(e.name), money = e.pays ? { [e.pays.currency]: e.pays.amount } : undefined;
    const mine = own.find((g) => plainName(g.name) === name);
    if (mine) { if (e.done) mine.done = "account"; continue; }
    // The same name can come round again, so the one that ends at about the same time is meant.
    const same = server.filter((g) => plainName(g.name) === name).sort((a, b) => Math.abs((a.until ?? 0) - e.ends) - Math.abs((b.until ?? 0) - e.ends))[0];
    if (same) {
      if (!e.guess || same.until === undefined) { same.until = e.ends; if (e.guess) same.guess = true; else delete same.guess; }
      if (e.done) same.done = "account";
      // The account counts what is still left of it.
      if (money) same.money = { ...same.money, ...money };
      continue;
    }
    all.push({ id: `seen-${name}`, name: e.name, kind: "event", by: "account", sure: "exact", until: e.ends, money: money ?? {}, ...(e.guess && { guess: true }), ...(e.done && { done: "account" }), ...(e.pays && { gives: [{ name: pack.currencies.find((c) => c.id === e.pays!.currency)?.name ?? "", amount: e.pays.amount, currency: e.pays.currency }] }) });
  }
  for (const g of all) if (!g.done && d.own[eventKey(g.id)]) g.done = "ticked";
  const is = all.sort((a, b) => (a.until ?? Infinity) - (b.until ?? Infinity) || a.name.localeCompare(b.name));
  made.set(d.about, { of, is });
  return is;
}

export const begun = (g: Pick<Going, "from">, now: number) => (g.from ?? 0) <= now;
/** Nothing can be had from it any more. */
export const isOver = (g: Pick<Going, "claim" | "until">, now: number) => (g.claim ?? g.until ?? Infinity) <= now;

interface Stand { begun: number; over: number; server: boolean }
const joined = new WeakMap<AccountData, Stand & { all: Going[]; is: AccountData }>();
const abouts = new WeakMap<Going[], Stand & { is: About }>();

/**
 * The account as the lists of things to do, the calendar, the reminders and the way to somebody see it: with everything that goes on, not only what a connection read.
 * Of what the server knows, only what gives something to pull with becomes something to do. Everything else waits on the page of events.
 * What is saved stays as it was, and of what is over only what the account itself knew is left, so the savings never count an event because of this.
 */
export function withEvents(pack: GamePack, offset: number, d: AccountData, live: Live | undefined, now: number): AccountData {
  if (!live?.happenings?.length && !d.lists.events?.length && !d.about.events?.length) return d;
  const all = goingOf(pack, offset, d, live), on = all.filter((g) => begun(g, now) && !isOver(g, now)), had = joined.get(d);
  const stand: Stand = {
    begun: all.filter((g) => begun(g, now)).length, over: all.filter((g) => isOver(g, now)).length,
    // What the account says runs now is better than any list. Without it, the notice boards know.
    server: !d.about.running?.some((r) => r.ends > now),
  };
  const same = (x?: Stand) => x?.begun === stand.begun && x.over === stand.over && x.server === stand.server;
  if (had?.all === all && same(had)) return had.is;
  let about = abouts.get(all);
  if (!about || !same(about)) {
    const pays = new Set(pullMoney(pack)), names = new Set(on.map((g) => plainName(g.name)));
    const events: NonNullable<About["events"]> = on.flatMap((g) => {
      const ends = g.kind === "gift" ? g.until : g.claim ?? g.until, [[currency, amount] = [], ...also] = Object.entries(g.money);
      if (!isToDo(g) || g.stays || ends === undefined || (g.by === "server" && !g.gives?.some((x) => x.currency && pays.has(x.currency)))) return [];
      return [{ name: g.name, ends, done: Boolean(g.done), id: g.id, ...(g.kind !== "event" && { kind: g.kind as "web" | "login" | "gift" }), ...(g.guess && { guess: true as const }), ...(currency && amount && { pays: { currency, amount } }), ...(also.length && { also: Object.fromEntries(also) }) }];
    });
    const past = (d.about.events ?? []).filter((e) => e.ends <= now && !names.has(plainName(e.name)));
    const running = stand.server ? on.flatMap((g) => (g.kind === "banner" && g.up?.length && g.until !== undefined ? [{ name: g.name, ends: g.until, prizes: g.up }] : [])) : [];
    about = { ...stand, is: { ...d.about, ...((events.length || d.about.events) && { events: [...past, ...events] }), ...(running.length && { running }) } };
    abouts.set(all, about);
  }
  const is = { ...d, about: about.is };
  joined.set(d, { ...stand, all, is });
  return is;
}

type Listed = NonNullable<About["events"]>[number];
/** What one of the events in that list pays towards pulls. */
export const paysOf = (e: Pick<Listed, "pays" | "also">): Record<string, number> => ({ ...(e.pays && { [e.pays.currency]: e.pays.amount }), ...e.also });
/** Two amounts of money together. */
export const addMoney = (a: Record<string, number>, b: Record<string, number>) => { const out = { ...a }; for (const [c, n] of Object.entries(b)) out[c] = (out[c] ?? 0) + n; return out; };

/** What is still to be done of them. Everything in the game's mail is collected with one press, so it is one thing to do. */
export function openEvents(d: AccountData, now: number): (Listed & { gives: Record<string, number>; ids: string[] })[] {
  const open = (d.about.events ?? []).filter((e) => !e.done && e.ends > now), mail = open.filter((e) => e.kind === "gift").sort((a, b) => a.ends - b.ends);
  const one = (e: Listed) => ({ ...e, gives: paysOf(e), ids: e.id ? [e.id] : [] });
  if (mail.length < 2) return open.map(one);
  return [...open.filter((e) => e.kind !== "gift").map(one), { ...mail[0]!, name: `${mail.length} gifts in the game's mail`, id: "mail", gives: mail.map(paysOf).reduce(addMoney, {}), ids: mail.flatMap((e) => (e.id ? [e.id] : [])) }];
}
