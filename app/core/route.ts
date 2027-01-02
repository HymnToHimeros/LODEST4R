import { openCodes } from "./codes";
import { comesBack, gameDay, nextReset, notOpen, staminaOf, withCaps } from "./calc";
import { openEvents } from "./events";
import { helps } from "./flow";
import { plainName } from "./names";
import type { Account, AccountData, Chore, GamePack, Route } from "./types";

// "I have twenty minutes": what is worth doing in that time, in every game together.
// How much something is worth is a rule of thumb. It says what would be lost by waiting, not what is fun.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The sooner a chance is gone, the more it counts. */
const urgent = (left: number) => (left <= DAY ? 2 : left <= 3 * DAY ? 1.4 : left <= 7 * DAY ? 1 : 0.5);
const left = (ms: number) => {
  const h = Math.max(1, Math.round(ms / HOUR));
  return h < 48 ? `${h} ${h === 1 ? "hour" : "hours"}` : `${Math.floor(h / 24)} days`;
};
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;

export const paceKey = (c: Pick<Chore, "packId" | "id">) => `${c.packId}/${c.id}`;

/** Everything one account could do now, each thing on its own so the time can be filled up exactly. */
export function choresOf(pack: GamePack, account: Account, d: AccountData, pace: Record<string, number[]> = {}, now: number, /** Also what comes about by itself while playing, which takes no time of its own. */ all = false): Chore[] {
  const time = pack.time;
  if (!time) return [];
  const out: Chore[] = [];
  const offset = (pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!).utcOffset;
  const add = (c: Omit<Chore, "packId" | "accountId" | "count" | "minutes"> & { minutes: number }, times = 1) => {
    const known = pace[`${pack.id}/${c.id}`];
    const one: Chore = { ...c, packId: pack.id, accountId: account.id, count: 1, ...(known?.length && { minutes: middle(known), own: true as const }) };
    for (let i = 0; i < times; i++) out.push(one);
  };

  const staminas = withCaps(pack.stamina, d.caps);
  for (const def of staminas) {
    const live = staminaOf(staminas, d.stamina, def.id, now);
    const spend = Math.min(...(def.spends ?? []));
    const minutes = time.runs[def.id];
    if (!live || def.after || !minutes || !(spend > 0)) continue;
    const runs = Math.floor(live.value / spend);
    if (!runs) continue;
    // What would spill over by this time tomorrow.
    const spills = Math.min(runs, Math.ceil(Math.max(0, live.value + DAY / 1000 / def.secondsPerPoint - def.cap) / spend));
    const today = gameDay(pack.resets.find((r) => r.every === "day"), offset, now);
    const need = (d.about.needs ?? []).filter((n) => n.left > 0 && n.from && (!n.days || n.days.includes(today))).sort((a, b) => Number(Boolean(b.days)) - Number(Boolean(a.days)))[0];
    const goal = need ? ` Good for ${need.name}${need.who?.[0] ? `, for ${need.who[0]}` : ""}.` : "";
    const base = { id: `stamina-${def.id}`, what: "stamina" as const, name: def.shortName ?? def.name, spends: spend, minutes, ends: live.full ? now : live.fullAt };
    add({ ...base, worth: live.full ? 8 : 6, why: `${live.full ? "It is full, so more is being lost" : `Full in ${left(live.fullAt - now)}, and lost after that`}.${goal}` }, spills);
    add({ ...base, worth: need ? 2 : 1, why: need ? goal.trim() : "Nothing is lost by waiting." }, runs - spills);
  }

  const trials = (d.about.trials ?? []).filter((t) => t.ends > now);
  const taken = new Set<string>();
  for (const c of pack.checklist) {
    const minutes = time.items[c.id];
    const reset = pack.resets.find((r) => r.id === c.reset);
    const trial = reset && trials.find((t) => plainName(t.name).startsWith(plainName(reset.name)));
    if (trial && reset?.id === c.id) taken.add(trial.name);
    if (minutes === undefined || (!minutes && !all) || helps(pack, offset, d, c.id, now)) continue;
    const at = d.checks[c.id];
    const times = c.times ?? 1;
    const done = at !== undefined && comesBack(c, pack.resets, offset, at) > now ? Math.min(times, d.counts[c.id] ?? times) : 0;
    if (done >= times) continue;
    const outside = time.outside?.includes(c.id) && { outside: true as const };
    if (!reset) {
      // Nobody knows about something that was never ticked.
      if (at === undefined) continue;
      add({ id: c.id, what: "item", name: c.name, minutes, worth: 6, ends: now + DAY, why: "Ready again, and it stands still until then.", ...outside });
      continue;
    }
    if (trial && reset.id === c.id ? trial.done >= trial.of : notOpen(reset, offset, now)) continue;
    const ends = trial && reset.id === c.id ? trial.ends : nextReset(reset, offset, now);
    const long = reset.every === "month" || reset.every === "days";
    const share = trial && reset.id === c.id ? 1 - trial.done / trial.of : 1;
    const why = reset.every === "day" ? `Only today, ${left(ends - now)} left.` : `${left(ends - now)} left${trial && reset.id === c.id ? `, ${trial.done} of ${trial.of} ${trial.unit} so far` : ""}.`;
    add({ id: c.id, what: "item", name: c.name, minutes, worth: ((long ? 16 : 10) * urgent(ends - now) * share) / Math.min(times, times > 5 ? 5 : times), ends, why, ...outside }, times - done);
  }
  for (const t of trials) {
    if (taken.has(t.name) || t.done >= t.of) continue;
    add({ id: `trial-${plainName(t.name)}`, what: "trial", name: t.name, minutes: 20, worth: 16 * urgent(t.ends - now) * (1 - t.done / t.of), ends: t.ends, why: `${left(t.ends - now)} left, ${t.done} of ${t.of} ${t.unit} so far.` });
  }

  // Signing in is all a login event takes, and that happens by itself.
  for (const e of helps(pack, offset, d, "events", now) ? [] : openEvents(d, now).filter((x) => x.kind !== "login")) {
    const pulls = (pack.banners[0]?.pays ?? []).reduce((n, p) => n + (e.gives[p.currency] ?? 0) / p.perPull, 0), mail = e.kind === "gift";
    const coins = Object.entries(e.gives).flatMap(([id, n]) => { const c = pack.currencies.find((x) => x.id === id)?.name; return c ? [`${n.toLocaleString("en-GB")} ${c}`] : []; }).join(" and ");
    add({
      id: e.id === "mail" ? "event-mail" : `event-${plainName(e.name)}`, what: "event", name: e.name, minutes: mail ? 0.5 : e.kind === "web" ? 3 : 10, worth: (8 + pulls * 3) * urgent(e.ends - now), ends: e.ends,
      why: mail ? `${coins ? `${coins} to collect. ` : ""}${e.ids.length > 1 ? "The first one goes" : "It goes"} in ${left(e.ends - now)}.` : `${e.kind === "web" ? "On the web, " : ""}${left(e.ends - now)} left${coins ? `, ${coins} to earn` : ""}.`,
      ...(e.kind === "web" && { outside: true as const }), ...(e.ids.length && { events: e.ids }),
    });
  }

  const codes = openCodes(d);
  if (pack.codes && codes.length) add({ id: "codes", what: "codes", name: codes.length === 1 ? "A gift code" : `${codes.length} gift codes`, minutes: Math.max(0.5, codes.length * 0.5), worth: 14, ends: now + DAY, why: "Free, and codes can run out any day.", ...(pack.codes.page && { outside: true as const }) });
  return out;
}

