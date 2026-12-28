import type { Actions, Banner, Challenge, Energy, GameContent, Item, Person } from "../../design/screens/types";
import { affordable, chanceFeatured, comesBack, daysUntil, duration, gameDay, mostPulls, nextReset, pieceScore, prizes, resetShare, staminaNow, staminaOf } from "../core/calc";
import { betterOnes, outlook, wantsOf } from "../core/gear";
import type { Store } from "../core/host";
import { byMonth, chanceCurve, luckOf, pullsFor, type Wish } from "../core/luck";
import type { Pictures } from "../core/pictures";
import { emptyData, plainName, visibleLeaks } from "../core/state";
import { comingUp } from "../core/versions";
import type { About, Account, AccountData, AppState, BannerDef, Certainty, CounterDef, GamePack, Need, Owned, Piece, ResetDef } from "../core/types";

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

/** Remembers the last answers, because the same sums are asked for every few seconds. The keys are parts of the saved state, which never change once made. */
function once<K extends object, V>(size = 12) {
  const kept: { on: unknown[]; is: V }[] = [];
  return (on: (K | string | undefined)[], work: () => V): V => {
    const had = kept.find((x) => x.on.length === on.length && x.on.every((y, i) => y === on[i]));
    if (had) return had.is;
    const is = work();
    kept.unshift({ on, is });
    kept.length = Math.min(kept.length, size);
    return is;
  };
}
const curves = once<object, number[]>(30);
const lucks = once<object, ReturnType<typeof luckOf>>(30);
const bags = once<object, GameContent["bag"]>(8);
const people = once<object, Person[]>(8);

/** Only a guess: readings are minutes apart, and playing without spending leaves no trace. */
function playing(d: AccountData | undefined, now: number): string | undefined {
  const ago = now - (d?.playedAt ?? 0);
  return ago < 20 * 60_000 ? "Probably playing now" : ago < 2 * DAY ? `Probably last played ${duration(ago)} ago` : undefined;
}

