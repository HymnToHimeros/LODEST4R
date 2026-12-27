import type { Actions, Banner, Energy, GameContent, Item, Person } from "../../design/screens/types";
import { affordable, chanceFeatured, comesBack, duration, mostPulls, nextReset, prizes, resetShare, staminaNow } from "../core/calc";
import type { Store } from "../core/host";
import { emptyData, visibleLeaks } from "../core/state";
import type { About, Account, AppState, BannerDef, Certainty, CounterDef, GamePack, Owned, ResetDef } from "../core/types";

// The only place where the code and the design meet.
// What was saved goes in, what the screens show comes out. Taps go back through actionsFor.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
const percent = (x: number) => (x >= 1 ? "100%" : x > 0.999 ? "99.9%" : `${(x * 100).toFixed(1)}%`);
const clock = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const amount = (n: number) => n.toLocaleString("en-GB");

function when(t: number, now: number): string {
  const day = (x: number) => new Date(x).toDateString();
  const name = day(t) === day(now) ? "today" : day(t) === day(now + DAY) ? "tomorrow" : new Date(t).toLocaleDateString("en-GB", { weekday: "long" });
  return `${name} at ${clock(t)}`;
}

export function contentOf(state: AppState, pack: GamePack, account: Account, now: number): GameContent {
  const d = state.data[account.id] ?? emptyData();
  const server = pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!;
  const has = (f: keyof GamePack["features"]) => pack.features[f] !== "absent";
  const next: GameContent["next"] = [];
  const soon = (t: number, what: string) => t > now && t - now < DAY && next.push({ hours: (t - now) / HOUR, time: clock(t), what });

  const energies: Energy[] = !has("stamina") ? [] : pack.stamina.map((def) => {
    const live = staminaNow(def, d.stamina[def.id], now);
    const short = def.shortName ?? def.name;
    if (live && !live.full) soon(live.fullAt, `${short} is full`);
    return {
      id: def.id, name: def.name, short, cap: def.cap, spends: def.spends ?? [], sure: SURE.estimated,
      now: live ? live.value : null,
      full: live && !live.full ? duration(live.fullAt - now) : "",
      at: live ? when(live.fullAt, now) : "",
      other: d.pending[def.id]?.value,
    };
  });

  const timers: GameContent["timers"] = !has("resets") ? [] : pack.resets.filter((r) => r.listed !== false).map((r) => ({
    name: r.name, left: duration(nextReset(r, server.utcOffset, now) - now), share: resetShare(r, server.utcOffset, now),
  }));

  const offset = server.utcOffset;
  const main = { day: pack.resets.find((r) => r.every === "day"), week: pack.resets.find((r) => r.every === "week") };
  const list = (name: string, r?: ResetDef) => ({ name, ends: r ? `ends in ${duration(nextReset(r, offset, now) - now)}` : "", items: [] as Item[] });
  const lists = { day: list("Today", main.day), week: list("This week", main.week), later: list("Now and then") };
  let toDo = 0;
  for (const c of has("checklist") ? pack.checklist : []) {
    const at = d.checks[c.id];
    const back = at === undefined ? 0 : comesBack(c, pack.resets, offset, at);
    const times = c.times ?? 1;
    const done = back > now ? Math.min(times, d.counts[c.id] ?? times) : 0;
    const reset = pack.resets.find((r) => r.id === c.reset);
    const left = reset ? nextReset(reset, offset, now) - now : Infinity;
    if (c.cooldownHours && done) {
      timers.push({ name: c.name, left: `about ${duration(back - now)}`, share: 1 - (back - now) / (c.cooldownHours * HOUR) });
      soon(back, `${c.name} ready again, roughly`);
    }
    if (done < times && left < DAY) toDo++;
    const into = !reset || reset.every === "month" ? "later" : reset.every;
    lists[into].items.push({ id: c.id, name: c.name, times, done, note: reset && reset !== main[into as "day" | "week"] ? `ends in ${duration(left)}` : undefined });
  }

  const banner = (b: BannerDef, c: CounterDef): Banner => {
    const key = `${b.id}/${c.id}`;
    const since = d.counters[key] ?? 0;
    const sure = d.guaranteed[key] ?? false;
    const all = d.pulls[b.id] ?? [];
    const got = prizes(c, all);
    const saved = affordable(b, d.wallet);
    const tries = saved || 10;
    const most = mostPulls(c, since, sure);
    const money = (id: string) => pack.currencies.find((x) => x.id === id)!.name;
    return {
      id: key, name: b.counters.length > 1 ? `${b.name}, ${c.name}` : b.name, prize: c.name,
      since, soft: c.softFrom, hard: c.hard, saved, tries,
      ...(c.featured && { featured: c.featured.name, sure }),
      chance: percent(chanceFeatured(c, since, sure, tries)), chanceSure: SURE[c.certainty],
      most, mostCost: `${amount(most * b.pays[0]!.perPull)} ${money(b.pays[0]!.currency)}`,
      pays: b.pays.map((p) => ({ id: p.currency, name: money(p.currency), have: d.wallet[p.currency] ?? 0 })),
      note: c.note,
      other: d.countPending[key],
      ...(got.length > 0 && {
        kept: all.length,
        // The count of the very first one may have begun before the history does.
        last: got.map((p, i) => ({ name: p.name, pulls: p.pulls, won: p.won, ...(i === 0 && p.pulls < c.hard && { least: true }) })).reverse().slice(0, 12),
      }),
    };
  };

  const still = <T extends { ends: number }>(x: T[] = []) => x.filter((e) => e.ends > now).sort((a, b) => a.ends - b.ends);
  const read = (...parts: (keyof About)[]) => {
    const at = Math.max(0, ...parts.map((p) => d.aboutAt[p] ?? 0));
    return at ? { read: now - at < 60_000 ? "Read just now." : `Read ${duration(now - at)} ago.` } : {};
  };
  const col = pack.collection;
  const person = (o: Owned): Person => {
    const sets = new Map<string, number>();
    for (const p of o.pieces ?? []) sets.set(p.set, (sets.get(p.set) ?? 0) + 1);
    return {
      id: o.id, name: o.name, rarity: o.rarity, level: o.level, rank: `${col!.rank}${o.rank}`, kind: [o.element, o.kind].filter(Boolean).join(", "),
      tone: o.element && col!.tones[o.element], typed: o.typed, skills: o.skills ?? [],
      ...(o.gear && { gear: { name: o.gear.name, note: `Level ${o.gear.level}, ${col!.gearRank}${o.gear.rank}, ${o.gear.rarity} stars` } }),
      sets: [...sets].filter(([, n]) => n > 1).map(([name, n]) => `${n} of ${name}`),
      pieces: (o.pieces ?? []).map((p) => ({ slot: p.slot, name: p.name, level: p.level, main: p.main.join(" "), subs: p.subs.map(([name, value]) => `${name} ${value}`) })),
    };
  };

  const price = pack.banners[0]?.pays[0];
  const events = still(d.about.events).filter((e) => !e.done);
  const left = events.reduce((n, e) => n + (e.pays && e.pays.currency === price?.currency ? e.pays.amount : 0), 0);
  const areas = d.about.areas ?? [];
  const backlog = (): GameContent["backlog"] => ({
    pulls: d.about.events && price ? Math.floor(left / price.perPull) : null, what: "left in the events running now", parts: [],
    areas: areas.filter((a) => !areas.some((p) => p.id === a.parent)).sort((a, b) => Number(a.share >= 1) - Number(b.share >= 1) || b.share - a.share).map((a) => {
      const low = areas.filter((x) => x.parent === a.id && x.share < 1).sort((x, y) => x.share - y.share)[0];
      return { id: a.id, name: a.name, share: a.share, typed: a.typed, note: a.typed ? `${Math.round(a.share * 100)}%, typed in` : a.share >= 1 ? "Finished" : low ? `Least explored: ${low.name}, ${Math.floor(low.share * 100)}%` : "Explored" };
    }),
    events: events.map((e) => ({ name: e.name, ends: `${duration(e.ends - now)} left`, worth: e.pays ? `${amount(e.pays.amount)} ${pack.currencies.find((c) => c.id === e.pays!.currency)?.name ?? ""}` : "" })),
    ...read("events", "areas"),
  });
  const trials = still(d.about.trials).map((t) => ({ ...t, ends: duration(t.ends - now) }));

  const versions = new Map<string, GameContent["leaks"][number]>();
  for (const l of visibleLeaks(state).filter((x) => x.packId === pack.id)) {
    const v = versions.get(l.version) ?? { version: `Version ${l.version}`, items: [] };
    v.items.push({ name: l.name, kind: l.kind, note: l.note, source: `${l.source}, ${l.fetched}` });
    versions.set(l.version, v);
  }

  const [one, many] = pack.pullWords.map((w) => w.charAt(0).toUpperCase() + w.slice(1)) as [string, string];
  return {
    id: pack.id, name: pack.name, short: pack.shortName ?? pack.name, account: account.name, server: server.name,
    energies, timers, next: next.sort((a, b) => a.hours - b.hours),
    lists: Object.values(lists).filter((l) => l.items.length > 0),
    headline: has("checklist") ? (toDo ? `${toDo} still to do today` : "Nothing left to do today") : "",
    ...(has("pulls") && pack.banners.length > 0 && { pulls: { one, many, banners: pack.banners.flatMap((b) => b.counters.map((c) => banner(b, c))), running: still(d.about.running).map((r) => ({ ...r, ends: `${duration(r.ends - now)} left` })) } }),
    ...(trials.length > 0 && { trials }),
    ...(col && {
      backlog: backlog(),
      roster: { one: col.one, many: col.many, gear: col.gear, pieces: col.pieces, skills: col.skills, maxLevel: col.maxLevel, maxRank: col.maxRank, people: (d.about.owned ?? []).map(person).sort((a, b) => b.level - a.level || b.rarity - a.rarity || a.name.localeCompare(b.name)), ...read("owned") },
    }),
    leaksOn: state.settings.showLeaks,
    leaks: [...versions.values()],
  };
}

