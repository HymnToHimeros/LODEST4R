import { prizes, staminaNow, withCaps } from "./calc";
import { plainName } from "./names";
import type { AccountData, Before, Gain, GamePack, PullRecord, Session } from "./types";

// What a time of playing brought. It is found by comparing the account before and after, so it can only show what was read or typed in.
// How long somebody played comes from which window was in front. The game itself is never looked at.

const MINUTE = 60_000;
/** A break shorter than this belongs to the same time of playing. */
const BREAK = 20 * MINUTE;
/** Websites need a while until they show what happened. */
const LATE = 45 * MINUTE;
const KEEP = 1500;

export function lookNow(d: AccountData): Before {
  return {
    stamina: { ...d.stamina }, wallet: { ...d.wallet },
    owned: (d.about.owned ?? []).map((o) => ({ id: o.id, name: o.name, level: o.level, rank: o.rank, ...(o.gear && { gear: o.gear.level }), skills: (o.skills ?? []).reduce((n, s) => n + s.level, 0) })),
    areas: Object.fromEntries((d.about.areas ?? []).map((a) => [a.id, a.share])),
    trials: (d.about.trials ?? []).map(({ name, ends, done }) => ({ name, ends, done })),
    open: (d.about.events ?? []).filter((e) => !e.done).map((e) => e.name),
    ...(d.about.bag && { things: { ...d.about.bag.things } }),
  };
}

/** Everything that changed since `s` began. Nothing here says that something did not happen, only that nothing is known about it. */
export function gainsOf(s: Session, pack: GamePack, d: AccountData): Gain[] {
  const { was } = s;
  if (!was) return s.got ?? [];
  const out: Gain[] = [];
  const inside = (t: number) => t >= s.from - 2 * MINUTE && t <= s.to + LATE;

  for (const b of pack.banners) {
    const all: PullRecord[] = d.pulls[b.id] ?? [];
    const now = all.filter((r) => inside(r[1]));
    if (!now.length) continue;
    out.push({ kind: "pulls", name: b.name, n: now.length, sure: "exact" });
    for (const c of b.counters) for (const p of prizes(c, all)) if (inside(p.at)) out.push({ kind: "prize", name: p.name, ...(p.pulls > 0 && { n: p.pulls }), sure: "exact" });
  }

  const before = new Map(was.owned.map((o) => [plainName(o.name), o]));
  for (const o of was.owned.length ? d.about.owned ?? [] : []) {
    const had = before.get(plainName(o.name));
    if (!had) { out.push({ kind: "new", name: o.name, to: o.level, sure: "exact" }); continue; }
    const skills = (o.skills ?? []).reduce((n, x) => n + x.level, 0);
    if (o.level > had.level) out.push({ kind: "level", name: o.name, from: had.level, to: o.level, sure: "exact" });
    if (o.rank > had.rank) out.push({ kind: "copy", name: o.name, from: had.rank, to: o.rank, sure: "exact" });
    if (o.gear && had.gear !== undefined && o.gear.level > had.gear) out.push({ kind: "gear", name: `${o.name}, ${o.gear.name}`, from: had.gear, to: o.gear.level, sure: "exact" });
    if (had.skills && skills > had.skills) out.push({ kind: "skill", name: o.name, n: skills - had.skills, sure: "exact" });
  }

  for (const t of d.about.trials ?? []) {
    const had = was.trials.find((x) => x.name === t.name && Math.abs(x.ends - t.ends) < 60 * MINUTE);
    if (had && t.done > had.done) out.push({ kind: "trial", name: `${t.name}, ${t.unit}`, from: had.done, to: t.done, sure: "exact" });
  }
  for (const a of d.about.areas ?? []) {
    const had = was.areas[a.id];
    if (had !== undefined && a.share > had) out.push({ kind: "area", name: a.name, from: Math.round(had * 1000) / 10, to: Math.round(a.share * 1000) / 10, sure: "exact" });
  }
  for (const e of d.about.events ?? []) if (e.done && was.open.includes(e.name)) out.push({ kind: "event", name: e.name, sure: "exact" });
  for (const c of pack.checklist) if (!pack.time?.outside?.includes(c.id) && !d.backRead?.[c.id] && inside(d.checks[c.id] ?? 0)) out.push({ kind: "done", name: c.name, sure: "exact" });

  for (const def of withCaps(pack.stamina, d.caps)) {
    const [w, e] = [was.stamina[def.id], d.stamina[def.id]];
    // Without a number from after the start there is nothing to compare.
    if (!w || !e || def.after || e.at <= s.from || e.at === w.at) continue;
    const start = staminaNow(def, w, s.from)!.value;
    const spent = Math.round(start + (e.at - s.from) / 1000 / def.secondsPerPoint - e.value);
    if (spent >= Math.max(5, Math.min(...(def.spends ?? [5])) / 2)) out.push({ kind: "spent", name: def.shortName ?? def.name, n: spent, sure: "estimated" });
  }
  for (const c of pack.currencies) {
    const [had, has] = [was.wallet[c.id], d.wallet[c.id]];
    if (had !== undefined && has !== undefined && has > had) out.push({ kind: "money", name: c.name, n: has - had, sure: "exact" });
  }
  const things = d.about.bag?.things;
  if (was.things && things) {
    out.push(...Object.entries(things).map(([name, n]): Gain => ({ kind: "thing", name, n: n - (was.things![name] ?? 0), sure: "exact" })).filter((g) => g.n! > 0).sort((a, b) => b.n! - a.n!).slice(0, 12));
  }
  return out;
}

const close = (s: Session, gains: (s: Session) => Gain[]): Session => {
  if (!s.was) return s;
  const { was: _, ...rest } = s;
  return { ...rest, got: gains(s) };
};

/** Adds minutes to the time being played now, or begins a new one. */
export function play(list: Session[] = [], more: Omit<Session, "id">, look: Before, gains: (s: Session) => Gain[]): Session[] {
  const last = list.findLast((s) => s.accountId === more.accountId && !s.typed);
  if (last && more.from - last.to < BREAK && more.to >= last.to) return list.map((s) => (s === last ? { ...s, to: more.to, minutes: s.minutes + more.minutes } : s));
  return [...list.map((s) => (s.accountId === more.accountId ? close(s, gains) : s)), { ...more, id: `${more.accountId}-${more.from}`, was: look }].slice(-KEEP);
}

/** Nothing if there was nothing to close. */
export function settled(list: Session[] = [], now: number, gains: (s: Session) => Gain[]): Session[] | undefined {
  const due = (s: Session) => s.was !== undefined && now - s.to > LATE;
  return list.some(due) ? list.map((s) => (due(s) ? close(s, gains) : s)) : undefined;
}

/** Minutes played on each of the last days, oldest first, on this computer's calendar. */
export function byDay(list: Session[], now: number, days: number): { at: number; minutes: Record<string, number> }[] {
  const t = new Date(now);
  const out = Array.from({ length: days }, (_, i) => ({ at: new Date(t.getFullYear(), t.getMonth(), t.getDate() - days + 1 + i).getTime(), minutes: {} as Record<string, number> }));
  for (const s of list) {
    const day = out.findLast((d) => d.at <= s.from);
    if (day) day.minutes[s.packId] = (day.minutes[s.packId] ?? 0) + s.minutes;
  }
  return out;
}
