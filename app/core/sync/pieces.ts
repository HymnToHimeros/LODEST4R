import { dropHeard, mergePulls, nextReset } from "../calc";
import { offsetOf, resetOf } from "../flow";
import { COUNTED, noMarks, type MapMarks } from "../map";
import { checkPack } from "../pack";
import { emptyData } from "../state";
import type { About, Account, AccountData, AppState, GamePack, PullRecord, SafeLogin, Settings } from "../types";

// What is saved, cut into small pieces, so that two devices can change different things at the same time and both stay.
// A piece is whatever only makes sense as a whole: a number with the moment it was typed, one goal, one pull.
// Pieces lie in papers: "self" and "journal", and "now", "pulls", "about" and "map" for each account. A paper is what goes to the server at once.

/** What stands in one paper, by the name of each piece. */
export type Values = Record<string, unknown>;
type Obj = Record<string, any>;
type Put = (name: string, value: unknown) => void;
type Got = [name: string, value: any][];
/** How one field is cut, and put together again. */
interface Cut { out(v: any, put: Put): void; back(got: Got): any }

const safe = (s: string) => s.replace(/[%/]/g, encodeURIComponent);

const whole: Cut = { out: (v, put) => put("", v), back: (got) => got[0]![1] };
/** Things by name. */
const each = (inner: Cut = whole): Cut => ({
  out: (v, put) => { for (const [k, x] of Object.entries(v)) if (x != null) inner.out(x, (n, y) => put(n ? `${safe(k)}/${n}` : safe(k), y)); },
  back: (got) => {
    const all = new Map<string, Got>();
    for (const [n, v] of got) {
      const i = n.indexOf("/"), k = decodeURIComponent(i < 0 ? n : n.slice(0, i));
      if (!all.has(k)) all.set(k, []);
      all.get(k)!.push([i < 0 ? "" : n.slice(i + 1), v]);
    }
    return Object.fromEntries([...all].map(([k, g]) => [k, inner.back(g)]));
  },
});
/** A list of things that have a name of their own. How they stand is one more piece, "*", unless `sort` says it. */
const items = (name: (x: any) => string | number, sort?: (a: any, b: any) => number): Cut => ({
  out: (v: any[], put) => { for (const x of v) put(safe(String(name(x))), x); if (!sort) put("*", v.map((x) => String(name(x)))); },
  back: (got) => {
    const all = new Map(got.filter(([n]) => n !== "*").map(([n, x]) => [decodeURIComponent(n), x]));
    if (sort) return [...all.values()].sort(sort);
    const order = (got.find(([n]) => n === "*")?.[1] ?? []) as string[];
    return [...new Set([...order.filter((n) => all.has(n)), ...all.keys()])].map((n) => all.get(n));
  },
});
/** Names without anything more to say about them. */
const names: Cut = { out: (v: string[], put) => { for (const x of v) put(safe(x), 1); }, back: (got) => got.map(([n]) => decodeURIComponent(n)) };
/** There are thousands of pulls, so the number isn't written twice. */
const pulls: Cut = { out: (v: PullRecord[], put) => { for (const [id, ...rest] of v) put(safe(id), rest); }, back: (got) => mergePulls([], got.map(([n, rest]) => [decodeURIComponent(n), ...rest] as unknown as PullRecord)) };

const id = (x: Obj) => x.id, at = (x: Obj) => x.at, from = (x: Obj) => x.from;
const rising = (f: (x: Obj) => number) => (a: Obj, b: Obj) => f(a) - f(b);

const SPEC: Record<string, Record<string, Cut>> = {
  self: { packs: each(), account: each(each()), order: whole, settings: each(), art: each(each()), tempo: each(), pace: each(), route: whole, finds: items((f) => `${f.packId} ${f.url}`, (a, b) => b.when - a.when), clashes: items(id, rising(at)), safe: each() },
  journal: { journal: items(id, rising(from)) },
  now: {
    stamina: each(), cap: each(), wallet: each(), count: each(), check: each(),
    own: each(), lists: each(items(id)), typedPieces: items(id), goals: items(id), wants: each(), cover: whole, wish: each(), plan: whole, aim: whole, still: whole,
    help: items(from, rising(from)), noted: items(at, rising(at)), wasted: each(each()), plays: items(id, (a, b) => b.to - a.to), gains: items((g) => `${g.at} ${g.id} ${Object.keys(g.gives)}`, rising(at)),
    rounds: each(items((r) => r.ends, rising((r) => r.ends))), heard: whole, seen: each(), log: each(each()), redeemed: each(), purse: each(),
    // Whatever a newer version adds and nobody thought of here travels as a whole.
    etc: each(),
  },
  pulls: { pulls: each(pulls) },
  about: { owned: items(id), areas: items(id), needs: items(id), read: each(), rest: each() },
  map: { said: each(), seen: names, own: items(id), kinds: each(), sheets: items(id), ways: whole, left: whole },
};

