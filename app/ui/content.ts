import { explored } from "../core/explored";
import { dressed } from "../../design/screens/art";
import type { Actions, Banner, Challenge, Energy, GameContent, HelperView, ServiceView, Item, Moves, Person } from "../../design/screens/types";
import { affordable, isHeard, chanceByRun, chanceFeatured, comesBack, daysUntil, duration, gameDay, mostPulls, nextReset, pieceScore, prizes, statKey, resetShare, runKey, staminaNow, staminaOf, withCaps } from "../core/calc";
import { betterOnes, outlook, wantsOf } from "../core/gear";
import type { Store } from "../core/host";
import { byMonth, luckOf, pullsFor } from "../core/luck";
import type { Pictures } from "../core/pictures";
import { lastPlay } from "../core/plays";
import { pullOnce } from "../core/rehearse";
import { settledCode } from "../core/codes";
import { servicesOf, type Service } from "../core/services";
import { gameDate } from "../core/waste";
import { eventKey, goingOf, withEvents } from "../core/events";
import { hasGot, tickGot, type From } from "../core/pays";
import { flowOf, givesOf, helpEnds, helpLines, helpNow, offsetOf, resetOf, type Line } from "../core/flow";
import { when as seenAt } from "../core/days";
import { standing } from "../core/rounds";
import { emptyData, isOn, plainName, type Action } from "../core/state";
import { dayOf, leaksOf } from "./leaks";
import { choicesOf, needsOf, ownPages, printOfLine } from "./own";
import { aimable, comesLater, curveOf, savedBy, wishesOf } from "../core/goal";
import { tempoOf } from "../core/tempo";
import { firstViews, plusActions, wayView } from "./plus";
import { reportView } from "./report";
import { amount, clock, SURE, when } from "./words";
import { said } from "../core/said";
import { comingUp } from "../core/versions";
import type { About, Account, AccountData, AppState, BagPiece, BannerDef, CounterDef, GamePack, Goal, MarkDef, Need, Owned, Piece, Play, ResetDef, StaminaDef } from "../core/types";

// The only place where the code and the design meet.
// What was saved goes in, what the screens show comes out. Taps go back through actionsFor.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const percent = (x: number) => (x >= 1 ? "100%" : x > 0.999 ? "99.9%" : `${(x * 100).toFixed(1)}%`);
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const dayNames = (d: number[]) => [...d].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((n) => DAYS[n]!.slice(0, 3)).join(", ");

