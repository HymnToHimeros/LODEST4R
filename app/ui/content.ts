import type { Actions, Banner, Energy, GameContent, Item, Person } from "../../design/screens/types";
import { affordable, chanceByRun, chanceFeatured, comesBack, daysUntil, duration, gameDay, mostPulls, nextReset, pieceScore, prizes, resetShare, runKey, staminaNow, staminaOf, withCaps } from "../core/calc";
import type { Store } from "../core/host";
import type { Pictures } from "../core/pictures";
import { emptyData, plainName, visibleLeaks } from "../core/state";
import { choicesOf, needsOf, ownPages } from "./own";
import type { About, Account, AccountData, AppState, BagPiece, BannerDef, Certainty, CounterDef, GamePack, MarkDef, Need, Owned, Piece, ResetDef, StaminaDef } from "../core/types";

// The only place where the code and the design meet.
// What was saved goes in, what the screens show comes out. Taps go back through actionsFor.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
const percent = (x: number) => (x >= 1 ? "100%" : x > 0.999 ? "99.9%" : `${(x * 100).toFixed(1)}%`);
const clock = (t: number) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayNames = (d: number[]) => [...d].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((n) => DAYS[n]!.slice(0, 3)).join(", ");
const amount = (n: number) => n.toLocaleString("en-GB");

function when(t: number, now: number): string {
  const day = (x: number) => new Date(x).toDateString();
  const name = day(t) === day(now) ? "today" : day(t) === day(now + DAY) ? "tomorrow" : new Date(t).toLocaleDateString("en-GB", t - now < 6 * DAY ? { weekday: "long" } : { day: "numeric", month: "long" });
  return `${name} at ${clock(t)}`;
}

/** Only a guess: readings are minutes apart, and playing without spending leaves no trace. */
function playing(d: AccountData | undefined, now: number): string | undefined {
  const ago = now - (d?.playedAt ?? 0);
  return ago < 20 * 60_000 ? "Probably playing now" : ago < 2 * DAY ? `Probably last played ${duration(ago)} ago` : undefined;
}

/** For a stamina that is lost once it is full: what to spend now, and how long that lasts. */
function waste(def: StaminaDef, live: { value: number; fullAt: number; full: boolean }, now: number): string | undefined {
  if (live.full) return "It is full, so everything it would fill now is lost.";
  if (live.fullAt - now > 10 * HOUR) return undefined;
  const spend = def.spends?.find((n) => n <= live.value);
  const lasts = spend && live.fullAt + spend * def.secondsPerPoint * 1000;
  return `Anything past ${def.cap} is lost.${lasts ? ` Spend ${spend} before then and it lasts until ${when(lasts, now)}.` : ""}`;
}