export function contentOf(state: AppState, pack: GamePack, account: Account, now: number, pics?: Pictures): GameContent {
  const d = state.data[account.id] ?? emptyData();
  const server = pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!;
  const col = pack.collection;
  const has = (f: keyof GamePack["features"]) => pack.features[f] !== "absent";
  const next: GameContent["next"] = [];
  const soon = (t: number, what: string) => t > now && t - now < DAY && next.push({ hours: (t - now) / HOUR, time: clock(t), what });

  const energies: Energy[] = !has("stamina") ? [] : pack.stamina.map((def) => {
    const live = staminaOf(pack.stamina, d.stamina, def.id, now);
    const short = def.shortName ?? def.name;
    // One that waits for another to fill first has no sensible time of its own yet.
    const first = def.after && staminaOf(pack.stamina, d.stamina, def.after, now);
    const filling = live && !live.full && live.fullAt < Infinity && (!def.after || (first && first.full));
    if (filling) soon(live.fullAt, `${short} is full`);
    return {
      id: def.id, name: def.name, short, cap: def.cap, spends: def.spends ?? [], sure: SURE.estimated,
      now: live ? live.value : null,
      full: filling ? duration(live.fullAt - now) : "",
      at: filling ? when(live.fullAt, now) : "",
      other: d.pending[def.id]?.value,
    };
  });

  const still = <T extends { ends: number }>(x: T[] = []) => x.filter((e) => e.ends > now).sort((a, b) => a.ends - b.ends);
  const offset = server.utcOffset;
  const main = { day: pack.resets.find((r) => r.every === "day"), week: pack.resets.find((r) => r.every === "week") };
  const list = (name: string, r?: ResetDef) => ({ name, ends: r ? `ends in ${duration(nextReset(r, offset, now) - now)}` : "", items: [] as Item[] });
  const lists = { day: list("Today", main.day), week: list("This week", main.week), later: list("Now and then") };
  let toDo = 0;
  const trials = still(d.about.trials);
  /** A round may have a title of its own behind the challenge's name. */
  const same = (round: string, name: string) => plainName(round).startsWith(plainName(name));
  /** What the account says about a challenge is better than counting days. */
  const trialOf = (r: ResetDef) => trials.find((t) => same(t.name, r.name));
  const until = (r: ResetDef) => {
    const real = trialOf(r);
    return real ? duration(real.ends - now) : `${r.every === "days" ? "about " : ""}${duration(nextReset(r, offset, now) - now)}`;
  };
  const timers: GameContent["timers"] = !has("resets") ? [] : pack.resets.filter((r) => r.listed !== false).map((r) => ({
    name: r.name, left: until(r), share: resetShare(r, server.utcOffset, now),
  }));
  const challenges: Challenge[] = [];
  for (const c of has("checklist") ? pack.checklist : []) {
    const at = d.checks[c.id];
    const back = at === undefined ? 0 : comesBack(c, pack.resets, offset, at);
    const times = c.times ?? 1;
    const done = back > now ? Math.min(times, d.counts[c.id] ?? times) : 0;
    const reset = pack.resets.find((r) => r.id === c.reset);
    const left = reset ? nextReset(reset, offset, now) - now : Infinity;
    if (c.cooldownHours && done) {
      timers.push({ name: c.name, left: `${d.backRead?.[c.id] ? "" : "about "}${duration(back - now)}`, share: 1 - (back - now) / (c.cooldownHours * HOUR) });
      soon(back, `${c.name} ready again${d.backRead?.[c.id] ? "" : ", roughly"}`);
    }
    if (done < times && left < DAY) toDo++;
    // An item named like its own reset is a challenge, which gets a place of its own.
    if (reset && reset.id === c.id) {
      const t = trialOf(reset);
      challenges.push({ id: c.id, name: reset.name, left: until(reset), ticked: done >= times, ...(t && { done: t.done, of: t.of, unit: t.unit }) });
      continue;
    }
    const into = reset?.every === "day" || reset?.every === "week" ? reset.every : "later";
    lists[into].items.push({ id: c.id, name: c.name, times, done, note: c.cooldownHours && done ? `ready in ${d.backRead?.[c.id] ? "" : "about "}${duration(back - now)}` : reset && reset !== main[into as "day" | "week"] ? `ends in ${duration(left)}` : undefined });
  }
  for (const t of trials) if (!challenges.some((x) => same(t.name, x.name))) challenges.push({ name: t.name, left: duration(t.ends - now), done: t.done, of: t.of, unit: t.unit });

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
    const luck = all.length ? lucks([`${account.id} ${key} ${pack.version} ${all.length} ${all.at(-1)![0]}`], () => luckOf(c, all)) : null;
    const saved = affordable(b, d.wallet);
    const tries = saved || 10;
    const later = days > 0 && coin ? affordable(b, { ...d.wallet, [coin]: (d.wallet[coin] ?? 0) + grown }) : undefined;
    const most = mostPulls(c, since, sure);
    const money = (id: string) => pack.currencies.find((x) => x.id === id)!.name;
    return {
      id: key, name: b.counters.length > 1 ? `${b.name}, ${c.name}` : b.name, prize: c.name,
      since, soft: c.softFrom, hard: c.hard, saved, tries,
      ...(c.featured && { featured: c.featured.name, sure }),
      chance: percent(chanceFeatured(c, since, sure, tries)), chanceSure: SURE[c.certainty],
      most, mostCost: `${amount(most * b.pays[0]!.perPull)} ${money(b.pays[0]!.currency)}`,
      pays: b.pays.map((p) => ({ id: p.currency, name: money(p.currency), have: d.wallet[p.currency] ?? 0, other: d.walletPending[p.currency] })),
      note: c.note,
      ...(later !== undefined && { later: { tries: later, chance: percent(chanceFeatured(c, since, sure, later)) } }),
      other: d.countPending[key],
      ...(luck && { luck: {
        average: luck.average.toFixed(1), usual: luck.usual.toFixed(1), better: Math.round(luck.better * 100), best: luck.best, worst: luck.worst, of: luck.prizes,
        ...(c.featured?.standard && luck.tossed > 0 && { won: `${luck.won} of ${luck.tossed}`, usualWon: `${Math.round(c.featured.share * 100)}%` }),
      } }),
      ...(got.length > 0 && {
        kept: all.length,
        // The count of the very first one may have begun before the history does.
        last: got.map((p, i) => ({ name: p.name, face: pics?.person(p.name)?.face ?? pics?.gear(p.name), pulls: p.pulls, won: p.won, ...(i === 0 && p.pulls < c.hard && { least: true }) })).reverse().slice(0, 80),
        months: byMonth(all, now).map((m) => ({ name: new Date(m.at).toLocaleDateString("en-GB", { month: "short" }), pulls: m.pulls })),
      }),
    };
  };

  /** What the savings could go into: everything paid for with the same money as the first banner. */
  const wishlist = (): Partial<NonNullable<GameContent["pulls"]>> => {
    const first = pack.banners[0]!;
    const pay = first.pays[0]!;
    const same = pack.banners.filter((b) => JSON.stringify(b.pays) === JSON.stringify(first.pays)).flatMap((b) => b.counters.filter((c) => c.featured).map((c) => ({ b, c, key: `${b.id}/${c.id}` })));
    if (!same.length) return {};
    const copies = (key: string) => d.wish?.[key] ?? (!d.wish && key === same[0]!.key ? 1 : 0);
    const list: Wish[] = same.map(({ c, key }) => ({ counter: c, since: d.counters[key] ?? 0, sure: d.guaranteed[key] ?? false, copies: copies(key) }));
    const wanted = list.some((w) => w.copies > 0);
    const curve = wanted ? curves([`${pack.id} ${pack.version}`, JSON.stringify(list.map((w) => [w.since, w.sure, w.copies]))], () => chanceCurve(list)) : [];
    const chance = (n: number) => percent(curve[Math.min(n, curve.length - 1)] ?? 0);
    const saved = affordable(first, d.wallet);
    const perDay = income.filter((i) => d.plan.from.includes(i.id)).reduce((n, i) => n + i.perDay, 0);
    const by = (n: number, extra = 0) => affordable(first, { ...d.wallet, [pay.currency]: (d.wallet[pay.currency] ?? 0) + perDay * n + extra });
    /** How long it takes at this pace, or nothing if nothing comes in. */
    const wait = (pulls: number) => {
      if (pulls <= saved) return "You have enough";
      if (!perDay) return `${amount(pulls - saved)} more`;
      const n = Math.ceil(((pulls - saved) * pay.perPull - ((d.wallet[pay.currency] ?? 0) % pay.perPull)) / perDay);
      return `around ${new Date(now + n * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(n > 300 && { year: "numeric" }) })}`;
    };
    const half = pullsFor(curve, 0.5), most = pullsFor(curve, 0.9);
    const step = Math.max(1, Math.ceil((curve.length - 1) / 90));
    const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
    const WHAT = { version: ["begins", "Version"], half: ["second half", "Version"], stream: ["is shown off", "Version"] } as const;
    return {
      wish: {
        items: same.map(({ b, c, key }) => ({ id: key, name: b.name, prize: c.featured!.name, copies: copies(key), most: (col?.maxRank ?? 6) + 1 })),
        curve: curve.length ? [...curve.filter((_, i) => i % step === 0), 1] : [], most: Math.max(0, curve.length - 1), now: { pulls: saved, chance: chance(saved) },
        ...(wanted && days > 0 && { later: { pulls: by(days, d.plan.extra), chance: chance(by(days, d.plan.extra)), day: day(Date.parse(d.plan.until)) } }),
        marks: wanted ? [{ name: "Even odds", pulls: half, more: wait(half) }, { name: "Nine in ten", pulls: most, more: wait(most) }, { name: "Certain", pulls: curve.length - 1, more: wait(curve.length - 1) }] : [],
      },
      ...(pack.versions && { ahead: comingUp(pack.versions, now).map((m) => {
        const iso = new Date(m.at).toISOString().slice(0, 10);
        const n = daysUntil(iso, now);
        return {
          name: m.version ? `Version ${m.version}` : "The next version", what: WHAT[m.what][0], iso, day: day(m.at), left: n < 1 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`, sure: m.known ? "Announced" : SURE["rule of thumb"],
          ...(m.what !== "stream" && { pulls: by(n), ...(wanted && { chance: chance(by(n)) }) }),
        };
      }) }),
    };
  };
  const read = (...parts: (keyof About)[]) => {
    const at = Math.max(0, ...parts.map((p) => d.aboutAt[p] ?? 0));
    return at ? { read: now - at < 60_000 ? "Read just now." : `Read ${duration(now - at)} ago.` } : {};
  };
  const wants = (who: string) => wantsOf(col!, d, who).stats;
  const choices = (who: string) => Object.keys(col!.stats).map((id) => ({ id, name: id, on: wants(who).includes(id) }));
  const scoreOf = (p: Piece, who: string) => pieceScore(p, wants(who), col!.stats);
  const whole = (n: number | null) => (n === null ? undefined : `${Math.round(n * 100)}%`);
  // A main stat without its size only has a % behind it.
  const piece = (p: Piece, who: string) => ({ slot: p.slot, name: p.name, level: p.level, pic: pics?.piece(p.set, p.slot), main: p.main[1] === "%" ? `${p.main[0]}%` : p.main.join(" ").trim(), subs: p.subs.map(([name, value]) => `${name} ${value}`), score: whole(scoreOf(p, who)) });
  const rarity = (n: number) => col?.rarities?.[n] ?? `${n} stars`;
  const upgrades = (o: Owned) => betterOnes(o, d.about.bag?.pieces ?? [], wants(o.id), col!).map(({ worn, other, from, to }) => ({ slot: worn.slot, main: piece(other, o.id).main, set: other.set, level: other.level, from: whole(from)!, to: whole(to)!, pic: pics?.piece(other.set, other.slot) }));
  const person = (o: Owned): Person => {
    const sets = new Map<string, number>();
    const scores = (o.pieces ?? []).map((p) => scoreOf(p, o.id)).filter((n) => n !== null);
    const look = pics?.person(o.name, o.id);
    const group = o.element ?? look?.element;
    for (const p of o.pieces ?? []) sets.set(p.set, (sets.get(p.set) ?? 0) + 1);
    return {
      id: o.id, name: o.name, rarity: o.rarity || look?.rarity || 0, level: o.level, rank: `${col!.rank}${o.rank}`, kind: [group, o.kind ?? look?.kind].filter(Boolean).join(", "), group, art: look?.art, card: look?.card, face: look?.face,
      ranks: Array.from({ length: col!.maxRank }, (_, i) => ({ pic: look?.ranks[i], on: i < o.rank })),
      tone: group && col!.tones[group], typed: o.typed, goal: d.goals.find((g) => g.id === o.id || plainName(g.name) === plainName(o.name)),
      ...(d.cover === o.id && { cover: true }), ...(wantsOf(col!, d, o.id).guessed && { guessed: true }), better: upgrades(o),
      stats: choices(o.id), score: scores.length ? whole(scores.reduce((a, b) => a + b, 0) / scores.length) : undefined, 
      // Some have an extra skill in between, but the first two and the last are always in this order.
      skills: (o.skills ?? []).map((s, i, all) => ({ ...s, pic: look?.named ? look.named[s.name] : look?.skills[i < 2 ? i : i === all.length - 1 ? 2 : 9] })),
      ...(o.gear && { gear: { name: o.gear.name, pic: pics?.gear(o.gear.name), note: `Level ${o.gear.level}, ${col!.gearRank}${o.gear.rank}${o.gear.rarity ? `, ${rarity(o.gear.rarity)}` : ""}` } }),
      sets: [...sets].filter(([, n]) => n > 1).map(([name, n]) => `${n} of ${name}`),
      pieces: (o.pieces ?? []).map((p) => piece(p, o.id)),
    };
  };

  // Without a list of the whole bag, what the characters wear is all there is to show.
  const bag = (): Omit<NonNullable<GameContent["bag"]>, "read"> => {
    const all = d.about.bag?.pieces ?? (d.about.owned ?? []).flatMap((o) => (o.pieces ?? []).map((p) => ({ ...p, who: o.name })));
    const full = col!.pieceLevels ?? { max: 20, step: 4 };
    const slots = [...new Set(all.map((p) => p.slot))];
    // Whoever wears a set is who another piece of it is for.
    const wearers = (d.about.owned ?? []).filter((o) => o.pieces?.length).map((o) => ({ name: o.name, wants: wants(o.id), sets: new Set(o.pieces!.map((p) => p.set).filter((x, i, a) => a.indexOf(x) !== i)) }));
    const lists = [...new Map([wants(""), ...wearers.map((w) => w.wants)].map((w) => [w.join(), w])).values()];
    const judge = (p: Piece & { who?: string; locked?: boolean }) => {
      const open = p.level < full.max;
      const best = wearers.filter((w) => w.sets.has(p.set)).map((w) => ({ name: w.name, likely: outlook(p, w.wants, col!)?.likely ?? 0 })).sort((a, b) => b.likely - a.likely)[0];
      const likely = Math.max(best?.likely ?? 0, outlook(p, wants(""), col!)?.likely ?? 0);
      return {
        ...(open && { likely: whole(likely) }), ...(best && !p.who && best.likely >= 0.4 && { suits: best.name }),
        worth: open && !p.who && p.rarity >= 5 && likely >= 0.45,
        // Only if it is of no use for anybody's stats, whatever set they wear.
        spare: !p.who && !p.locked && lists.every((w) => (outlook(p, w, col!)?.likely ?? 1) < 0.3),
        order: likely,
      };
    };
    return {
      name: col!.bag, pieces: col!.pieces, gear: col!.gear, stats: choices(""), slots,
      sets: [...new Set(all.map((p) => p.set))].sort(), items: all.map((p) => ({ p, n: scoreOf(p, "") ?? 0 })).sort((a, b) => b.n - a.n).map(({ p }) => ({ ...piece(p, ""), ...judge(p), set: p.set, who: p.who, stars: p.rarity, left: p.level < full.max ? `${Math.ceil((full.max - p.level) / full.step)} upgrades to go` : undefined })),
      weapons: (d.about.bag?.gear ?? []).toSorted((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((w) => ({ name: w.name, pic: pics?.gear(w.name), note: [`Level ${w.level}`, `${col!.gearRank}${w.rank}`, w.who].filter(Boolean).join(", ") })),
      things: Object.entries(d.about.bag?.things ?? {}).map(([name, count]) => ({ name, count, pic: pics?.thing(name) })).sort((a, b) => a.name.localeCompare(b.name)),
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
  /** Only areas the person has worked on with the map, and never an area twice. */
  const chests = () => {
    const tops = areas.filter((a) => !areas.some((p) => p.id === a.parent) && unmarked(a.name));
    const worth = tops.reduce((sum, a) => sum + Object.entries(d.map?.left[a.name] ?? {}).reduce((n, [kind, [left]]) => n + left * (Object.entries(col!.finds ?? {}).find(([k]) => kind.startsWith(k))?.[1] ?? 0), 0), 0);
    return price && worth >= price.perPull ? { chests: { pulls: Math.floor(worth / price.perPull), worth: `${amount(worth)} ${pack.currencies.find((c) => c.id === price.currency)!.name}` } } : {};
  };
  const backlog = (): GameContent["backlog"] => ({
    ...chests(),
    pulls: d.about.events && price ? Math.floor(left / price.perPull) : null, what: "left in the events running now", parts: [], noAreas: col!.areas === false,
    areas: areas.filter((a) => !areas.some((p) => p.id === a.parent)).sort((a, b) => Number(a.share >= 1) - Number(b.share >= 1) || b.share - a.share).map((a) => {
      const low = areas.filter((x) => x.parent === a.id && x.share < 1).sort((x, y) => x.share - y.share)[0];
      return { id: a.id, name: a.name, share: a.share, typed: a.typed, note: [a.typed ? `${Math.round(a.share * 100)}%, typed in` : a.share >= 1 ? "Finished" : low ? `Least explored: ${low.name}, ${Math.floor(low.share * 100)}%` : "Explored", unmarked(a.name)].filter(Boolean).join(". ") };
    }),
    events: events.map((e) => ({ name: e.name, ends: `${duration(e.ends - now)} left`, worth: e.pays ? `${amount(e.pays.amount)} ${pack.currencies.find((c) => c.id === e.pays!.currency)?.name ?? ""}` : "" })),
    ...read("events", "areas"),
  });
  const energy = pack.stamina[0];
  const today = gameDay(main.day, offset, now);
  const planner = (): GameContent["planner"] => {
    const open = (n: Need) => n.days?.includes(today);
    const all = (d.about.needs ?? []).filter((n) => n.left > 0);
    const group = (name: string, needs: Need[], today = false) => ({
      name, today,
      items: needs.sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "")).map((n) => ({
        id: n.id, name: n.name, left: n.left, typed: n.typed, ...(n.each && { cost: `about ${amount(Math.ceil(n.left * n.each))} ${energy?.shortName ?? energy?.name}` }), pic: pics?.thing(n.name),
        note: [n.from, n.days && !open(n) && dayNames(n.days), n.who?.length && `for ${n.who.join(", ")}`, n.typed && "typed in"].filter(Boolean).join(", "),
      })),
    });
    const cost = all.reduce((n, x) => n + x.left * (x.each ?? 0), 0);
    const daily = energy ? DAY / 1000 / energy.secondsPerPoint : 0;
    const without = all.filter((x) => !x.each).length;
    return {
      ...(energy && cost > 0 && { effort: {
        amount: amount(Math.round(cost / 10) * 10), unit: energy.shortName ?? energy.name, days: Math.max(1, Math.ceil(cost / daily)), daily: amount(Math.round(daily)),
        left: without ? `${without} ${without === 1 ? "material isn't" : "materials aren't"} counted, because they cost none or nobody knows how often they drop.` : "",
      } }),
      goals: d.goals.map((g) => ({ id: g.id, name: g.name, face: pics?.person(g.name, g.id)?.face, text: `Level ${g.level}, ${/^.+[A-Z]/.test(col!.gear) ? col!.gear : col!.gear.toLowerCase()} ${g.gear}, ${col!.skills.toLowerCase()} ${g.skills}`, tone: col!.tones[(d.about.owned ?? []).find((o) => o.id === g.id)?.element ?? ""] })),
      groups: [group(`Open today, ${DAYS[today]}`, all.filter(open), true), group("On other days", all.filter((n) => n.days && !open(n))), group("Any day", all.filter((n) => !n.days))].filter((g) => g.items.length > 0),
      days: [{ id: "", name: "Any day" }, ...col!.openDays.map((x) => ({ id: x.join(), name: dayNames(x) }))],
      ...read("needs"),
    };
  };
  const others = state.accounts.filter((a) => a.packId === pack.id && a.id !== account.id).map((a) => {
    const x = state.data[a.id];
    const def = pack.stamina[0];
    const live = def && staminaNow(def, x?.stamina[def.id], now);
    const at = pack.servers.find((s) => s.id === a.server)?.name;
    return { id: a.id, name: `${a.name}, ${at}`, energy: live ? `${def.shortName ?? def.name} ${live.value} of ${def.cap}${live.full ? ", full" : `, full in ${duration(live.fullAt - now)}`}` : "Nothing typed in yet", playing: playing(x, now) };
  });

  const all = col ? people([d, pics], () => (d.about.owned ?? []).map(person).sort((a, b) => b.level - a.level || b.rarity - a.rarity || a.name.localeCompare(b.name))) : [];
  // Without a choice it is whoever was raised the most.
  const front = d.cover === "none" ? undefined : all.find((p) => p.id === d.cover) ?? all.find((p) => p.art);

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
    ...(has("pulls") && pack.banners.length > 0 && { pulls: { one, many, ...wishlist(), banners: pack.banners.flatMap((b) => b.counters.map((c) => banner(b, c))), running: still(d.about.running).map((r) => ({ ...r, prizes: r.prizes.map((name) => ({ name, art: pics?.person(name)?.art, card: pics?.person(name)?.card, pic: pics?.gear(name) })), ends: `${duration(r.ends - now)} left` })), ...(income.length > 0 && coin && { saving: { until: d.plan.until, days, extra: d.plan.extra, unit: pack.currencies.find((c) => c.id === coin)!.name, income: income.map((i) => ({ id: i.id, name: i.name, note: `${i.perDay} a day`, on: d.plan.from.includes(i.id) })) } }) } }),
    playing: playing(d, now),
    ...(others.length > 0 && { others }),
    ...(challenges.length > 0 && { challenges }),
    ...(front && { cover: { name: front.name, art: front.art, card: front.card, tone: front.tone } }),
    ...(col && {
      backlog: backlog(),
      planner: planner(),
      bag: { ...bags([d.about, d.wants, pics], bag)!, ...read(d.about.bag ? "bag" : "owned") },
      roster: { one: col.one, many: col.many, gear: col.gear, pieces: col.pieces, skills: col.skills, maxLevel: col.maxLevel, maxRank: col.maxRank, maxSkill: col.maxSkill ?? 10, rarities: col.rarities, people: all, ...read("owned") },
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
    settleSaved: (currency, take) => void store.do({ do: "settleWallet", accountId, currency, take }),
    save: (currency, n) => void store.do({ do: "setWallet", accountId, currency, amount: n }),
    setWish: (key, copies) => {
      // Nothing chosen yet means one of the first, and that must not vanish when a second is added.
      const first = pack.banners.flatMap((b) => b.counters.filter((c) => c.featured).map((c) => `${b.id}/${c.id}`))[0];
      if (!store.state.data[accountId]?.wish && first && first !== key) void store.do({ do: "setWish", accountId, key: first, copies: 1 });
      void store.do({ do: "setWish", accountId, key, copies });
    },
    setCover: (id) => void store.do({ do: "setCover", accountId, id }),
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
