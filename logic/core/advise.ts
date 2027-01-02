// What the core has to say to one person: their best teams as everybody is now and once everybody is finished, who would help them, and what to improve first.
// Takes an account as the app knows it and gives back plain data: names, percents and sentences. Knows no game.
import { bestPair, rank, worth, type Rated } from "./rank.ts";
import { chances, ideas, buildsFor, LIVE, peaks, rate, reach, teamsFor, usual, why, type Account, type Data, type Detail, type Person, type Strength } from "./teams.ts";
import { same } from "./learned.ts";
import { fit, plain, who, type Fit, type Mine, type Spare, type Table } from "./own.ts";

export interface Ask {
  /** Everybody the app knows of this account. */ people: Mine[];
  /** Weapons in the bag, with who holds them. */ weapons?: Spare[];
  /** Ticked by hand as owned: our name, and how many extra copies. */ ticked?: Record<string, number>;
  /** Not to be counted. */ out?: string[];
  /** Characters that aren't out yet may be named. */ leaks?: boolean;
  /** How the app writes everybody's name. Those names are used then. */ names?: string[];
  /** The day it is, as 2027-01-04. */ today?: string;
}
export interface Lift { who: string; text: string; to: number }
export interface Seat { id: string; role: string; lead?: boolean; share?: number; ready?: number; state?: string; wears?: [string, string, string] }
/** All percents are of the strongest team the game has, with everybody well built. */
export interface Team {
  id: string; now: number; once: number; nowOfLead: number; onceOfLead: number; seats: Seat[]; good: string[]; weak: string[]; lifts: Lift[]; order?: string; from: string[]; kind: string;
}
export interface Wish { id: string; from?: [one: number, two?: number]; to: [one: number, two?: number]; more: number; with: string[]; note: string }
export interface Fighter {
  id: string; out?: boolean; ticked?: boolean; ready?: number; state?: string; unknown?: string; best?: { id: string; now: number; once: number; with: string[] }; lifts: Lift[];
  builds: { weapon: string; set: string; stats: string; with: string[]; teams: number; worn?: boolean }[]; swaps: { name: string; list: { name: string; worth: string }[] }[];
}
export interface Told {
  /** More is on its way. */ more?: boolean;
  none?: string; knows: boolean; teams: Team[]; byOnce: string[]; pair?: [string, string]; pairOnce?: [string, string]; wished: Wish[]; fighters: Fighter[]; others: string[];
  /** Everybody that is named above. */ mates: Record<string, { name: string; /** What the app finds their pictures by, where that is another name. */ as?: string; rarity: number; element?: string; leaked?: boolean }>;
  /** Names from the account that the core doesn't know. */ strangers: string[];
}

const key = (team: string[]) => [...team].sort().join("+"), pc = (x: number) => Math.round(x * 100);
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), title = (x: string) => x.slice(0, 1).toUpperCase() + x.slice(1);
/** Somebody is ready enough to be worth an idea of their own. */
const READY = 0.6;
/** How many teams are told: by each of the two orders, and for every single character. */
const TOP = 30, EACH = 3;

interface One { id: string; c?: Mine; ticked: boolean; lead: Fit; help: Fit }