export function actionsFor(store: Store, pack: GamePack, accountId: string): Actions {
  const counter = (key: string) => pack.banners.flatMap((b) => b.counters.map((c) => ({ key: `${b.id}/${c.id}`, c }))).find((x) => x.key === key)?.c;
  return {
    spend: (staminaId, n) => void store.do({ do: "spendStamina", accountId, staminaId, amount: n }),
    setEnergy: (staminaId, value) => void store.do({ do: "typeStamina", accountId, staminaId, value }),
    settle: (staminaId, take) => void store.do({ do: "settlePending", accountId, staminaId, take }),
    tick: (itemId, count) => void store.do({ do: "check", accountId, itemId, count }),
    setPity: (key, pulls) => void store.do({ do: "setCounter", accountId, key, pulls: Math.min((counter(key)?.hard ?? 1) - 1, pulls) }),
    gotOne: (key, featured) => void store.do({ do: "hit", accountId, key, featured }),
    setSure: (key, on) => void store.do({ do: "setGuarantee", accountId, key, on }),
    save: (currency, n) => void store.do({ do: "setWallet", accountId, currency, amount: n }),
    settlePity: (key, take) => void store.do({ do: "settleCounter", accountId, key, take }),
    addPerson: (p) => void store.do({ do: "addOwned", accountId, owned: { id: `typed-${p.name.toLowerCase()}`, ...p } }),
    dropPerson: (personId) => void store.do({ do: "removeOwned", accountId, id: personId }),
    setArea: (name, percent) => void store.do({ do: "setArea", accountId, name, share: percent / 100 }),
    dropArea: (areaId) => void store.do({ do: "removeArea", accountId, id: areaId }),
    showLeaks: (showLeaks) => void store.do({ do: "settings", change: { showLeaks } }),
  };
}