function cut(kind: string, o: Obj): Values {
  const out: Values = {};
  for (const [f, c] of Object.entries(SPEC[kind]!)) if (o[f] != null) c.out(o[f], (n, v) => { out[n ? `${f}/${n}` : f] = v; });
  return out;
}
function paste(kind: string, v: Values): Obj {
  const all: Record<string, Got> = {};
  for (const [k, x] of Object.entries(v)) { const i = k.indexOf("/"), f = i < 0 ? k : k.slice(0, i); if (x != null && Object.hasOwn(SPEC[kind]!, f)) (all[f] ??= []).push([i < 0 ? "" : k.slice(i + 1), x]); }
  return Object.fromEntries(Object.entries(all).map(([f, got]) => [f, SPEC[kind]![f]!.back(got)]));
}

// ------------------------------------------------------------------ an account in a game

/** What belongs together is one piece: a number, where it came from, and what was found beside it. */
const TOGETHER: Record<string, Record<string, keyof AccountData>> = {
  stamina: { now: "stamina", found: "pending" },
  cap: { n: "caps", read: "capsRead" },
  wallet: { n: "wallet", at: "walletAt", read: "walletRead", found: "walletPending" },
  count: { n: "counters", sure: "guaranteed", read: "counted", found: "countPending" },
  check: { at: "checks", n: "counts", read: "backRead" },
};
const OWN_PAPER = ["pulls", "about", "aboutAt", "map"];
const LISTS = ["owned", "areas", "needs"] as const;
const PARTS = Object.values(TOGETHER).flatMap((t) => Object.values(t) as string[]);
const KNOWN = new Set([...Object.keys(SPEC.now!).filter((f) => !(f in TOGETHER)), ...OWN_PAPER, ...PARTS]);

function nowOf(d: AccountData): Obj {
  const o: Obj = { ...Object.fromEntries(Object.entries(d).filter(([k]) => KNOWN.has(k) && !OWN_PAPER.includes(k) && !PARTS.includes(k))), etc: Object.fromEntries(Object.entries(d).filter(([k]) => !KNOWN.has(k))) };
  for (const [name, t] of Object.entries(TOGETHER)) {
    const all: Obj = {};
    for (const [n, f] of Object.entries(t)) for (const [k, v] of Object.entries((d[f] ?? {}) as Obj)) (all[k] ??= {})[n] = v;
    o[name] = all;
  }
  return o;
}
function withNow(d: AccountData, { etc, ...o }: Obj): AccountData {
  const empty = emptyData() as unknown as Obj;
  const out: Obj = { ...empty, ...etc, ...Object.fromEntries(Object.entries(o).filter(([k]) => !(k in TOGETHER))), ...Object.fromEntries(OWN_PAPER.flatMap((k) => (k in d ? [[k, (d as unknown as Obj)[k]]] : []))) };
  for (const [name, t] of Object.entries(TOGETHER)) for (const [n, f] of Object.entries(t)) {
    const all = Object.entries((o[name] ?? {}) as Obj).filter(([, v]) => v[n] != null).map(([k, v]) => [k, v[n]]);
    if (all.length || f in empty) out[f] = Object.fromEntries(all);
  }
  return out as unknown as AccountData;
}