/** Answers in steps, because the last words take a few seconds: first the teams by what was worked out before, then the ideas that were really played, then who would help. */
export function* advise(from: Data, t: Table, ask: Ask): Generator<Told> {
  const out = new Set(ask.out ?? []), strangers: string[] = [], have = new Map<string, { c?: Mine; ticked: boolean }>();
  for (const c of ask.people) { const id = who(t, from.people, c); if (!id) { strangers.push(c.name); continue; } have.set(id, { c, ticked: false }); }
  // The game's main character can turn into others of theirs.
  for (const [id, x] of [...have]) for (const o of t.facts.along?.(id) ?? []) if (!have.has(o) && from.people.some((p) => p.id === o)) have.set(o, x);
  for (const id of Object.keys(ask.ticked ?? {})) if (!have.has(id) && from.people.some((p) => p.id === id)) have.set(id, { ticked: true });
  // Everybody is called what the app calls them. "Traveler" alone would be several people.
  const called = new Map<string, string>(); for (const n of ask.names ?? []) { const id = who(t, from.people, { id: n, name: n, rarity: 0, level: 0, rank: 0 }); if (id && !called.has(id)) called.set(id, n); }
  const nameOf = (p: Person) => { const n = called.get(p.id); return n && !p.name.startsWith(`${n} (`) ? n : p.name; };
  // Whoever somebody has is out, whatever the files say, and so is everybody whose day has come.
  const today = ask.today ?? new Date().toISOString().slice(0, 10), day = (x: string) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const d: Data = { ...from, people: from.people.map((p) => ({ ...p, name: nameOf(p), ...(p.unreleased && (have.has(p.id) || p.out && p.out <= today) ? { unreleased: false, out: p.out ?? today } : {}) })) }, people = new Map(d.people.map((p) => [p.id, p]));
  const name = (id: string) => people.get(id)?.name ?? id, knows = [...have.values()].some(({ c }) => c && !c.typed && (c.gear || c.pieces?.length || c.level));
  const known = ask.people.some((c) => !c.typed && (c.gear || c.pieces?.length)), ones = new Map<string, One>();
  for (const [id, { c, ticked }] of have) { const f = (lead: boolean) => fit(t, id, c ?? { id, name: id, rarity: 0, level: 0, rank: 0, typed: true }, lead, known, ask.weapons); ones.set(id, { id, ...(c ? { c } : {}), ticked, lead: f(true), help: f(false) }); }
  const account: Account = Object.fromEntries([...ones].filter(([id]) => !out.has(id)).map(([id, x]) => [id, x.c ? x.c.rank : ask.ticked?.[id] ?? usual(people.get(id)!)]));
  const peak = peaks(d), share = (v: number, lead?: string) => reach(d, v / ((lead && peak.by.get(lead)) || peak.all)), missing = d.people.filter((p) => !have.has(p.id) && (ask.leaks || !p.unreleased)).map((p) => p.id);
  const fits = new Map<string, Fit>(), as = (s: Strength, id: string): Fit | undefined => {
    const x = ones.get(id), lead = s.lead === id, g = s.gear?.[id]; if (!x || !g || !x.c) return x?.[lead ? "lead" : "help"];
    const k = `${id}|${lead}|${g.join("|")}`, had = fits.get(k); if (had) return had; const f = fit(t, id, x.c, lead, known, ask.weapons, g); fits.set(k, f); return f;
  }, of = (s: Strength, what: "left" | "built") => s.team.reduce((a, id) => a * (as(s, id)?.[what] ?? 1), 1);
  const mates: Told["mates"] = Object.fromEntries(d.people.filter((p) => ask.leaks || !p.unreleased || have.has(p.id)).map((p) => [p.id, { name: p.name, ...(called.get(p.id) && called.get(p.id) !== p.name ? { as: called.get(p.id)! } : / \(.+\)$/.test(p.name) && !called.has(p.id) ? { as: p.name.replace(/ \(.+\)$/, "") } : {}), rarity: p.rarity ?? 0, ...(p.element ? { element: p.element } : {}), ...(p.unreleased ? { leaked: true } : {}) }]));
  // Builds only follow from teams everybody in which may be named.
  const open: Data = { ...d, strengths: d.strengths.filter((s) => s.team.every((id) => mates[id])) };
  const others = missing.filter((id) => !out.has(id));

  const stat = (m: string, id: string) => m.split("+").map((x) => (x === "own" ? `${title(people.get(id)?.element ?? "their own")} DMG` : t.facts.words.stats[x] ?? `${title(x)}${/^(crit|atk|hp|def)/i.test(x) ? "" : " DMG"}`)).join(" and ");
  const stats = (l: string[], id: string) => (Object.keys(t.facts.places).length ? l.map((m) => stat(m, id)).join(", ") : l.join(", "));
  const state = (x: One, f: Fit): string | undefined => {
    const c = x.c; if (!c) return x.ticked ? "Ticked here, so they count as well built" : undefined;
    // Whatever isn't known counts as well built, and that must be seen right beside the number.
    const no = (u: Fit["unknown"][number]) => f.unknown.includes(u), blind = [no("weapon") ? "weapon" : "", no("gear") ? "gear" : ""].filter(Boolean);
    return [
      c.level ? `Level ${c.level}` : "", c.gear?.name ? `${c.gear.name}${c.gear.level ? ` (${c.gear.level})` : ""}` : no("weapon") || no("numbers") ? "" : "no weapon",
      no("gear") || no("numbers") ? "" : f.set ? t.names[f.set]! : "no full set", f.good ? (f.good[0] < f.good[1] ? `${f.good[0]} of ${f.good[1]} good rolls` : `${f.good[0]} good rolls, plenty`) : "", blind.length ? `${and(blind)} not known` : "",
    ].filter(Boolean).join(", ") || undefined;
  };
  const WORD = { level: "level", weapon: "weapon", gear: "gear", "gear stats": "the stats on their gear", abilities: t.facts.words.skills, numbers: "" };
  const unknown = (f: Fit, strange = f.strange) => [f.unknown.includes("numbers") ? "We haven't measured their gear yet, so only their level counts." : f.unknown.length ? `The app doesn't know ${and(f.unknown.map((u) => (u === "gear stats" ? WORD[u] : `their ${WORD[u]}`)))} yet, so they count as well built there.` : "", strange.length ? `${and(strange)} ${strange.length > 1 ? "aren't" : "isn't"} in our tables and ${strange.length > 1 ? "count" : "counts"} as if without any effect.` : ""].filter(Boolean).join(" ") || undefined;
  const lifts = (s: Strength, value: number, most: number): Lift[] => s.team.flatMap((id) => (as(s, id)?.todo ?? []).map((x) => ({ x, id }))).sort((a, b) => b.x.more - a.x.more).slice(0, most).map(({ x, id }) => ({ who: id, text: x.text, to: pc(share(value * (1 + x.more))) })).filter((l) => l.to > pc(share(value)));

  const listed = new Set(d.strengths.map((s) => key(s.team)));
  const told = (r: Rated<Detail>): Team => {
    const s = r.detail.strength, now = r.value * of(s, "left"), once = r.value * of(s, "built"), line = s.team.includes(s.lead) ? [s.lead, ...s.team.filter((x) => x !== s.lead)] : s.team;
    return {
      id: key(s.team), now: pc(share(now)), once: pc(share(once)), nowOfLead: pc(share(now, s.lead)), onceOfLead: pc(share(once, s.lead)),
      seats: line.map((id) => {
        const p = people.get(id)!, x = ones.get(id), f = as(s, id), part = s.share[s.team.indexOf(id)], g = s.gear?.[id], st = x && f && state(x, f);
        const role = id === s.lead ? "Main damage" : (part ?? 0) >= 0.25 ? "Deals damage too" : p.how === "heals" ? "Heals" : p.how === "protects" ? "Protects" : "Strengthens the team";
        return { id, role, ...(id === s.lead ? { lead: true } : {}), ...(part !== undefined ? { share: part } : {}), ...(f && x?.c && !x.c.typed ? { ready: Math.round(f.left * 100) / 100 } : {}), ...(st ? { state: st } : {}), ...(g ? { wears: [g[0], g[1], stats(g[2], id)] as [string, string, string] } : {}) };
      }),
      good: [...r.detail.good.slice(1), ...why(d, s)], weak: r.detail.weak, lifts: lifts(s, now, 6), ...(s.order && s.order.length > 1 ? { order: `${s.order.map((id, i) => `${i ? "then " : ""}${name(id)}`).join(", ")}.` } : {}), from: r.detail.from,
      kind: r.detail.from.length ? "Known team" : s.by === "thought" || !listed.has(key(s.team)) ? "Our idea for you" : "Our own find",
    };
  };

  const answer = (found: Rated<Detail>[], wished: Wish[], more: boolean): Told => {
    const valued = found.map((r) => ({ r, id: key(r.members), members: r.members, detail: r.detail, now: r.value * of(r.detail.strength, "left"), once: r.value * of(r.detail.strength, "built") }));
    const byNow = [...valued].sort((a, b) => b.now - a.now), byOnce = [...valued].sort((a, b) => b.once - a.once), pick = new Map<string, (typeof valued)[number]>(), count = new Map<string, number>();
    for (const list of [byNow, byOnce]) { list.slice(0, TOP).forEach((v) => pick.set(v.id, v)); count.clear(); for (const v of list) if (v.members.some((id) => (count.get(id) ?? 0) < EACH)) { pick.set(v.id, v); for (const id of v.members) count.set(id, (count.get(id) ?? 0) + 1); } }
    const two = (list: typeof valued, what: "now" | "once"): [string, string] | undefined => { const p = bestPair(list.map((v) => ({ members: v.members, value: v[what], detail: v })), same); if (!p) return undefined; for (const x of p) pick.set(x.detail.id, x.detail); return [p[0].detail.id, p[1].detail.id]; };
    const pair = two(byNow, "now"), pairOnce = two(byOnce, "once"), teams = byNow.filter((v) => pick.has(v.id)).map((v) => told(v.r));
    const fighters = [...ones.values()].map((x): Fighter => {
      const best = byNow.find((v) => v.members.includes(x.id)), s = best?.detail.strength, role = s ? as(s, x.id)! : x.lead.left < x.help.left ? x.lead : x.help, u = x.c && !out.has(x.id) ? unknown(role) : undefined, st = state(x, role), o = t.own[`${x.id}/${s && s.lead !== x.id ? "help" : "lead"}`] ?? t.own[x.id];
      const mine = [...(x.c?.gear?.name ? [{ name: x.c.gear.name, rank: x.c.gear.rank }] : []), ...(ask.weapons ?? []).filter((w) => !w.who)], held = [...new Map(mine.flatMap((w) => { const id = t.ids.get(plain(w.name)), v = id !== undefined ? o?.weapons[id] : undefined; return v ? [[id!, v[0] + (v[1] - v[0]) * (Math.min(5, Math.max(1, w.rank)) - 1) / 4] as [string, number]] : []; }).sort((a, b) => a[1] - b[1]))].sort((a, b) => b[1] - a[1]);
      const worthOf = (v: number) => { const n = Math.round((v - 1) * 100); return n > 0 ? `+${n}%` : n < 0 ? `−${-n}%` : "±0%"; }, list = (l: [string, number][], n: number) => l.sort((a, b) => b[1] - a[1]).slice(0, n).map(([id, v]) => ({ name: t.names[id] ?? id, worth: worthOf(v) }));
      return {
        id: x.id, ...(out.has(x.id) ? { out: true } : {}), ...(x.ticked ? { ticked: true } : {}), ...(x.c && !x.c.typed ? { ready: Math.round(role.left * 100) / 100 } : {}), ...(st ? { state: st } : {}), ...(u ? { unknown: u } : {}),
        ...(best && !out.has(x.id) ? { best: { id: best.id, now: pc(share(best.now)), once: pc(share(Math.max(...valued.filter((v) => v.members.includes(x.id)).map((v) => v.once)))), with: best.members.filter((m) => m !== x.id) } } : {}),
        lifts: best ? [...role.todo].slice(0, 5).map((y) => ({ who: x.id, text: y.text, to: pc(share(best.now * (1 + y.more))) })).filter((l) => l.to > pc(share(best.now))) : [],
        builds: buildsFor(open, x.id).slice(0, 4).map((b) => ({ weapon: b.weapon, set: b.set, stats: stats(b.main, x.id), with: b.with.slice(0, 4), teams: b.teams, ...(x.c?.gear && plain(x.c.gear.name) === plain(b.weapon) ? { worn: true } : {}) })),
        swaps: o ? [...(held.length > 1 ? [{ name: "Weapons you have", list: list(held, 5) }] : []), { name: "Other weapons", list: list(Object.entries(o.weapons).map(([id, v]) => [id, v[0]]), 6) }, { name: "Other sets", list: list(Object.entries(o.sets), 5) }, ...(o.extra && t.facts.words.extra ? [{ name: t.facts.words.extra.replace(/^The |:$/g, ""), list: list(Object.entries(o.extra), 4) }] : [])] : [],
      };
    });
    return { ...(more ? { more } : {}), ...(teams.length ? {} : { none: have.size ? "There is no team yet that can be made of these characters alone." : "Nobody is here yet." }), knows, teams, byOnce: byOnce.filter((v) => pick.has(v.id)).map((v) => v.id), ...(pair ? { pair } : {}), ...(pairOnce ? { pairOnce } : {}), wished, fighters, others, mates, strangers };
  };

  const quick = rank([...rate(d, account), ...ideas(d, account, undefined, 4, 0)]); yield answer(quick, [], true);
  // Ideas are made for whoever somebody has. Those who are raised already get some of their own, because they win as things are now.
  const live = d.rules.live ?? LIVE, ready = Object.fromEntries(Object.entries(account).filter(([id]) => Math.max(ones.get(id)!.lead.left, ones.get(id)!.help.left) >= READY)), fewer = knows && Object.keys(ready).length < Object.keys(account).length;
  let found = rank([...teamsFor(d, account, live), ...(fewer ? ideas(d, ready, undefined, 4, live >> 1) : [])]);
  // Nobody is left without a team as long as there is a sensible one.
  const alone = Object.keys(account).filter((id) => !found.some((r) => r.members.includes(id))); if (alone.length) found = rank([...found, ...alone.flatMap((id) => ideas(d, account, id, 1, 0))]); yield answer(found, [], true);

  // Who would help: everybody counts as finished here, because a newcomer has to be raised as well.
  const built = (r: Rated<Detail>): Rated<Detail> => ({ ...r, value: r.value * of(r.detail.strength, "built") }), score = (p: [number, number]) => (share(p[0]) + (p[1] ? share(p[1]) : 0)) / 2, two = (p: [number, number]): [number, number?] => [pc(share(p[0])), ...(p[1] ? [pc(share(p[1]))] : [])] as [number, number?];
  const wished = worth([...chances(d, account, others), ...found].map(built), Object.keys(account), others, same).filter((w) => w.with.length).map((w): Wish => ({
    id: w.id, ...(w.from[0] ? { from: two(w.from) } : {}), to: two(w.to), more: Math.round((score(w.to) - score(w.from)) * 1000) / 10, with: w.with,
    note: [w.opens > 1 ? `Opens ${w.opens} strong teams` : "", people.get(w.id)?.unreleased ? `${people.get(w.id)!.out ? `Comes out on ${day(people.get(w.id)!.out!)}` : "Not out yet"}, and can still change` : ""].filter(Boolean).join(". "),
  })).sort((a, b) => b.more - a.more);
  const enough = wished.filter((w) => w.more >= 0.5 || !w.from); yield answer(found, [...enough.filter((w) => !people.get(w.id)?.unreleased).slice(0, 16), ...wished.filter((w) => people.get(w.id)?.unreleased)], false);
}
export type { Person };