export function contentOf(state: AppState, pack: GamePack, account: Account, now: number, pics?: Pictures): GameContent {
  const d = state.data[account.id] ?? emptyData();
  const server = pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!;
  const has = (f: keyof GamePack["features"]) => pack.features[f] !== "absent";
  const next: GameContent["next"] = [];
  const soon = (t: number, what: string) => t > now && t - now < DAY && next.push({ hours: (t - now) / HOUR, time: clock(t), what });

  const staminas = withCaps(pack.stamina, d.caps);
  const energies: Energy[] = !has("stamina") ? [] : staminas.map((def) => {
    const live = staminaOf(staminas, d.stamina, def.id, now);
    const short = def.shortName ?? def.name;
    // One that waits for another to fill first has no sensible time of its own yet.
    const first = def.after && staminaOf(staminas, d.stamina, def.after, now);
    const filling = live && !live.full && live.fullAt < Infinity && (!def.after || (first && first.full));
    if (filling) soon(live.fullAt, `${short} is full`);
    return {
      id: def.id, name: def.name, short, cap: def.cap, spends: def.spends ?? [], sure: SURE.estimated,
      now: live ? live.value : null,
      full: filling ? duration(live.fullAt - now) : "",
      at: filling ? when(live.fullAt, now) : "",
      other: d.pending[def.id]?.value,
      ...(def.grows && { grows: true }),
      ...(def.warns && live && { warn: waste(def, live, now) }),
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
    const into = reset?.every === "day" || reset?.every === "week" ? reset.every : "later";
    lists[into].items.push({ id: c.id, name: c.name, times, done, note: reset && reset !== main[into as "day" | "week"] ? `ends in ${duration(left)}` : undefined });
  }

  const days = daysUntil(d.plan.until, now);
  const income = pack.income ?? [];
  const grown = income.filter((i) => d.plan.from.includes(i.id)).reduce((n, i) => n + i.perDay * days, d.plan.extra);
  const coin = pack.banners[0]?.pays[0]?.currency;

  const banner = (b: BannerDef, c: CounterDef): Banner => {
    const key = `${b.id}/${c.id}`;
    const since = d.counters[key] ?? 0;
    const sure = d.guaranteed[key] ?? false;
    const all = d.pulls[b.id] ?? [];
    const got = prizes(c, all);
    const saved = affordable(b, d.wallet);
    const tries = saved || 10;
    const later = days > 0 && coin ? affordable(b, { ...d.wallet, [coin]: (d.wallet[coin] ?? 0) + grown }) : undefined;
    const run = b.run && { at: d.counters[runKey(b)] ?? 0, had: d.guaranteed[runKey(b)] ?? false };
    // Losing here only helps by bringing the banner's own guarantee closer, and that one comes once.
    const within = c.featured?.within && run && !run.had ? c.featured.within : undefined;
    const most = within ? Math.max(1, within - run!.at) : c.featured?.within ? c.hard - since : mostPulls(c, since, sure);
    const chanceOf = (n: number) => (c.featured?.within ? chanceByRun(c, since, run?.had ? -Infinity : run?.at ?? 0, n) : chanceFeatured(c, since, sure, n));
    const mark = (m: MarkDef, at: number) => {
      const again = m.every && at >= m.at;
      const passed = again ? (at - m.at) % m.every! : Math.min(at, m.at);
      return { id: m.id, name: m.name, at: passed, of: again ? m.every! : m.at, note: m.note, got: !again && (at >= m.at || (m.at === c.featured?.within && run?.had === true)) };
    };
    const money = (id: string) => pack.currencies.find((x) => x.id === id)!.name;
    return {
      id: key, name: b.counters.length > 1 ? `${b.name}, ${c.name}` : b.name, prize: c.name,
      since, soft: c.softFrom, hard: c.hard, saved, tries,
      ...(c.featured && { featured: c.featured.name, ...(!c.featured.within && { sure }) }),
      ...(run && b.run && {
        run: { at: run.at, next: !b.run.carries, ...(c.featured?.within && { had: run.had }), other: d.countPending[runKey(b)]?.since },
        also: b.run.marks.filter((m) => m.count).map((m) => mark(m, run.at)),
        gifts: b.run.marks.filter((m) => !m.count).map((m) => mark(m, run.at)),
      }),
      chance: percent(chanceOf(tries)), chanceSure: SURE[c.certainty],
      most, mostCost: `${amount(most * b.pays[0]!.perPull)} ${money(b.pays[0]!.currency)}`,
      pays: b.pays.map((p) => ({ id: p.currency, name: money(p.currency), have: d.wallet[p.currency] ?? 0, other: d.walletPending[p.currency] })),
      note: c.note,
      ...(later !== undefined && { later: { tries: later, chance: percent(chanceOf(later)) } }),
      other: d.countPending[key],
      ...(got.length > 0 && {
        kept: all.length,
        // The count of the very first one may have begun before the history does.
        last: got.map((p, i) => ({ name: p.free ? `${p.name}, from free pulls` : p.name, face: pics?.person(p.name)?.face ?? pics?.gear(p.name), pulls: p.pulls, won: p.won, ...(i === 0 && !p.free && p.pulls < c.hard && { least: true }) })).reverse().slice(0, 12),
      }),
    };
  };

  const still = <T extends { ends: number }>(x: T[] = []) => x.filter((e) => e.ends > now).sort((a, b) => a.ends - b.ends);
  const read = (...parts: (keyof About)[]) => {
    const at = Math.max(0, ...parts.map((p) => d.aboutAt[p] ?? 0));
    return at ? { read: now - at < 60_000 ? "Read just now." : `Read ${duration(now - at)} ago.` } : {};
  };
  const col = pack.collection;
  const wants = (who: string) => d.wants[who] ?? col!.firstStats;
  const choices = (who: string) => Object.keys(col!.stats).map((id) => ({ id, name: id, on: wants(who).includes(id) }));
  const scoreOf = (p: Piece, who: string) => (col!.fixed ? null : pieceScore(p, wants(who), col!.stats, col!.rolls));
  const typed = (who: string) => d.typedPieces.filter((p) => plainName(p.who ?? "") === plainName(who));
  const whole = (n: number | null) => (n === null ? undefined : `${Math.round(n * 100)}%`);
  // A main stat without its size only has a % behind it.
  const piece = (p: Piece & { id?: string }, who: string) => ({ ...(p.id && { typed: p.id }), slot: p.slot, name: p.name, level: p.level, pic: pics?.piece(p.set, p.slot), main: p.main[1] === "%" ? `${p.main[0]}%` : p.main.join(" ").trim(), subs: p.subs.map(([name, value]) => `${name} ${value}`), score: whole(scoreOf(p, who)) });
  const rarity = (n: number) => col?.rarities?.[n] ?? `${n} stars`;
  const person = (known: Owned): Person => {
    // Pieces typed in by hand replace whatever a connection found for this character.
    const o = typed(known.name).length ? { ...known, pieces: typed(known.name) } : known;
    const sets = new Map<string, number>();
    const scores = (o.pieces ?? []).map((p) => scoreOf(p, o.id)).filter((n) => n !== null);
    const look = pics?.person(o.name, o.id);
    const group = o.element ?? look?.element;
    for (const p of o.pieces ?? []) sets.set(p.set, (sets.get(p.set) ?? 0) + 1);
    return {
      id: o.id, name: o.name, rarity: o.rarity || look?.rarity || 0, level: o.level, rank: `${col!.rank}${o.rank}`, kind: [group, o.kind ?? look?.kind].filter(Boolean).join(", "), group, art: look?.art, card: look?.card, face: look?.face,
      ranks: Array.from({ length: col!.maxRank }, (_, i) => ({ pic: look?.ranks[i], on: i < o.rank })),
      tone: group && col!.tones[group], typed: o.typed, goal: d.goals.find((g) => g.id === o.id || plainName(g.name) === plainName(o.name)),
      stats: choices(o.id), score: scores.length ? whole(scores.reduce((a, b) => a + b, 0) / scores.length) : undefined, 
      // Some have an extra skill in between, but the first two and the last are always in this order.
      skills: (o.skills ?? []).map((s, i, all) => ({ ...s, pic: look?.named ? look.named[s.name] : look?.skills[i < 2 ? i : i === all.length - 1 ? 2 : 9] })),
      ...(o.gear && { gear: { name: o.gear.name, pic: pics?.gear(o.gear.name), note: `Level ${o.gear.level}, ${col!.gearRank}${o.gear.rank}${o.gear.rarity ? `, ${rarity(o.gear.rarity)}` : ""}` } }),
      sets: [...sets].filter(([, n]) => n > 1).map(([name, n]) => `${n} of ${name}`),
      ...(col!.fixed ? { pieces: [], kit: kit(o) } : { pieces: (o.pieces ?? []).map((p) => piece(p, o.id)) }),
    };
  };

  /** Pieces that are always the same: one place for each, and what is still to be made. */
  const kit = (o: Owned): Person["kit"] => {
    const worn = o.pieces ?? [];
    const sets = new Map<string, number>();
    for (const p of worn) if (p.set) sets.set(p.set, (sets.get(p.set) ?? 0) + 1);
    const best = [...sets].sort((a, b) => b[1] - a[1])[0];
    const makes = (d.lists.makes ?? []).filter((m) => plainName(String(m.who ?? "")) === plainName(o.name));
    return {
      name: col!.pieces, side: best && best[1] > 1 ? `${best[1]} from ${best[0]}` : worn.length ? "" : "Nothing known yet",
      slots: [
        ...col!.fixed!.map((slot, i) => {
          // Two places can have the same name, so the second one takes the second piece.
          const p = worn.filter((x) => x.slot === slot)[col!.fixed!.slice(0, i).filter((s) => s === slot).length];
          return { slot, name: p?.name ?? "Empty", note: p ? [p.level && `Level ${p.level}`, p.subs.map(([n, v]) => `${n} ${v}`).join(", ")].filter(Boolean).join(". ") : "", have: p !== undefined, pic: p && pics?.piece(p.set, p.name), ...(p && "id" in p && { typed: String(p.id) }) };
        }),
        ...makes.map((m) => ({ slot: "Still to make", name: m.name, note: needsOf(d, m).map(([n, k]) => `${amount(k)} ${n}`).join(", "), have: false, pic: pics?.piece("", m.name) })),
      ],
    };
  };

  const form = () => {
    const slots = col!.fixed ?? col!.slots;
    return slots && { type: { slots, stats: Object.keys(col!.stats), most: col!.rolls?.open ?? 4, people: (d.about.owned ?? []).map((o) => o.name) } };
  };

  // Without a list of the whole bag, what the characters wear is all there is to show.
  const bag = (): GameContent["bag"] => {
    const all: (BagPiece & { id?: string })[] = [...d.typedPieces, ...(d.about.bag?.pieces ?? (d.about.owned ?? []).flatMap((o) => (o.pieces ?? []).map((p) => ({ ...p, who: o.name }))))];
    const full = col!.pieceLevels ?? { max: 20, step: 4 };
    const slots = [...new Set(all.map((p) => p.slot))];
    return {
      ...form(),
      name: col!.bag!, pieces: col!.pieces, gear: col!.gear, stats: choices(""), slots,
      items: all.map((p) => ({ p, n: scoreOf(p, "") ?? 0 })).sort((a, b) => b.n - a.n).map(({ p }) => ({ ...piece(p, ""), set: p.set, who: p.who, stars: p.rarity, left: p.level < full.max ? `${Math.ceil((full.max - p.level) / full.step)} upgrades to go` : undefined })),
      weapons: (d.about.bag?.gear ?? []).toSorted((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((w) => ({ name: w.name, pic: pics?.gear(w.name), note: [`Level ${w.level}`, `${col!.gearRank}${w.rank}`, w.who].filter(Boolean).join(", ") })),
      things: Object.entries(d.about.bag?.things ?? {}).map(([name, count]) => ({ name, count, pic: pics?.thing(name) })).sort((a, b) => a.name.localeCompare(b.name)),
      ...read(d.about.bag ? "bag" : "owned"),
    };
  };

  const price = pack.banners[0]?.pays[0];
  const events = still(d.about.events).filter((e) => !e.done);
  const left = events.reduce((n, e) => n + (e.pays && e.pays.currency === price?.currency ? e.pays.amount : 0), 0);
  const areas = d.about.areas ?? [];
  /** Only once something there was marked, because an untouched map says nothing. */
  const unmarked = (area: string) => {
    const kinds = Object.values(d.map?.left[area] ?? {});
    const n = kinds.reduce((sum, [left]) => sum + left, 0);
    return n > 0 && n < kinds.reduce((sum, [, all]) => sum + all, 0) ? `${amount(n)} left on your map` : "";
  };
  const backlog = (): GameContent["backlog"] => ({
    pulls: d.about.events && price ? Math.floor(left / price.perPull) : null, what: "left in the events running now", parts: [], noAreas: col!.areas === false,
    areas: areas.filter((a) => !areas.some((p) => p.id === a.parent)).sort((a, b) => Number(a.share >= 1) - Number(b.share >= 1) || b.share - a.share).map((a) => {
      const low = areas.filter((x) => x.parent === a.id && x.share < 1).sort((x, y) => x.share - y.share)[0];
      return { id: a.id, name: a.name, share: a.share, typed: a.typed, note: [a.typed ? `${Math.round(a.share * 100)}%, typed in` : a.share >= 1 ? "Finished" : low ? `Least explored: ${low.name}, ${Math.floor(low.share * 100)}%` : "Explored", unmarked(a.name)].filter(Boolean).join(". ") };
    }),
    events: events.map((e) => ({ name: e.name, ends: `${duration(e.ends - now)} left`, worth: e.pays ? `${amount(e.pays.amount)} ${pack.currencies.find((c) => c.id === e.pays!.currency)?.name ?? ""}` : "" })),
    ...read("events", "areas"),
  });
  const today = gameDay(main.day, offset, now);
  const planner = (): GameContent["planner"] => {
    const open = (n: Need) => n.days?.includes(today);
    const all = (d.about.needs ?? []).filter((n) => n.left > 0);
    const group = (name: string, needs: Need[], today = false) => ({
      name, today,
      items: needs.sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "")).map((n) => ({
        id: n.id, name: n.name, left: n.left, typed: n.typed, pic: pics?.thing(n.name),
        note: [n.from, n.days && !open(n) && dayNames(n.days), n.who?.length && `for ${n.who.join(", ")}`, n.typed && "typed in"].filter(Boolean).join(", "),
      })),
    });
    return {
      goals: d.goals.map((g) => ({ id: g.id, name: g.name, face: pics?.person(g.name, g.id)?.face, text: `Level ${g.level}, ${/^.+[A-Z]/.test(col!.gear) ? col!.gear : col!.gear.toLowerCase()} ${g.gear}, ${col!.skills.toLowerCase()} ${g.skills}`, tone: col!.tones[(d.about.owned ?? []).find((o) => o.id === g.id)?.element ?? ""] })),
      groups: [group(`Open today, ${DAYS[today]}`, all.filter(open), true), group("On other days", all.filter((n) => n.days && !open(n))), group("Any day", all.filter((n) => !n.days))].filter((g) => g.items.length > 0),
      days: [{ id: "", name: "Any day" }, ...col!.openDays.map((x) => ({ id: x.join(), name: dayNames(x) }))],
      ...read("needs"),
    };
  };
  const others = state.accounts.filter((a) => a.packId === pack.id && a.id !== account.id).map((a) => {
    const x = state.data[a.id];
    const def = withCaps(pack.stamina, x?.caps)[0];
    const live = def && staminaNow(def, x?.stamina[def.id], now);
    const at = pack.servers.find((s) => s.id === a.server)?.name;
    return { id: a.id, name: `${a.name}, ${at}`, energy: live ? `${def.shortName ?? def.name} ${live.value} of ${def.cap}${live.full ? ", full" : `, full in ${duration(live.fullAt - now)}`}` : "Nothing typed in yet", playing: playing(x, now) };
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
    ...(has("pulls") && pack.banners.length > 0 && { pulls: { ...(pack.pullsTitle && { title: pack.pullsTitle }), one, many, banners: pack.banners.flatMap((b) => b.counters.map((c) => banner(b, c))), running: still(d.about.running).map((r) => ({ ...r, prizes: r.prizes.map((name) => ({ name, art: pics?.person(name)?.art, card: pics?.person(name)?.card, pic: pics?.gear(name) })), ends: `${duration(r.ends - now)} left` })), ...(income.length > 0 && coin && { saving: { until: d.plan.until, days, extra: d.plan.extra, unit: pack.currencies.find((c) => c.id === coin)!.name, income: income.map((i) => ({ id: i.id, name: i.name, note: `${i.perDay} a day`, on: d.plan.from.includes(i.id) })) } }) } }),
    playing: playing(d, now),
    ...(others.length > 0 && { others }),
    ...(trials.length > 0 && { trials }),
    ...(col && {
      backlog: backlog(),
      planner: planner(),
      ...(col.bag && { bag: bag() }),
      roster: { one: col.one, many: col.many, gear: col.gear, pieces: col.pieces, skills: col.skills, maxLevel: col.maxLevel, maxRank: col.maxRank, maxSkill: col.maxSkill ?? 10, rarities: col.rarities, people: (d.about.owned ?? []).map(person).sort((a, b) => b.level - a.level || b.rarity - a.rarity || a.name.localeCompare(b.name)), ...form(), ...read("owned") },
    }),
    ...ownPages(pack, d, offset, now, (id) => energies.find((e) => e.id === id)?.now ?? null, pics),
    ...(pack.notice && { notice: pack.notice }),
    leaksOn: state.settings.showLeaks,
    leaks: [...versions.values()],
  };
}

export function actionsFor(store: Store, pack: GamePack, accountId: string): Actions {
  const counter = (key: string) => pack.banners.flatMap((b) => b.counters.map((c) => ({ key: `${b.id}/${c.id}`, c }))).find((x) => x.key === key)?.c;
  const bannerOf = (key: string) => key.split("/")[0]!;
  const data = () => store.state.data[accountId] ?? emptyData();
  const own = (key: string, value: number) => ({ do: "own" as const, accountId, key, value });
  const drop = (list: string, id: string) => ({ do: "drop" as const, accountId, list, id });
  return {
    own: (page, itemId, value) => {
      const d = data();
      if (page === "album" && itemId.startsWith("*")) {
        const kind = itemId.slice(1);
        const all = [...(d.about.album ?? []), ...(d.lists.album ?? [])].filter((i) => !kind || i.kind === kind);
        return void store.do(...all.map((i) => own(`album/${i.name}`, value)));
      }
      if (page === "workshop") {
        // Made: what it took is gone from the depot.
        const item = d.lists.makes?.find((m) => m.id === itemId);
        if (!item) return;
        return void store.do(...needsOf(d, item).map(([name, n]) => own(`stock/${name}`, Math.max(0, (d.own[`stock/${name}`] ?? 0) - n))), drop("makes", itemId));
      }
      if (page === "raise") {
        // One try: it worked, or it failed and the next step comes closer.
        if (value) return void store.do(own(`step/${itemId}`, (d.own[`step/${itemId}`] ?? 0) + 1), own(`tries/${itemId}`, 0));
        return void store.do(own(`tries/${itemId}`, (d.own[`tries/${itemId}`] ?? 0) + 1));
      }
      if (page === "works" && itemId !== "power") {
        const plan = d.lists.plan?.[0];
        const item = { id: "plan", name: String(plan?.name ?? choicesOf(d)[0] ?? ""), rate: Number(plan?.rate) || 6, ...(itemId === "want" ? { name: choicesOf(d)[value] ?? "" } : { rate: Math.max(1, value) }) };
        return void store.do({ do: "keep", accountId, list: "plan", item });
      }
      if (page === "town" && itemId === "collected") return void store.do(own("town/collected", Date.now()));
      void store.do(own(`${page}/${itemId}`, value));
    },
    keep: (list, item) => {
      const name = item.name ?? "";
      if (!name) return;
      // Two of the same piece can be wanted for two characters, so the name alone isn't enough.
      const itemId = [plainName(name), plainName(item.who ?? item.stat ?? item.group ?? ""), ...(list === "raises" ? [plainName(item.stat ?? "")] : [])].filter(Boolean).join("-");
      void store.do({ do: "keep", accountId, list, item: { ...item, id: itemId, name } });
    },
    drop: (list, itemId) => void store.do(drop(list, list === "album" ? plainName(itemId) : itemId), ...(list === "raises" ? [own(`step/${itemId}`, 0), own(`tries/${itemId}`, 0)] : [])),
    addPiece: (p) => void store.do({ do: "typePiece", accountId, piece: { id: `piece-${Date.now()}`, slot: p.slot, name: p.name, set: p.name, rarity: 5, level: p.level, main: [p.main, ""], subs: p.subs.map(([n, v]) => [n.replace(/%$/, ""), n.endsWith("%") && !v.endsWith("%") ? `${v}%` : v, 1]), ...(p.who && { who: p.who }) } }),
    dropPiece: (pieceId) => void store.do({ do: "dropPiece", accountId, id: pieceId }),
    spend: (staminaId, n) => void store.do({ do: "spendStamina", accountId, staminaId, amount: n }),
    setEnergy: (staminaId, value) => void store.do({ do: "typeStamina", accountId, staminaId, value }),
    settle: (staminaId, take) => void store.do({ do: "settlePending", accountId, staminaId, take }),
    tick: (itemId, count) => void store.do({ do: "check", accountId, itemId, count }),
    setMost: (staminaId, cap) => void store.do({ do: "setCap", accountId, staminaId, cap }),
    pulled: (key, count) => void store.do({ do: "pull", accountId, banner: bannerOf(key), count }),
    setRun: (key, pulls) => void store.do({ do: "setCounter", accountId, key: `${bannerOf(key)}/run`, pulls }),
    settleRun: (key, take) => void store.do({ do: "settleCounter", accountId, key: `${bannerOf(key)}/run`, take }),
    newBanner: (key) => void store.do({ do: "newBanner", accountId, banner: bannerOf(key) }),
    setPity: (key, pulls) => void store.do({ do: "setCounter", accountId, key, pulls: Math.min((counter(key)?.hard ?? 1) - 1, pulls) }),
    gotOne: (key, featured) => void store.do({ do: "hit", accountId, key, featured }),
    setSure: (key, on) => void store.do({ do: "setGuarantee", accountId, key, on }),
    settleSaved: (currency, take) => void store.do({ do: "settleWallet", accountId, currency, take }),
    save: (currency, n) => void store.do({ do: "setWallet", accountId, currency, amount: n }),
    settlePity: (key, take) => void store.do({ do: "settleCounter", accountId, key, take }),
    addPerson: (p) => void store.do({ do: "addOwned", accountId, owned: { id: `typed-${p.name.toLowerCase()}`, ...p } }),
    dropPerson: (personId) => void store.do({ do: "removeOwned", accountId, id: personId }),
    want: (who, stat, on) => {
      const now = store.state.data[accountId]?.wants[who] ?? pack.collection?.firstStats ?? [];
      void store.do({ do: "want", accountId, who, stats: on ? [...now, stat] : now.filter((x) => x !== stat) });
    },
    setGoal: (goalId, goal) => {
      const name = store.state.data[accountId]?.about.owned?.find((o) => o.id === goalId)?.name ?? goalId;
      void store.do(goal ? { do: "setGoal", accountId, goal: { id: goalId, name, ...goal } } : { do: "removeGoal", accountId, id: goalId });
    },
    addNeed: (name, count, days) => void store.do({ do: "addNeed", accountId, need: { name, amount: count, left: count, ...(days && { days: days.split(",").map(Number) }) } }),
    gotNeed: (needId, count) => void store.do({ do: "gotNeed", accountId, id: needId, count }),
    setSaving: (change) => void store.do({ do: "setPlan", accountId, change }),
    setIncome: (incomeId, on) => {
      const from = (store.state.data[accountId]?.plan.from ?? []).filter((x) => x !== incomeId);
      void store.do({ do: "setPlan", accountId, change: { from: on ? [...from, incomeId] : from } });
    },
    useAccount: (other) => void store.do({ do: "useAccount", packId: pack.id, accountId: other }),
    setArea: (name, percent) => void store.do({ do: "setArea", accountId, name, share: percent / 100 }),
    dropArea: (areaId) => void store.do({ do: "removeArea", accountId, id: areaId }),
    showLeaks: (showLeaks) => void store.do({ do: "settings", change: { showLeaks } }),
  };
}