const aboutOf = ({ about, aboutAt }: AccountData): Obj => ({
  ...Object.fromEntries(LISTS.map((k) => [k, about[k]])),
  read: Object.fromEntries(LISTS.map((k) => [k, aboutAt[k]])),
  rest: Object.fromEntries(Object.entries(about).filter(([k, v]) => v != null && !(LISTS as readonly string[]).includes(k)).map(([k, is]) => [k, { at: aboutAt[k as keyof About], is }])),
});
function withAbout(d: AccountData, o: Obj): AccountData {
  const rest = Object.entries((o.rest ?? {}) as Record<string, { at?: number; is: unknown }>);
  return { ...d, about: { ...Object.fromEntries(LISTS.flatMap((k) => (o[k] ? [[k, o[k]]] : []))), ...Object.fromEntries(rest.map(([k, v]) => [k, v.is])) }, aboutAt: { ...o.read, ...Object.fromEntries(rest.flatMap(([k, v]) => (v.at ? [[k, v.at]] : []))) } };
}

/** How the pins lie over the game, the map that was open and whatever looks at the screen belong to each PC alone. */
const mapOf = ({ said, seen, own, kinds, sheets, assume, showFound, asked, left, within, alone, counted }: MapMarks): Obj => ({
  said, seen, own, kinds, sheets, ways: { assume, showFound, asked },
  ...(counted === COUNTED && Object.keys(left).length && { left: { left, within, alone, counted } }),
});
function withMap(d: AccountData, { ways, left, ...rest }: Obj): AccountData {
  const { said: _1, seen: _2, own: _3, kinds: _4, sheets: _5, assume: _6, showFound: _7, asked: _8, left: _9, within: _10, alone: _11, counted: _12, ...mine } = d.map ?? noMarks();
  return { ...d, map: { ...noMarks(), ...mine, ...rest, ...ways, ...(left?.counted === COUNTED && left) } };
}

// ------------------------------------------------------------------ everything

/** These belong to one device: who else may read along, its doors, and how large things are on its screen. */
const HERE = new Set<keyof Settings>(["link", "phone", "size"]);
/** The person's own pictures stay on their PC, so a choice of one of them says nothing anywhere else. */
const travels = (pic?: string) => !pic || pic.startsWith("https:");

export const papersOf = (accountId: string) => ["now", "pulls", "about", "map"].map((k) => `${k}:${accountId}`);
/** "now:game-main" into what it is and whose. */
export const readOf = (of: string): [kind: string, accountId: string] => { const i = of.indexOf(":"); return i < 0 ? [of, ""] : [of.slice(0, i), of.slice(i + 1)]; };

/** Games everybody has with LODEST4R aren't sent along. Only a game somebody added from a file is. */
export type Shelf = (packId: string) => GamePack | undefined;

/** All papers of what is saved. Connections, leaks and who else may read along are in none of them. Logins for the games only are if the person wants that, each one locked on a PC before. */
export function split(s: AppState, shelf: Shelf): Record<string, Values> {
  const settings = Object.fromEntries(Object.entries(s.settings).filter(([k]) => !HERE.has(k as keyof Settings)));
  const art = Object.fromEntries(Object.entries(s.art).map(([p, all]) => [p, Object.fromEntries(Object.entries(all).filter(([, c]) => travels(c.pic)))]));
  const out: Record<string, Values> = {
    self: cut("self", {
      packs: Object.fromEntries(Object.entries(s.packs).map(([p, { pack, enabled }]) => [p, { on: enabled, ...(!shelf(p) && { pack }) }])),
      account: Object.fromEntries(s.accounts.map(({ id: _, ...a }) => [_, a])), order: s.accounts.map(id),
      settings, art, tempo: s.tempo, pace: s.pace, route: s.route, finds: s.finds, clashes: s.clashes, safe: s.safe,
    }),
    // What is still being played isn't finished yet, and only the PC it is played on knows how it began.
    journal: cut("journal", { journal: s.journal?.filter((x) => !x.was) }),
  };
  for (const { id: a } of s.accounts) {
    const d = s.data[a] ?? emptyData();
    out[`now:${a}`] = cut("now", nowOf(d));
    out[`pulls:${a}`] = cut("pulls", d);
    out[`about:${a}`] = cut("about", aboutOf(d));
    out[`map:${a}`] = d.map ? cut("map", mapOf(d.map)) : {};
  }
  return out;
}