/** Half a minute is as fine as anybody plans. */
const STEP = 0.5;
const slots = (minutes: number) => Math.max(1, Math.ceil(minutes / STEP));

/** The best things one place has for every length of time, and how to get them back out. */
function fill(items: Chore[], start: number, most: number) {
  const best = new Float64Array(most + 1);
  const took = items.map((c) => {
    const w = slots(c.minutes);
    const row = new Uint8Array(most + 1);
    for (let t = most; t >= w; t--) {
      const v = best[t - w]! + c.worth;
      if (v > best[t]! + 1e-9) { best[t] = v; row[t] = 1; }
    }
    return row;
  });
  const lead = start ? slots(start) : 0;
  return {
    worth: (t: number) => (t > lead ? best[t - lead]! : 0),
    pick: (time: number) => {
      const out: Chore[] = [];
      let t = time - lead;
      if (t <= 0) return out;
      for (let i = items.length - 1; i >= 0; i--) if (took[i]![t]) { out.push(items[i]!); t -= slots(items[i]!.minutes); }
      return out;
    },
  };
}

/**
 * The most worthwhile things that fit, with the time each game needs to start counted in.
 * What needs no game comes first, because it can be done while the first one loads. Then the game where something is lost soonest.
 */
export function planRoute(chores: Chore[], starts: Record<string, number>, minutes: number): Chore[] {
  const most = Math.floor(minutes / STEP);
  const places = new Map<string, Chore[]>();
  for (const c of chores) {
    const at = c.outside ? "" : c.packId;
    places.set(at, [...(places.get(at) ?? []), c]);
  }
  let all = new Float64Array(most + 1);
  const parts = [...places].map(([id, items]) => {
    const f = fill(items, id ? starts[id] ?? 0 : 0, most);
    const next = new Float64Array(most + 1);
    const given = new Uint16Array(most + 1);
    for (let t = 0; t <= most; t++) for (let x = 0; x <= t; x++) {
      const v = all[t - x]! + f.worth(x);
      if (v > next[t]! + 1e-9) { next[t] = v; given[t] = x; }
    }
    all = next;
    return { f, given };
  });
  const got: Chore[] = [];
  let t = most;
  for (const { f, given } of parts.reverse()) {
    got.push(...f.pick(given[t]!));
    t -= given[t]!;
  }
  // The same thing several times is one step.
  const steps = new Map<string, Chore>();
  for (const c of got.sort((a, b) => b.worth - a.worth)) {
    const key = `${c.accountId}/${c.id}`;
    const had = steps.get(key);
    steps.set(key, had ? { ...had, count: had.count + 1, minutes: had.minutes + c.minutes, worth: had.worth + c.worth } : c);
  }
  const list = [...steps.values()];
  const first = (c: Chore) => (c.outside ? -Infinity : Math.min(...list.filter((x) => !x.outside && x.packId === c.packId).map((x) => x.ends)));
  return list.sort((a, b) => Number(b.outside ?? false) - Number(a.outside ?? false) || first(a) - first(b) || a.packId.localeCompare(b.packId) || a.ends - b.ends || a.minutes - b.minutes);
}

/** What a list of steps takes, starting the games included. */
export function lengthOf(steps: Chore[], starts: Record<string, number>): number {
  return steps.reduce((n, c) => n + c.minutes, 0) + [...new Set(steps.filter((c) => !c.outside).map((c) => c.packId))].reduce((n, id) => n + (starts[id] ?? 0), 0);
}

/** Is this step the first one in its game? Then the game has to start first. */
export const startsGame = (r: Pick<Route, "steps">, i: number) => { const s = r.steps[i]; return Boolean(s && !s.outside && !r.steps.slice(0, i).some((x) => !x.outside && x.packId === s.packId)); };

/** Remembers how long a step took, unless something else must have come between. */
export function learn(pace: Record<string, number[]> = {}, c: Chore, took: number): Record<string, number[]> {
  const one = took / c.count;
  const guess = c.minutes / c.count;
  if (!(one >= guess / 5 && one <= guess * 4)) return pace;
  const key = paceKey(c);
  return { ...pace, [key]: [Math.round(one * 10) / 10 || 0.1, ...(pace[key] ?? [])].slice(0, 7) };
}