function dayName(t: number, now: number): string {
  const day = (x: number) => new Date(x).toDateString();
  return day(t) === day(now) ? "Today" : day(t) === day(now - DAY) ? "Yesterday" : said(t, { weekday: "long" });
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
const lucks = once<object, ReturnType<typeof luckOf>>(30);
const bags = once<object, GameContent["bag"]>(8);
const people = once<object, Person[]>(8);
const everyone = once<object, NonNullable<GameContent["anyone"]>>(8);

const span = (p: Play) => (p.to - p.from < 60_000 ? `at ${clock(p.to)}` : `between ${clock(p.from)} and ${clock(p.to)}`);

/** Mostly a guess: it shows with the next reading, and playing can leave no trace. */
function playing(d: AccountData | undefined, now: number): string | undefined {
  const last = lastPlay(d, now);
  if (!last || last.ago > 2 * DAY) return undefined;
  if (last.play.known) return `Last played ${last.now ? "just now" : `${duration(last.ago)} ago`}${last.play.away ? ", not on this computer" : ""}`;
  return `${last.now ? "Probably playing now" : `Probably last played ${duration(last.ago)} ago`}${last.play.away ? ", not on this computer" : ""}`;
}

const capital = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
/** The last times somebody probably played, and why it looks that way. */
const played = (d: AccountData, now: number) => (d.plays ?? []).filter((p) => now - p.to < 7 * DAY).slice(0, 6).map((p) => ({ when: `${dayName(p.to, now)}, ${span(p)}`, why: capital(p.signs.join(", ")), away: Boolean(p.away), sure: Boolean(p.known) }));

/** For a stamina that is lost once it is full: what to spend now, and how long that lasts. */
function waste(def: StaminaDef, live: { value: number; fullAt: number; full: boolean }, now: number): string | undefined {
  if (live.full) return "It is full, so everything it would fill now is lost.";
  if (live.fullAt - now > 10 * HOUR) return undefined;
  const spend = def.spends?.find((n) => n <= live.value);
  const lasts = spend && live.fullAt + spend * def.secondsPerPoint * 1000;
  return `Anything past ${def.cap} is lost.${lasts ? ` Spend ${spend} before then and it lasts until ${when(lasts, now)}.` : ""}`;
}

export function contentOf(state: AppState, pack: GamePack, account: Account, now: number, pics?: Pictures): GameContent {
  const server = pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!;
  // What goes on in the game is seen with what the server and the person know. The savings only count what was saved.
  const raw = state.data[account.id] ?? emptyData(), d = withEvents(pack, server.utcOffset, raw, state.live?.[pack.id], now);
  const col = pack.collection;
  const has = (f: keyof GamePack["features"]) => pack.features[f] !== "absent";
  const next: GameContent["next"] = [];
  const soon = (t: number, what: string, icon?: string) => t > now && t - now < DAY && next.push({ hours: (t - now) / HOUR, time: clock(t), what, icon });

  const staminas = withCaps(pack.stamina, d.caps);
  const energies: Energy[] = !has("stamina") ? [] : staminas.map((def) => {
    const live = staminaOf(staminas, d.stamina, def.id, now);
    const short = def.shortName ?? def.name;
    // One that waits for another to fill first has no sensible time of its own yet.
    const first = def.after && staminaOf(staminas, d.stamina, def.after, now);
    const filling = live && !live.full && live.fullAt < Infinity && (!def.after || (first && first.full));
    if (filling) soon(live.fullAt, `${short} full`, def.id);
    return {
      id: def.id, name: def.name, short, cap: def.cap, spends: def.spends ?? [], sure: SURE.estimated,
      now: live ? live.value : null,
      full: filling ? duration(live.fullAt - now) : "",
      at: filling ? when(live.fullAt, now) : "",
      ...(live && !def.after && (filling || live.full) && { fills: { hours: Math.max(0, (live.fullAt - now) / HOUR), perHour: 3600 / def.secondsPerPoint } }),
      other: d.pending[def.id]?.value,
      ...(def.grows && { grows: true }),
      ...(def.warns && live && { warn: waste(def, live, now) }),
    };
  });

  const still = <T extends { ends: number }>(x: T[] = []) => x.filter((e) => e.ends > now).sort((a, b) => a.ends - b.ends);
  const offset = server.utcOffset;
  const flow = flowOf(pack, offset, raw, now);
  const { wallet } = flow;
  const help = helpNow(pack, offset, d, now);
  const helper = help?.who || "Somebody else";
  const main = { day: pack.resets.find((r) => r.every === "day"), week: pack.resets.find((r) => r.every === "week") };
  const list = (name: string, r?: ResetDef): GameContent["lists"][number] => ({ name, ends: r ? `ends in ${duration(nextReset(r, offset, now) - now)}` : "", items: [] as Item[], ...(r?.every === "day" && { daily: true }) });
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
    name: r.name, left: until(r), share: resetShare(r, server.utcOffset, now), every: r.every,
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
      timers.push({ name: c.noun ?? c.name, left: `${d.backRead?.[c.id] ? "" : "about "}${duration(back - now)}`, share: 1 - (back - now) / (c.cooldownHours * HOUR) });
      soon(back, `${c.noun ?? c.name} ready again${d.backRead?.[c.id] ? "" : ", roughly"}`);
    }
    const by = done < times && help?.does.includes(c.id) ? helper : undefined;
    if (done < times && left < DAY && !by) toDo++;
    // An item named like its own reset is a challenge, which gets a place of its own.
    if (reset && reset.id === c.id) {
      const t = trialOf(reset);
      challenges.push({ id: c.id, name: reset.name, left: until(reset), ticked: done >= times, ...(by && { by }), ...(t && { done: t.done, of: t.of, unit: t.unit }) });
      continue;
    }
    const into = reset?.every === "day" || reset?.every === "week" ? reset.every : "later";
    lists[into].items.push({ id: c.id, name: c.name, times, done, ...(by && { by }), note: by ? `${by} does this` : c.cooldownHours && done ? `ready in ${d.backRead?.[c.id] ? "" : "about "}${duration(back - now)}` : reset && reset !== main[into as "day" | "week"] ? `ends in ${duration(left)}` : undefined });
  }
  const week: GameContent["soon"] = [];
  const ends = (t: number, what: string, about = false) => t - now > 0 && t - now < 7 * DAY && week.push({ hours: (t - now) / HOUR, left: `${about ? "about " : ""}${duration(t - now)}`, what });
  for (const r of pack.resets) {
    const c = challenges.find((x) => x.id === r.id);
    const whole = c && (c.ticked || c.by !== undefined || (c.of !== undefined && c.done! >= c.of));
    if (c && !whole) ends(trialOf(r)?.ends ?? nextReset(r, offset, now), `${r.name} ends`, !trialOf(r) && r.every === "days");
  }
  for (const t of trials) if (!challenges.some((x) => same(t.name, x.name)) && t.done < t.of) ends(t.ends, `${t.name} ends`);
  for (const e of still(d.about.events)) if (!e.done) ends(e.ends, e.name, e.guess);
  for (const r of still(d.about.running)) ends(r.ends, `${r.name || "A banner"} leaves${r.prizes[0] ? `, with ${r.prizes[0]}` : ""}`);
  for (const t of trials) if (!challenges.some((x) => same(t.name, x.name))) challenges.push({ name: t.name, left: duration(t.ends - now), done: t.done, of: t.of, unit: t.unit });

  const days = daysUntil(d.plan.until, now);
  const income = pack.income ?? [];
  const grown = income.filter((i) => d.plan.from.includes(i.id)).reduce((n, i) => n + i.perDay * days, d.plan.extra);
  const coin = pack.banners[0]?.pays[0]?.currency;
  /** What somebody else will bring in by then, without what is planned for already. */
  const helped = (to: number) => (!help || !coin ? 0 : helpLines(pack, offset, raw, now, to).filter((l) => !d.plan.from.includes(pack.rewards!.find((r) => r.id === l.id)!.income ?? "")).reduce((n, l) => n + (l.gives[coin] ?? 0), 0));

  /** Says plainly where a count comes from. What was heard while playing is counted before the history has it. */
  const source = (b: BannerDef): NonNullable<Banner["source"]> => {
    const many = pack.pullWords[1], all = d.pulls[b.id] ?? [], live = all.filter(isHeard).length, h = d.heard;
    const last = h && `Last heard ${seenAt(h.at, now)}`;
    if (h?.lost) return { warn: true, text: `${h.lost} ${h.lost === 1 ? pack.pullWords[0] : many} heard while you played couldn't be placed on a banner. They are added once your history is read.` };
    if (live) return { text: `Counted while you play, ${live} since your history was last read. ${last}.` };
    if (all.length) return { text: `From your history, ${amount(all.length)} on record.${last ? ` ${last}.` : ""}` };
    return { text: last ? `Nothing heard on this banner yet. ${last}.` : "Typed in by hand." };
  };
  const banner = (b: BannerDef, c: CounterDef): Banner => {
    const key = `${b.id}/${c.id}`;
    const since = d.counters[key] ?? 0;
    const sure = d.guaranteed[key] ?? false;
    const all = d.pulls[b.id] ?? [];
    const got = prizes(c, all);
    const luck = all.length ? lucks([`${account.id} ${key} ${pack.version} ${all.length} ${all.at(-1)![0]}`], () => luckOf(c, all)) : null;
    const saved = affordable(b, wallet);
    const tries = saved || 10;
    const later = days > 0 && coin ? affordable(b, { ...wallet, [coin]: (wallet[coin] ?? 0) + grown + helped(now + days * DAY) }) : undefined;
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
      pays: b.pays.map((p) => ({ id: p.currency, name: money(p.currency), have: wallet[p.currency] ?? 0, other: d.walletPending[p.currency] })),
      note: c.note, source: source(b),
      ...(later !== undefined && { later: { tries: later, chance: percent(chanceOf(later)) } }),
      other: d.countPending[key],
      ...(luck && { luck: {
        average: luck.average.toFixed(1), usual: luck.usual.toFixed(1), better: Math.round(luck.better * 100), best: luck.best, worst: luck.worst, of: luck.prizes,
        ...(c.featured && luck.tossed > 0 && { won: `${luck.won} of ${luck.tossed}`, usualWon: `${Math.round(c.featured.share * 100)}%` }),
      } }),
      ...(got.length > 0 && {
        kept: all.length,
        // The count of the very first one may have begun before the history does.
        last: got.map((p, i) => ({ name: `${p.name}${p.aside === "free" ? ", from free pulls" : p.aside ? ", on the way" : ""}`, face: pics?.person(p.name)?.face ?? pics?.gear(p.name), pulls: p.pulls, won: p.won, ...(i === 0 && !p.aside && p.pulls < c.hard && { least: true }) })).reverse().slice(0, 80),
        months: byMonth(all, now).map((m) => ({ name: said(m.at, { month: "short" }), pulls: m.pulls })),
      }),
    };
  };

  /** What the savings could go into: everything paid for with the same money as the first banner. */
  const wishlist = (): Partial<NonNullable<GameContent["pulls"]>> => {
    const first = pack.banners[0]!;
    const pay = first.pays[0]!;
    const same = pack.banners.filter((b) => JSON.stringify(b.pays[0]) === JSON.stringify(first.pays[0])).flatMap((b) => b.counters.filter(aimable).map((c) => ({ b, c, key: `${b.id}/${c.id}` })));
    const copies = (key: string) => d.wish?.[key] ?? (!d.wish && key === same[0]?.key ? 1 : 0);
    const day0 = d.plan.until ? Date.parse(d.plan.until) : undefined;
    const curve = curveOf(pack, wishesOf(d, same, comesLater(pack, d, now, day0))), wanted = curve.length > 0;
    // Every date ahead is the start of another banner, and what counts on one banner alone begins again there.
    const ahead = curveOf(pack, wishesOf(d, same, true));
    const chanceThen = (n: number) => percent(ahead[Math.min(n, ahead.length - 1)] ?? 0);
    const chance = (n: number) => percent(curve[Math.min(n, curve.length - 1)] ?? 0);
    const saved = affordable(first, wallet);
    const perDay = income.filter((i) => d.plan.from.includes(i.id)).reduce((n, i) => n + i.perDay, 0);
    const by = (n: number, extra = 0) => affordable(first, { ...wallet, [pay.currency]: (wallet[pay.currency] ?? 0) + perDay * n + helped(now + n * DAY) + extra });
    /** How long it takes at this pace, or nothing if nothing comes in. */
    const wait = (pulls: number) => {
      if (pulls <= saved) return "You have enough";
      if (!perDay) return `${amount(pulls - saved)} more`;
      const n = Math.ceil(((pulls - saved) * pay.perPull - ((wallet[pay.currency] ?? 0) % pay.perPull)) / perDay);
      return `around ${said(now + n * DAY, { day: "numeric", month: "long", ...(n > 300 && { year: "numeric" }) })}`;
    };
    const half = pullsFor(curve, 0.5), most = pullsFor(curve, 0.9);
    const step = Math.max(1, Math.ceil((curve.length - 1) / 90));
    const day = (at: number) => said(at, { day: "numeric", month: "long", timeZone: "UTC" });
    const WHAT = { version: "begins", half: "second half", stream: "livestream" } as const;
    return {
      ...(same.length > 0 && { wish: {
        items: same.map(({ b, c, key }) => ({ id: key, name: b.name, prize: c.featured?.name ?? c.name, copies: copies(key), most: c.featured?.within ? 1 : (col?.maxRank ?? 6) + 1 })),
        curve: curve.length ? [...curve.filter((_, i) => i % step === 0), 1] : [], most: Math.max(0, curve.length - 1), now: { pulls: saved, chance: chance(saved) },
        ...(wanted && days > 0 && { later: { pulls: by(days, d.plan.extra), chance: chance(by(days, d.plan.extra)), day: day(Date.parse(d.plan.until)) } }),
        marks: wanted ? [{ name: "Even odds", pulls: half, more: wait(half) }, { name: "Nine in ten", pulls: most, more: wait(most) }, { name: "Certain", pulls: curve.length - 1, more: wait(curve.length - 1) }] : [],
      } }),
      ...(pack.versions && { ahead: comingUp(pack.versions, now).map((m) => {
        const then = savedBy(pack, offset, d, now, wallet, m.at);
        return {
          name: m.version ? `Version ${m.version}` : ["This version", "The next version", "The version after that"][m.turn] ?? "A later version", what: WHAT[m.what], ...dayOf(m.at, now), sure: m.known ? "Announced" : SURE["rule of thumb"],
          ...(m.what !== "stream" && { pulls: then, ...(wanted && { chance: chanceThen(then) }) }),
        };
      }) }),
    };
  };
  const read = (...parts: (keyof About)[]) => {
    const at = Math.max(0, ...parts.map((p) => d.aboutAt[p] ?? 0));
    return at ? { read: now - at < 60_000 ? "Updated just now." : `Updated ${duration(now - at)} ago.` } : {};
  };
  const wants = (who: string) => wantsOf(col!, d, who).stats;
  const choices = (who: string) => Object.keys(col!.stats).map((id) => ({ id, name: id, on: wants(who).includes(id) }));
  const scoreOf = (p: Piece, who: string) => (col!.fixed ? null : pieceScore(p, wants(who), col!.stats, col!.rolls));
  const typed = (who: string) => d.typedPieces.filter((p) => plainName(p.who ?? "") === plainName(who));
  const whole = (n: number | null) => (n === null ? undefined : `${Math.round(n * 100)}%`);
  // A main stat without its size only has a % behind it.
  const piece = (p: Piece & { id?: string }, who: string) => ({ ...(p.id && { typed: p.id }), slot: p.slot, name: p.name, stars: p.rarity, level: p.level, pic: pics?.piece(p.set, p.slot), main: p.main[1] === "%" ? `${p.main[0]}%` : p.main.join(" ").trim(), subs: p.subs.map(([name, value]) => `${name} ${value}`), counts: p.subs.map(([name, value]) => wants(who).includes(statKey(name, value))), score: whole(scoreOf(p, who)) });
  const rarity = (n: number) => col?.rarities?.[n] ?? `${n} stars`;
  const upgrades = (o: Owned) => betterOnes(o, d.about.bag?.pieces ?? [], wants(o.id), col!).map(({ worn, other, from, to }) => ({ slot: worn.slot, main: piece(other, o.id).main, set: other.set, level: other.level, from: whole(from)!, to: whole(to)!, pic: pics?.piece(other.set, other.slot) }));
  const person = (known: Owned): Person => {
    // Pieces typed in by hand replace whatever a connection found for this character.
    const o = typed(known.name).length ? { ...known, pieces: typed(known.name) } : known;
    const sets = new Map<string, number>();
    const scores = (o.pieces ?? []).map((p) => scoreOf(p, o.id)).filter((n) => n !== null);
    const look = pics?.person(o.name, o.id);
    const group = o.element ?? look?.element;
    for (const p of o.pieces ?? []) sets.set(p.set, (sets.get(p.set) ?? 0) + 1);
    return {
      id: o.id, name: o.name, rarity: o.rarity || look?.rarity || 0, level: o.level, rank: `${col!.rank}${o.rank}`, kind: [group, o.kind ?? look?.kind].filter(Boolean).join(", "), group, type: o.kind ?? look?.kind, art: look?.art, card: look?.card, face: look?.face,
      ranks: Array.from({ length: col!.maxRank }, (_, i) => ({ pic: look?.ranks[i], on: i < o.rank })),
      tone: group && col!.tones[group], typed: o.typed, goal: d.goals.find((g) => g.id === o.id || plainName(g.name) === plainName(o.name)),
      ...(wantsOf(col!, d, o.id).guessed && { guessed: true }), better: upgrades(o),
      stats: choices(o.id), score: scores.length ? whole(scores.reduce((a, b) => a + b, 0) / scores.length) : undefined, 
      // Some have an extra skill in between, but the first two and the last are always in this order.
      skills: (o.skills ?? []).map((s, i, all) => ({ ...s, pic: look?.named ? look.named[s.name] : look?.skills[i < 2 ? i : i === all.length - 1 ? 2 : 9] })),
      ...(o.gear && { gear: { name: o.gear.name, stars: o.gear.rarity, short: `${col!.gearRank}${o.gear.rank}`, at: Math.min(1, o.gear.level / col!.maxLevel), pic: pics?.gear(o.gear.name), note: `Level ${o.gear.level}, ${col!.gearRank}${o.gear.rank}${o.gear.rarity ? `, ${rarity(o.gear.rarity)}` : ""}` } }),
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
  const bag = (): Omit<NonNullable<GameContent["bag"]>, "read"> => {
    const all: (BagPiece & { id?: string })[] = [...d.typedPieces, ...(d.about.bag?.pieces ?? (d.about.owned ?? []).flatMap((o) => (o.pieces ?? []).map((p) => ({ ...p, who: o.name }))))];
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
      ...form(),
      name: col!.bag!, pieces: col!.pieces, gear: col!.gear, stats: choices(""), slots,
      sets: [...new Set(all.map((p) => p.set))].sort(), items: all.map((p) => ({ p, n: scoreOf(p, "") ?? 0 })).sort((a, b) => b.n - a.n).map(({ p }) => ({ ...piece(p, ""), ...judge(p), set: p.set, who: p.who, stars: p.rarity, left: p.level < full.max ? `${Math.ceil((full.max - p.level) / full.step)} upgrades to go` : undefined })),
      weapons: (d.about.bag?.gear ?? []).toSorted((a, b) => b.level - a.level || a.name.localeCompare(b.name)).map((w) => ({ name: w.name, pic: pics?.gear(w.name), kind: pics?.gearKind?.(w.name), at: Math.min(1, w.level / col!.maxLevel), note: [`Level ${w.level}`, `${col!.gearRank}${w.rank}`, w.who].filter(Boolean).join(", ") })),
      things: Object.entries(d.about.bag?.things ?? {}).map(([name, count]) => ({ name, count, pic: pics?.thing(name), kind: pics?.kind?.(name) })).sort((a, b) => a.name.localeCompare(b.name)),
      kinds: pics?.kinds ?? [],
    };
  };

  const price = pack.banners[0]?.pays[0];
  const events = still(d.about.events).filter((e) => !e.done);
  const left = events.reduce((n, e) => n + (e.pays && e.pays.currency === price?.currency ? e.pays.amount : 0), 0);
  const areas = d.about.areas ?? [];
  const tops = explored(areas, d.map, col?.regions);
  /** Only once something there was marked, because an untouched map says nothing. */
  const unmarked = (area: string) => {
    const kinds = Object.values(d.map?.left[area] ?? {});
    const n = kinds.reduce((sum, [left]) => sum + left, 0);
    return n > 0 && n < kinds.reduce((sum, [, all]) => sum + all, 0) ? `${amount(n)} left on your map` : "";
  };
  /** Each region's areas on the map. A region the map has no number for is the sum of its areas. */
  const regions = new Map<string, string[]>();
  for (const name of Object.keys(d.map?.left ?? {})) {
    const top = d.map!.within?.[name] ?? name;
    regions.set(top, [...(regions.get(top) ?? []), ...(top === name ? [] : [name])]);
  }
  const lying = (names: string[]) => names.flatMap((n) => Object.values(d.map?.left[n] ?? {})).reduce(([a, b], [left, all]) => [a + left, b + all] as [number, number], [0, 0] as [number, number]);
  const onMap = (region: string): string[] => (d.map?.left[region] ? [region] : regions.get(region) ?? []);
  const worthOf = (name: string, region = name) => {
    const finds = Object.entries(col!.findsIn?.[region] ?? col!.finds ?? {}).sort(([a], [b]) => b.length - a.length);
    return Object.entries(d.map?.left[name] ?? {}).reduce((n, [kind, [left]]) => n + left * (finds.find(([k]) => kind.startsWith(k))?.[1] ?? 0), 0);
  };
  const known = areas.some((a) => !a.typed);
  const touched = (region: string) => { const [left, all] = lying(onMap(region)); return left < all; };
  /** Without numbers from a website, what the person marked says how far a region is. A typed number wins. */
  const marked = known ? [] : [...regions.keys()].filter((r) => touched(r) && !areas.some((a) => a.name === r));
  /** Only regions the person has worked on with the map, and never an area twice. */
  const chests = () => {
    const regionsHere = [...tops.map((a) => a.name), ...marked].filter((r) => touched(r));
    const worth = regionsHere.reduce((sum, r) => sum + onMap(r).reduce((n, a) => n + worthOf(a, r), 0), 0);
    if (!price || worth < price.perPull) return {};
    const best = regionsHere.flatMap((r) => (regions.get(r) ?? []).map((name) => ({ name, worth: worthOf(name, r) }))).filter((a) => a.worth > 0).sort((a, b) => b.worth - a.worth).slice(0, 3);
    const coins = pack.currencies.find((c) => c.id === price.currency)!.name;
    return { chests: { pulls: Math.floor(worth / price.perPull), amount: worth, worth: `${amount(worth)} ${coins}`, best: best.map((a) => ({ name: a.name, worth: `${amount(a.worth)} ${coins}` })) } };
  };
  const backlog = (): GameContent["backlog"] => ({
    ...chests(),
    pulls: d.about.events && price ? Math.floor(left / price.perPull) : null, what: "left in the events running now", parts: [],
    areas: [...tops.map((a) => {
      const percent = (n?: number) => (n === undefined ? "no number yet" : `${Math.floor(n * 100)}%`);
      const low = a.open.filter((x) => x.share !== undefined).sort((x, y) => x.share! - y.share!)[0];
      const own = areas.find((x) => x.id === a.id)!.share;
      const some = a.open.slice(0, 3).map((p) => `${p.name} (${percent(p.share)})`).join(", ") + (a.open.length > 3 ? ` and ${a.open.length - 3} more` : "");
      const stand = a.full ? (unmarked(a.name) ? "100%" : "Finished") : own >= 1 ? `Still open: ${some}` : a.typed ? `${Math.floor(own * 100)}%, typed in` : low ? `Least explored: ${low.name}, ${percent(low.share)}` : "Explored";
      return {
        id: a.id, name: a.name, share: a.share, typed: a.typed, full: a.full, note: [stand, unmarked(a.name)].filter(Boolean).join(". "),
        ...(own >= 1 && !a.full && { tally: [a.parts.length - a.open.length + 1, a.parts.length + 1] as [number, number] }),
        ...(a.parts.length > 0 && { parts: a.parts.map((p) => ({ name: p.name, share: p.share, note: [p.share !== undefined && p.share >= 1 ? (unmarked(p.name) ? "100%" : "Finished") : percent(p.share), unmarked(p.name)].filter(Boolean).join(", ") })) }),
      };
    }), ...marked.map((name) => {
      const [left, all] = lying(onMap(name));
      // Maps of a world that nobody has counted yet keep it open.
      const more = Object.entries(d.map?.within ?? {}).filter(([n, top]) => top === name && !d.map!.left[n]).length;
      return { name, share: Math.min(1 - left / all, more ? 0.99 : 1), full: left === 0 && !more, note: `${amount(all - left)} of ${amount(all)} marked on your map${more ? `. ${more} more ${more === 1 ? "map isn't" : "maps aren't"} counted yet` : ""}` };
    })],
    events: events.map((e) => ({ name: e.name, ends: `${e.guess ? "about " : ""}${duration(e.ends - now)} left${e.guess ? ", until the next version" : ""}`, worth: e.pays ? `${amount(e.pays.amount)} ${pack.currencies.find((c) => c.id === e.pays!.currency)?.name ?? ""}` : "" })),
    ...read("events", "areas"),
  });
  /** New ones first. One the person typed in stays until they take it away. */
  const codes = (def: NonNullable<GamePack["codes"]>): GameContent["codes"] => {
    const known = d.about.codes ?? [];
    const typed = (d.lists.codes ?? []).filter((t) => !known.some((c) => c.code.toLowerCase() === t.name.toLowerCase())).map((t) => ({ id: t.id, code: t.name, gives: [] as string[], note: "Typed in" }));
    const all = [...known, ...typed].map((c) => ({ ...c, gives: c.gives.join("; "), used: (d.own[`codes/${c.code}`] ?? 0) > 0 || settledCode(d.redeemed?.[c.code]), ...(d.redeemed?.[c.code] && { note: d.redeemed[c.code]!.text }), ...(def.page && { page: def.page.replace("{code}", encodeURIComponent(c.code)) }) }));
    return { how: def.how, ...(def.auto && { auto: isOn(state, account.id, def.auto) }), open: all.filter((c) => !c.used), used: all.filter((c) => c.used) };
  };
  const coinName = (id: string) => pack.currencies.find((x) => x.id === id)?.name ?? id;
  const sums = (l: Record<string, number>) => Object.entries(l).filter(([, n]) => n).map(([c, n]) => `${n < 0 ? "−" : "+"}${amount(Math.abs(n))} ${coinName(c)}`).join(", ");
  /** What the savings did by themselves, one line for each thing. */
  const moves = (): Moves => {
    const groups = new Map<string, { of: Line[]; gives: Record<string, number> }>();
    for (const l of flow.lines) {
      const key = l.by === "pull" ? "pull" : `${l.by}/${l.id}/${l.by === "event" ? l.name : ""}`;
      const g = groups.get(key) ?? { of: [], gives: {} };
      g.of.push(l);
      for (const [c, n] of Object.entries(l.gives)) g.gives[c] = (g.gives[c] ?? 0) + n;
      groups.set(key, g);
    }
    const start = Math.min(...Object.keys(wallet).map((c) => d.walletAt?.[c] ?? now));
    return {
      on: !d.still, short: flow.short,
      since: Number.isFinite(start) && Object.keys(wallet).length ? said(start, { day: "numeric", month: "long" }) : undefined,
      typed: Object.keys(wallet).some((c) => d.wallet[c] !== wallet[c]) ? Object.entries(d.wallet).filter(([, n]) => n > 0).map(([c, n]) => `${amount(n)} ${coinName(c)}`).join(", ") || "Nothing" : undefined,
      lines: [...groups.values()].reverse().map(({ of, gives }) => {
        const l = of[0]!;
        return {
          name: l.by === "pull" ? `${amount(of.length)} ${pack.pullWords[of.length === 1 ? 0 : 1]}` : l.by === "record" ? "The game's own record" : l.by === "code" ? `Code ${l.name}` : l.name,
          note: l.by === "help" ? `${of.length === 1 ? "Once" : `${of.length} times`}, by ${d.help?.findLast((h) => h.does.includes(l.id))?.who || "somebody else"}. Not seen, only assumed` : l.by === "done" ? `Done ${of.length === 1 ? "once" : `${of.length} times`}` : l.by === "event" ? "From an event" : l.by === "code" ? "Redeemed" : l.by === "record" ? "Everything it counted since then" : "Taken off",
          gives: sums(gives), out: l.by === "pull", sure: SURE[l.sure],
        };
      }),
    };
  };
  const manager = (): HelperView => {
    const services = servicesOf(pack, offset, raw, now), going = services.at(-1)?.state !== "over" ? services.at(-1) : undefined;
    const viewOf = (x: Service): ServiceView => ({ ...x, days: [x.begin, x.until].filter(Boolean).map((t) => said(Date.parse(t), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })).join(" to ") + (x.until ? "" : ", no last day") });
    const last = d.help?.at(-1), own = last;
    const paid = pack.rewards ?? [];
    const others = pack.checklist.filter((c) => !paid.some((r) => r.id === c.id) && pack.resets.find((r) => r.id === c.reset)?.listed !== false);
    const ends = help ? helpEnds(pack, offset, help) : now;
    const to = Math.min(ends, now + 30 * DAY);
    const next: Record<string, number> = {};
    for (const l of help ? helpLines(pack, offset, raw, now, to) : []) for (const [c, n] of Object.entries(l.gives)) next[c] = (next[c] ?? 0) + n;
    return {
      on: going !== undefined, who: own?.who ?? "", today: gameDate(pack, offset, now), begin: going?.begin ?? "", until: going?.until ?? "",
      ...(going && { service: viewOf(going) }), earlier: services.filter((x) => x.state === "over").map(viewOf).reverse(),
      eyes: pack.connections.filter((c) => c.ticks?.length && isOn(state, account.id, c.id)).map((c) => c.name),
      does: own?.does ?? paid.filter((r) => pack.checklist.some((c) => c.id === r.id && c.reset === main.day?.id)).map((r) => r.id),
      gives: own?.gives ?? {},
      ...(help && { left: help.until ? `${Math.max(1, Math.ceil((ends - now) / DAY))}` : "", next: sums(next), nextTo: Number.isFinite(ends) && ends <= to ? said(Date.parse(help.until), { day: "numeric", month: "long", timeZone: "UTC" }) : "the next 30 days" }),
      jobs: [...paid.map((r) => ({ r, id: r.id, name: r.name })), ...others.map((c) => ({ r: undefined, id: c.id, name: c.name }))].map(({ r, id, name }) => {
        const reset = resetOf(pack, id), at = d.checks[id], task = pack.checklist.find((c) => c.id === id);
        const usual = r && Object.entries(givesOf(pack, r))[0];
        const looks = pack.connections.filter((c) => c.ticks?.includes(id)), on = looks.filter((c) => isOn(state, account.id, c.id));
        const list = d.rounds?.[id] ?? [], ends = reset ? nextReset(reset, offset, now) : Infinity;
        const seen = list.find((x) => Math.abs(x.ends - ends) < HOUR && x.by !== "me");
        const back = task && at !== undefined ? comesBack(task, pack.resets, offset, at) : 0;
        const did = back > now && (d.counts[id] ?? task?.times ?? 1) >= (task?.times ?? 1);
        const eye = pack.connections.find((c) => c.id === seen?.by)?.name ?? on[0]?.name;
        const says = did ? (seen && seen.done >= seen.of ? `Done, ${eye} saw it ${seenAt(seen.at, now)}` : "Done, ticked off by hand")
          : seen ? `${seen.done > 0 ? `${seen.done} of ${seen.of} done` : "Still open"}, ${eye} looked ${seenAt(seen.at, now)}`
          : on.length ? (id === "events" ? `${on[0]!.name} sees which ones are finished` : `${on[0]!.name} checks this, but hasn't seen it yet`)
          : looks.length ? `Turn on ${looks[0]!.name} to check this by itself` : task ? "Can't be checked from outside the game. Tick it off by hand" : "Can't be checked, so it counts as collected";
        return {
          id, name, every: reset?.every === "day" || reset?.every === "week" ? reset.every : "longer" as const,
          ...(usual && { usual: usual[1], coin: coinName(usual[0]) }),
          // Long rounds may be over already, and then nothing more comes before the next one.
          ...(r && reset && reset.every !== "day" && task && { round: at !== undefined && nextReset(reset, offset, at) > now }),
          state: did ? "done" as const : seen ? "open" as const : "unknown" as const, says, check: on.length ? "on" as const : looks.length ? "off" as const : "never" as const,
          past: reset ? list.filter((x) => x.ends <= now).slice(-7).map((x) => {
            const was = standing(reset, offset, list, x.ends, now);
            return { name: said(x.ends - HOUR, { weekday: "short", day: "numeric", month: "short" }), was: was === "open" ? "unknown" as const : was };
          }) : [],
        };
      }),
    };
  };
  const energy = pack.stamina[0];
  const today = gameDay(main.day, offset, now);
  /** Where somebody stands on the way to their goal. Nothing is said about a part nobody knows. */
  const raised = (g: Goal) => {
    const o = (d.about.owned ?? []).find((x) => x.id === g.id || plainName(x.name) === plainName(g.name));
    const skill = o?.skills?.length ? Math.min(...o.skills.map((s) => s.level)) : undefined;
    const steps = [{ name: "Level", now: o?.level, to: g.level }, { name: col!.gear, now: o?.gear?.level, to: g.gear }, { name: `${col!.skills}, lowest`, now: skill, to: g.skills }]
      .flatMap((s) => (s.now === undefined ? [] : [{ name: s.name, now: s.now, to: s.to }]));
    return { tone: col!.tones[o?.element ?? ""], steps };
  };
  const planner = (): GameContent["planner"] => {
    const open = (n: Need) => n.days?.includes(today);
    const all = (d.about.needs ?? []).filter((n) => n.left > 0);
    const group = (name: string, needs: Need[], today = false) => ({
      name, today,
      items: needs.sort((a, b) => (a.from ?? "").localeCompare(b.from ?? "")).map((n) => ({
        id: n.id, name: n.name, left: n.left, typed: n.typed, ...(n.each && { cost: `about ${amount(Math.ceil(n.left * n.each))} ${energy?.shortName ?? energy?.name}` }), pic: pics?.thing(n.name),
        note: [n.from, n.days && !open(n) && dayNames(n.days), n.typed && "typed in"].filter(Boolean).join(", "),
        ...(n.days && { on: n.days }), ...(n.amount > n.left && { of: n.amount }),
        who: (n.who ?? []).map((name) => ({ name, face: pics?.person(name)?.face })),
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
      goals: d.goals.map((g) => ({ id: g.id, name: g.name, face: pics?.person(g.name, g.id)?.face, text: `Level ${g.level}, ${/^.+[A-Z]/.test(col!.gear) ? col!.gear : col!.gear.toLowerCase()} ${g.gear}, ${col!.skills.toLowerCase()} ${g.skills}`, ...raised(g) })),
      groups: [group(`Open today, ${DAYS[today]}`, all.filter(open), true), group("On other days", all.filter((n) => n.days && !open(n))), group("Any day", all.filter((n) => !n.days))].filter((g) => g.items.length > 0),
      ...(all.some((n) => n.days) && { week: [1, 2, 3, 4, 5, 6, 0].map((n) => ({ day: n, name: DAYS[n]!, today: n === today })) }),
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

  const all = col ? people([d, pics], () => (d.about.owned ?? []).map(person).sort((a, b) => b.level - a.level || b.rarity - a.rarity || a.name.localeCompare(b.name))) : [];
  // Without a choice it is whoever was raised the most.
  const nobody = col?.face ? pics?.person(col.face) : undefined;
  const front = d.cover === "none" ? undefined : all.find((p) => p.id === d.cover) ?? all.find((p) => p.art)
    // Before anybody is known, the pages aren't left empty.
    ?? (nobody && { name: col!.face!, art: nobody.art, card: nobody.card, face: nobody.face, tone: nobody.element && col!.tones[nobody.element] });

  const tempo = tempoOf(state, pack.id, now);
  const undone = col && backlog();
  const [one, many] = pack.pullWords.map((w) => w.charAt(0).toUpperCase() + w.slice(1)) as [string, string];
  return dressed({
    id: pack.id, name: pack.name, short: pack.shortName ?? pack.name, account: account.name, server: server.name,
    signs: pics?.signs ?? {}, energies, timers, next: next.sort((a, b) => a.hours - b.hours), soon: week.sort((a, b) => a.hours - b.hours),
    lists: Object.values(lists).filter((l) => l.items.length > 0),
    first: firstViews(pack, account, d, now, tempo),
    headline: tempo.how === "rest" ? `Resting${tempo.until ? ` until ${new Date(tempo.until).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}` : ""}` : has("checklist") ? (toDo ? `${toDo} still to do today` : "All done today") : "",
    ...(has("pulls") && pack.banners.length > 0 && { pulls: { ...(pack.pullsTitle && { title: pack.pullsTitle }), one, many, ...wayView(pack, account, d, now, wallet, undone?.chests?.amount ?? 0, pics), moves: moves(), ...wishlist(), banners: pack.banners.flatMap((b) => b.counters.map((c) => banner(b, c))), running: still(d.about.running).map((r) => ({ ...r, prizes: r.prizes.map((name) => ({ name, art: pics?.person(name)?.art, card: pics?.person(name)?.card, face: pics?.person(name)?.face, pic: pics?.gearArt?.(name) ?? pics?.gear(name) })), ends: `${duration(r.ends - now)} left` })), ...(income.length > 0 && coin && { saving: { until: d.plan.until, days, extra: d.plan.extra, unit: pack.currencies.find((c) => c.id === coin)!.name, income: income.map((i) => ({ id: i.id, name: i.name, note: `${i.perDay} a day`, on: d.plan.from.includes(i.id), ...(pack.rewards?.some((r) => r.income === i.id && pack.checklist.some((c) => c.id === r.id)) && { listed: true }) })) } }) } }),
    playing: playing(d, now),
    ...(pack.rewards && { helper: manager(), report: reportView(pack, account, d, now) }),
    ...(pack.codes && { codes: codes(pack.codes) }),
    ...(played(d, now).length > 0 && { played: played(d, now) }),
    ...(others.length > 0 && { others }),
    ...(challenges.length > 0 && { challenges }),
    ...(front && { cover: { name: front.name, art: front.art, card: front.card, face: front.face, tone: front.tone } }),
    ...(col && {
      backlog: undone,
      planner: planner(),
      ...(col.bag && { bag: { ...bags([d.about, d.wants, d.typedPieces, pics], bag)!, ...read(d.about.bag ? "bag" : "owned") } }),
      roster: { one: col.one, many: col.many, rankName: col.rankName, gear: col.gear, pieces: col.pieces, skills: col.skills, maxLevel: col.maxLevel, maxRank: col.maxRank, maxSkill: col.maxSkill ?? 10, rarities: col.rarities, people: all, ...form(), ...read("owned") },
    }),
    ...ownPages(pack, d, server.id, offset, now, (id) => energies.find((e) => e.id === id)?.now ?? null, pics),
    ...(pack.notice && { notice: pack.notice }),
    leaksOn: state.settings.showLeaks,
    ...leaksOf(state, pack, now),
    gallery: state.gallery,
    ...(pics?.everyone && { anyone: everyone([pics], () => pics.everyone!.map((name) => { const l = pics.person(name); return { name, art: l?.art, card: l?.card, face: l?.face, rarity: l?.rarity, tone: l?.element && col?.tones[l.element] }; }).sort((a, b) => a.name.localeCompare(b.name))) }),
  }, state.art[pack.id]);
}

export function actionsFor(store: Store, pack: GamePack, accountId: string, pics?: Pictures): Actions {
  const counter = (key: string) => pack.banners.flatMap((b) => b.counters.map((c) => ({ key: `${b.id}/${c.id}`, c }))).find((x) => x.key === key)?.c;
  const bannerOf = (key: string) => key.split("/")[0]!;
  const data = () => store.state.data[accountId] ?? emptyData();
  const own = (key: string, value: number) => ({ do: "own" as const, accountId, key, value });
  const drop = (list: string, id: string) => ({ do: "drop" as const, accountId, list, id });
  const placed = (id: string) => Object.keys(data().own).filter((k) => k.startsWith(`print/${id}/`)).map((k) => own(k, 0));
  /** Whoever looks after the account can't do so together with somebody else. Then nothing is saved, and the person hears why. */
  const unlessClash = (what: Extract<Action, { do: "setHelp" | "pastHelp" }>) => {
    const before = JSON.stringify(data().help ?? []);
    void store.do(what).then(() => { if (what.help && JSON.stringify(data().help ?? []) === before) store.say("Nothing was changed. Another service already covers some of these days. Choose other days, or change that one first."); });
  };
  return {
    rehearse: (key) => {
      const c = counter(key), b = pack.banners.find((x) => x.id === bannerOf(key)), raw = data(), offset = offsetOf(pack, store.state.accounts.find((x) => x.id === accountId)!), d = withEvents(pack, offset, raw, store.state.live?.[pack.id], Date.now());
      if (!c || !b) return undefined;
      const stand = { since: d.counters[key] ?? 0, sure: d.guaranteed[key] ?? false, run: d.counters[runKey(b)] ?? 0, had: d.guaranteed[runKey(b)] ?? false };
      const saved = affordable(b, flowOf(pack, offset, raw, Date.now()).wallet);
      const lost = c.featured?.standard ?? [];
      return {
        stand, saved, chance: c.featured?.within ? chanceByRun(c, stand.since, stand.had ? -Infinity : stand.run, saved) : chanceFeatured(c, stand.since, stand.sure, saved),
        // Which banner somebody is on isn't always said, so only the first one offers whoever is on.
        wanted: b === pack.banners[0] ? [...new Set((d.about.running ?? []).filter((r) => r.ends > Date.now()).flatMap((r) => r.prizes.slice(0, 1)))].filter((n) => pics?.person(n)?.face || !pics?.gear(n)).slice(0, 4) : [],
        pull: (s) => pullOnce(c, s, Math.random),
        other: () => lost[Math.floor(Math.random() * lost.length)] ?? "",
        face: (name) => pics?.person(name)?.face ?? pics?.gear(name),
      };
    },
    own: (page, itemId, value) => {
      const d = data();
      if (page === "album" && itemId.startsWith("*")) {
        const kind = itemId.slice(1);
        const all = [...(d.about.album ?? []), ...(d.lists.album ?? [])].filter((i) => !kind || i.kind === kind);
        return void store.do(...all.map((i) => own(`album/${i.name}`, value)));
      }
      // Something a connection saw stays found by itself, so saying it is missing has to be kept.
      if (page === "album" && !value && d.about.got?.some((n) => plainName(n) === plainName(itemId))) return void store.do(own(`album/${itemId}`, -1));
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
      if (list === "build") {
        // A planned line, to be laid over the game and ticked off while building.
        const line = printOfLine(data(), name, Number(item.rate) || 1);
        const had = data().lists.prints?.find((x) => x.name === line.name && x.from === "plan");
        const id = had?.id ?? `plan-${plainName(line.name!)}`;
        return void store.do({ do: "keep", accountId, list: "prints", item: { ...had, ...line, id, name: line.name! } }, { do: "keep", accountId, list: "pinned", item: { id: "pinned", name: id } });
      }
      // Two of the same piece can be wanted for two characters, so the name alone isn't enough.
      const itemId = [plainName(name), plainName(item.who ?? item.stat ?? item.group ?? ""), ...(list === "raises" ? [plainName(item.stat ?? "")] : [])].filter(Boolean).join("-");
      void store.do({ do: "keep", accountId, list, item: { ...item, id: itemId, name } });
    },
    drop: (list, itemId) => void store.do(drop(list, list === "album" ? plainName(itemId) : itemId), ...(list === "raises" ? [own(`step/${itemId}`, 0), own(`tries/${itemId}`, 0)] : [])),
    prints: {
      save: (p, id) => {
        const all = data().lists.prints ?? [];
        const name = p.name || (p.by ? `Blueprint from ${p.by}` : p.makes || "Blueprint");
        const plain = plainName(name) || "blueprint";
        let made = id ?? plain;
        for (let n = 2; !id && all.some((x) => x.id === made); n++) made = `${plain}-${n}`;
        const filled = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== ""));
        void store.do({ do: "keep", accountId, list: "prints", item: { ...filled, id: made, name } });
        return made;
      },
      drop: (id) => void store.do(drop("prints", id), ...placed(id), ...(data().lists.pinned?.[0]?.name === id ? [drop("pinned", "pinned")] : [])),
      pin: (id) => void store.do(id ? { do: "keep", accountId, list: "pinned", item: { id: "pinned", name: id } } : drop("pinned", "pinned")),
      place: (id, part, count) => void store.do(own(`print/${id}/${part}`, Math.max(0, count))),
      again: (id) => void store.do(...placed(id)),
      look: (change) => void store.do(...Object.entries(change).map(([k, v]) => own(`print/${k}`, v))),
    },
    addPiece: (p) => void store.do({ do: "typePiece", accountId, piece: { id: `piece-${Date.now()}`, slot: p.slot, name: p.name, set: p.name, rarity: 5, level: p.level, main: [p.main, ""], subs: p.subs.map(([n, v]) => [n.replace(/%$/, ""), n.endsWith("%") && !v.endsWith("%") ? `${v}%` : v, 1]), ...(p.who && { who: p.who }) } }),
    dropPiece: (pieceId) => void store.do({ do: "dropPiece", accountId, id: pieceId }),
    finish: (events, on) => void store.do(...events.map((id) => own(eventKey(id), on ? 1 : 0))),
    addEvent: (id, on) => {
      const g = goingOf(pack, offsetOf(pack, store.state.accounts.find((x) => x.id === accountId)!), data(), store.state.live?.[pack.id]).find((x) => x.id === id);
      if (g) void store.do({ do: "addEvent", accountId, id: eventKey(id), name: g.name, gives: on ? g.money : null, sure: g.sure });
    },
    gotIt: ({ id, list, part, pulls }, on) => void store.do({ do: "own", accountId, ...tickGot(data().own, id, list && ({ list, ...(part !== undefined && { part }) } satisfies From), pulls, on) }),
    hasGot: ({ id, list, part }) => hasGot(data().own, id, list && { list, ...(part !== undefined && { part }) }),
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
    setHelper: (help) => unlessClash({ do: "setHelp", accountId, help }),
    pastHelper: (was, help) => unlessClash({ do: "pastHelp", accountId, was, help }),
    keepCount: (on) => void store.do({ do: "keepCount", accountId, on }),
    already: (itemId, on) => void store.do({ do: "check", accountId, itemId, count: on ? pack.checklist.find((c) => c.id === itemId)?.times ?? 1 : 0, had: true }),
    save: (currency, n) => void store.do({ do: "setWallet", accountId, currency, amount: n }),
    setWish: (key, copies) => {
      // Nothing chosen yet means one of the first, and that must not vanish when a second is added.
      const first = pack.banners.flatMap((b) => b.counters.filter(aimable).map((c) => `${b.id}/${c.id}`))[0];
      if (!store.state.data[accountId]?.wish && first && first !== key) void store.do({ do: "setWish", accountId, key: first, copies: 1 });
      void store.do({ do: "setWish", accountId, key, copies });
    },
    setArt: (key, choice) => void store.do({ do: "setArt", packId: pack.id, key, choice }),
    keepArt: (address) => void store.do({ do: "keepArt", address }),
    dropArt: (address) => void store.do({ do: "dropArt", address }),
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
    ...plusActions(store, pack, accountId),
    showLeaks: (showLeaks) => void store.do({ do: "settings", change: { showLeaks } }),
  };
}