/** The same reward for the same round, noted on two devices, came in only once. */
function once(pack: GamePack, account: Account, d: AccountData): AccountData {
  if (!d.gains) return d;
  const seen = new Set<string>();
  return { ...d, gains: d.gains.filter((g) => {
    const reset = g.by === "done" ? resetOf(pack, g.id) : undefined;
    if (!reset) return true;
    const key = `${g.id} ${nextReset(reset, offsetOf(pack, account), g.at)}`;
    return !seen.has(key) && seen.add(key);
  }) };
}

/** The logins that somebody still needs. One goes with its account, and a key once nobody lives from that sign-in any more. */
function safeIn(o: Obj, there: ReadonlySet<string>): AppState["safe"] {
  const all = Object.entries((o.settings?.keepLogins && o.safe) || {}) as [string, SafeLogin][], whose = (slot: string) => slot.slice(0, slot.lastIndexOf("_"));
  const left = all.filter(([slot]) => there.has(whose(slot))), via = new Set(left.map(([, l]) => l.via));
  const kept = all.filter(([slot]) => there.has(whose(slot)) || (slot.endsWith("-again") && via.has(whose(slot))));
  return kept.length ? Object.fromEntries(kept) : undefined;
}

function withSelf(s: AppState, o: Obj, shelf: Shelf): AppState {
  const packs: AppState["packs"] = {};
  for (const [p, { on, pack }] of Object.entries((o.packs ?? {}) as Record<string, { on: boolean; pack?: GamePack }>)) {
    // Taken off this device, and only its numbers were kept: that holds until the person adds the game again.
    if (!s.packs[p] && s.accounts.some((a) => a.packId === p)) continue;
    const sent = pack && checkPack(pack), it = s.packs[p]?.pack ?? shelf(p) ?? (sent && "pack" in sent ? sent.pack : undefined);
    if (it) packs[p] = { pack: it, enabled: on !== false };
  }
  const all = (o.account ?? {}) as Record<string, Omit<Account, "id">>;
  const order = ((o.order ?? []) as string[]).filter((a) => all[a]);
  const accounts = [...new Set([...order, ...Object.keys(all)])].filter((a) => all[a]!.packId && all[a]!.name !== undefined).map((a) => ({ id: a, ...all[a]! }));
  const there = new Set(accounts.map(id)), stays = (k: string) => there.has(k.slice(0, k.indexOf("/")));
  const active = Object.fromEntries([...new Set(accounts.map((a) => a.packId))].map((p) => [p, accounts.some((a) => a.id === s.active[p] && a.packId === p) ? s.active[p]! : accounts.find((a) => a.packId === p)!.id]));
  const mine = Object.entries(s.art).flatMap(([p, x]) => Object.entries(x).filter(([, c]) => !travels(c.pic)).map(([k, c]) => [p, k, c] as const));
  const art: AppState["art"] = { ...Object.fromEntries(Object.entries(s.art).map(([p]) => [p, {}])), ...o.art };
  for (const [p, k, c] of mine) art[p] = { ...art[p], [k]: c };
  return {
    ...s, packs, accounts, active, art,
    data: Object.fromEntries(Object.entries(s.data).filter(([a]) => there.has(a))),
    connections: Object.fromEntries(Object.entries(s.connections).filter(([k]) => stays(k))),
    settings: { ...s.settings, ...o.settings, ...Object.fromEntries([...HERE].map((k) => [k, s.settings[k]])) },
    tempo: o.tempo, pace: o.pace, route: o.route, finds: o.finds, clashes: o.clashes, safe: safeIn(o, there),
    journal: s.journal?.filter((x) => there.has(x.accountId)),
    // Switched off on any device, the person has to say it on this PC once more.
    logins: s.logins?.keep && !(o.settings?.keepLogins) ? { ...s.logins, keep: undefined } : s.logins,
  };
}

/** What another answer is called in the paper "self", and what says that an account exists. */
export const clashPiece = (c: { id: string }) => `clashes/${safe(c.id)}`;
export const accountPiece = (accountId: string) => `account/${safe(accountId)}/packId`;

/** Every first account of a game has the same id. If it is another one in the game than the one `theirs` knows, it gets an id of its own here. Says which did, by what they were called. */
export function apart(s: AppState, theirs: Values): { s: AppState; moved: Map<string, string> } {
  const known = (paste("self", theirs).account ?? {}) as Record<string, Omit<Account, "id">>, moved = new Map<string, string>(), uid = (a?: Omit<Account, "id">) => a?.uid?.trim() || a?.heardAs || "";
  for (const a of s.accounts) {
    if (!uid(a) || !uid(known[a.id]) || uid(a) === uid(known[a.id])) continue;
    // Another account that the person's devices know already may be this very one.
    const same = Object.entries(known).find(([, x]) => x.packId === a.packId && uid(x) === uid(a))?.[0];
    let to = same ?? `${a.packId}-${uid(a)}`;
    while (to !== same && (known[to] || s.accounts.some((x) => x.id === to))) to += "x";
    if (!s.accounts.some((x) => x.id === to)) moved.set(a.id, to);
  }
  if (!moved.size) return { s, moved };
  const now = (a: string) => moved.get(a) ?? a, names = new Set(Object.values(known).map((a) => a.name));
  const free = (name: string) => { let n = name; for (let i = 2; names.has(n); i++) n = `${name} ${i}`; return n; };
  return { moved, s: {
    ...s,
    accounts: s.accounts.map((a) => (moved.has(a.id) ? { ...a, id: now(a.id), name: free(a.name) } : a)),
    active: Object.fromEntries(Object.entries(s.active).map(([p, a]) => [p, now(a)])),
    data: Object.fromEntries(Object.entries(s.data).map(([a, d]) => [now(a), d])),
    journal: s.journal?.map((x) => ({ ...x, accountId: now(x.accountId) })),
    // Its logins are saved under the old name, and must never answer for the other account.
    connections: Object.fromEntries(Object.entries(s.connections).filter(([k]) => !moved.has(k.slice(0, k.indexOf("/")))).map(([k, c]) => [k, c.via && moved.has(c.via) ? { ...c, via: undefined } : c])),
  } };
}

/** An account nobody has touched yet, so that it isn't written down for nothing. */
const UNTOUCHED: Record<string, () => Values> = { now: () => cut("now", nowOf(emptyData())), pulls: () => ({}), about: () => ({}), map: () => ({}) };

/** Puts papers in the place of what is saved. Whatever isn't in any paper stays as it is on this device. */
export function join(s: AppState, papers: Record<string, Values>, shelf: Shelf, now = Date.now()): AppState {
  let out = papers.self ? withSelf(s, paste("self", papers.self), shelf) : s;
  if (papers.journal) {
    const got = (paste("journal", papers.journal).journal ?? []) as NonNullable<AppState["journal"]>, known = new Set(got.map(id));
    out = { ...out, journal: [...got, ...(out.journal ?? []).filter((x) => x.was && !known.has(x.id))].sort(rising(from) as (a: unknown, b: unknown) => number) };
  }
  const data = { ...out.data };
  for (const [of, v] of Object.entries(papers)) {
    const [kind, a] = readOf(of), account = out.accounts.find((x) => x.id === a), d = data[a] ?? emptyData(), o = a && account ? paste(kind, v) : null, pack = account && out.packs[account.packId]?.pack;
    if (!o || !account || (!data[a] && same(v, UNTOUCHED[kind]!()))) continue;
    if (kind === "now") data[a] = pack ? once(pack, account, withNow(d, o)) : withNow(d, o);
    if (kind === "pulls") data[a] = { ...d, pulls: Object.fromEntries(Object.entries((o.pulls ?? {}) as AccountData["pulls"]).map(([b, l]) => [b, dropHeard(l, now)])) };
    if (kind === "about") data[a] = withAbout(d, o);
    if (kind === "map" && (Object.keys(v).length || data[a]?.map)) data[a] = withMap(d, o);
  }
  // Nothing that was there stands for nothing, so an empty field isn't a change.
  return Object.fromEntries(Object.entries({ ...out, data }).filter(([, v]) => v !== undefined)) as unknown as AppState;
}

/** The same thing, however it is written. Something missing is the same as nothing. */
export function same(a: unknown, b: unknown): boolean {
  if (a === b || (a == null && b == null)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) return a.length === (b as unknown[]).length && a.every((x, i) => same(x, (b as unknown[])[i]));
  const [x, y] = [a as Obj, b as Obj];
  return Object.keys(x).every((k) => same(x[k], y[k])) && Object.keys(y).every((k) => k in x || y[k] == null);
}
