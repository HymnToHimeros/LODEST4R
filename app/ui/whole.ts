import { said } from "../core/said";
import type { JournalView, LaneItem, MonthView, RouteView, SavingsView, SessionView, SkyPart, StepView, Whole } from "../../design/screens/whole/types";
import { affordable, chanceByRun, chanceFeatured, duration, prizes, runKey } from "../core/calc";
import type { Host, Store } from "../core/host";
import { byDay } from "../core/journal";
import { choresOf, lengthOf, planRoute, startsGame } from "../core/route";
import { matters, tempoOf } from "../core/tempo";
import { withEvents } from "../core/events";
import { flowOf, offsetOf } from "../core/flow";
import { aimable, savedBy } from "../core/goal";
import { pace, savingsLog } from "../core/savings";
import { emptyData } from "../core/state";
import type { AppState, Certainty, Chore, Gain, Session } from "../core/types";
import { comingUp } from "../core/versions";
import type { OpenGame } from "./games";
import { during, PHOTO, type Photos } from "./photos";
import type { Pictures } from "../core/pictures";

// Fills the pages of all games together, the same way content.ts fills the pages of one.

const DAY = 86_400_000;
const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
const amount = (n: number) => n.toLocaleString("en-GB");
const clock = (t: number) => said(t, { hour: "2-digit", minute: "2-digit" });
const day = (t: number, now: number) => {
  const d = (x: number) => new Date(x).toDateString();
  return d(t) === d(now) ? "Today" : d(t) === d(now - DAY) ? "Yesterday" : said(t, { weekday: "long", day: "numeric", month: "long" });
};

const keyOf = (c: Chore) => `${c.accountId}/${c.id}`;
const nameOf = (c: Chore) => (c.what === "stamina" ? `Spend ${amount((c.spends ?? 0) * c.count)} ${c.name}` : c.count > 1 ? `${c.name}, ${c.count} times` : c.name);
const iconOf = (c: Chore) => (c.what === "stamina" ? c.id.slice("stamina-".length) : undefined);

/** The step somebody is on right now, for showing it over the game. */
export function stepNow(state: AppState): { name: string; game: string; packId: string; at: number; of: number } | undefined {
  const r = state.route, s = r && !r.ended ? r.steps[r.at] : undefined, pack = s && state.packs[s.packId]?.pack;
  return s && pack && { name: nameOf(s), game: pack.shortName ?? pack.name, packId: pack.id, at: r!.at + 1, of: r!.steps.length };
}

function gain(g: Gain, one: string, many: string): SessionView["gains"][number] {
  const sure = SURE[g.sure];
  const pulls = (n: number) => `${amount(n)} ${(n === 1 ? one : many).toLowerCase()}`;
  switch (g.kind) {
    case "prize": return { kind: g.kind, big: g.name, text: g.n ? `after ${pulls(g.n)}` : "from free pulls", sure };
    case "pulls": return { kind: g.kind, big: amount(g.n!), text: `${(g.n === 1 ? one : many).toLowerCase()} on ${g.name}`, sure };
    case "new": return { kind: g.kind, big: g.name, text: "joined you", sure };
    case "spent": return { kind: g.kind, big: amount(g.n!), text: `${g.name} spent`, sure };
    case "level": case "gear": return { kind: g.kind, big: `${g.from} → ${g.to}`, text: g.name, sure };
    case "copy": return { kind: g.kind, big: `${g.from} → ${g.to}`, text: `copies of ${g.name}`, sure };
    case "skill": return { kind: g.kind, big: `+${g.n}`, text: `skill ${g.n === 1 ? "level" : "levels"} for ${g.name}`, sure };
    case "area": return { kind: g.kind, big: `${g.to}%`, text: `of ${g.name} explored, from ${g.from}%`, sure };
    case "trial": return { kind: g.kind, big: `${g.from} → ${g.to}`, text: g.name, sure };
    case "money": case "thing": return { kind: g.kind, big: `+${amount(g.n!)}`, text: g.name, sure };
    default: return { kind: g.kind, text: `${g.name} done`, sure };
  }
}

export function wholeOf(store: Store, host: Host, state: AppState, games: OpenGame[], now: number, pictures?: (packId: string) => Pictures | undefined, photos?: Photos): Whole {
  const dataOf = (g: OpenGame) => state.data[g.account.id] ?? emptyData();
  const words = (g: OpenGame) => ({ one: g.content.pulls?.one ?? "Pull", many: g.content.pulls?.many ?? "Pulls" });
  const starts = Object.fromEntries(games.map((g) => [g.pack.id, g.pack.time?.start ?? 0]));

  const views = (steps: (Chore & { done?: "yes" | "left"; took?: number })[]): StepView[] => steps.map((c, i) => ({
    id: keyOf(c), game: c.packId, name: nameOf(c), why: c.why, icon: iconOf(c), minutes: c.minutes, own: c.own, outside: c.outside, done: c.done, took: c.took,
    counts: c.what === "item" || c.what === "codes" || (c.what === "stamina" && state.data[c.accountId]?.stamina[iconOf(c)!]?.source === "typed"),
    ...(startsGame({ steps }, i) && starts[c.packId] && { opens: starts[c.packId] }),
  }));
  const plan = (minutes: number, without: string[]) => {
    const all = games.flatMap((g) => choresOf(g.pack, g.account, withEvents(g.pack, offsetOf(g.pack, g.account), dataOf(g), state.live?.[g.pack.id], now), state.pace, now).filter((c) => matters(tempoOf(state, g.pack.id, now), g.pack, c)));
    const steps = planRoute(all.filter((c) => !without.includes(keyOf(c))), starts, minutes);
    const inside = new Set(steps.map(keyOf));
    return { steps, more: new Set(all.map(keyOf).filter((k) => !inside.has(k))).size };
  };
  const going = state.route;
  const route: RouteView = {
    plan: (minutes, without) => { const { steps, more } = plan(minutes, without); return { steps: views(steps), minutes: lengthOf(steps, starts), more }; },
    begin: (minutes, without) => { const { steps } = plan(minutes, without); const t = Date.now(); if (steps.length) void store.do({ do: "route", route: { began: t, minutes, steps, at: 0, since: t } }); },
    ...(going && { now: { steps: views(going.steps), at: going.at, since: going.since, began: going.began, minutes: going.minutes, ended: going.ended } }),
    step: (how) => void store.do({ do: "step", how }),
    stop: () => void store.do({ do: "route", route: null }),
  };

  const logs = (g: OpenGame) => savingsLog(g.pack, dataOf(g), now, offsetOf(g.pack, g.account));
  const wallet = (g: OpenGame) => flowOf(g.pack, offsetOf(g.pack, g.account), dataOf(g), now).wallet;
  const by = (g: OpenGame, at: number) => savedBy(g.pack, offsetOf(g.pack, g.account), dataOf(g), now, wallet(g), at);

  const savings = (): SavingsView[] => games.filter((g) => g.pack.banners.length).map((g) => {
    const rows = logs(g);
    const usual = pace(rows, now);
    const wish = g.content.pulls?.wish;
    const target = wish?.marks.find((m) => m.pulls > 0 && m.name === "Nine in ten")?.pulls;
    const saved = affordable(g.pack.banners[0]!, wallet(g));
    const days = target && usual && target > saved ? ((target - saved) / usual) * 30.4 : 0;
    return {
      game: g, ...words(g), saved, usual,
      ...(target && { goal: { pulls: target, when: saved >= target ? "You have enough" : !usual ? "" : days > 1100 ? "years away" : `around ${said(now + days * DAY, { month: "long", ...(days > 300 && { year: "numeric" }) })}` } }),
      months: rows.map((r): MonthView => {
        const at = new Date(`${r.month}-15T12:00:00`);
        const from = r.earned && { record: "From the game's own record", savings: `Worked out from your savings and ${words(g).many.toLowerCase()}${r.earned.since ? `, only since ${said(`${r.earned.since}T12:00:00`, { day: "numeric", month: "long" })}` : ""}`, typed: "Typed in by you" }[r.earned.by];
        return {
          id: r.month, name: said(at, { month: "long", year: "numeric" }), short: said(at, { month: "short" }), apart: r.apart,
          ...(r.earned && { earned: { pulls: r.earned.pulls, sure: SURE[r.earned.sure], from: from!, parts: r.earned.parts, ...(r.earned.by === "typed" && { typed: true }) } }),
          ...(r.spent && { spent: r.spent }), ...(r.left && { left: { pulls: r.left.pulls, sure: SURE[r.left.sure] } }),
        };
      }),
    };
  });

  const journal = (): JournalView => {
    const list = state.journal ?? [];
    // Only the games that are still here, and from the first evening that is shown.
    const first = Object.fromEntries(games.map((g) => [g.pack.id, Math.min(...list.filter((s) => s.packId === g.pack.id && !s.typed).slice(-60).map((s) => s.from))]));
    const shots = (s: Session) => (s.typed || !Number.isFinite(first[s.packId]) || s.from < first[s.packId]! ? [] : during(photos?.of(s.packId, first[s.packId]! - 60_000) ?? [], s.from, s.to));
    const days = byDay(list, now, 28);
    const sum = (part: typeof days) => part.reduce((n, d) => n + Object.values(d.minutes).reduce((a, b) => a + b, 0), 0);
    return {
      days: days.slice(-14).map((d) => ({ name: day(d.at, now), short: said(d.at, { weekday: "short" }), minutes: d.minutes })),
      week: sum(days.slice(-7)), before: sum(days.slice(-14, -7)),
      sessions: [...list].sort((a, b) => b.from - a.from).slice(0, 120).flatMap((s: Session): SessionView[] => {
        const g = games.find((x) => x.pack.id === s.packId);
        if (!g) return [];
        const w = words(g);
        // While somebody plays, what has arrived so far can already be seen.
        return [{ id: s.id, game: g, day: day(s.from, now), time: s.typed ? "" : `${clock(s.from)} to ${clock(s.to)}`, minutes: s.minutes, typed: s.typed, note: s.note, open: s.was !== undefined, photos: shots(s).map((p) => ({ name: p.name, url: `${PHOTO}${s.packId}/${p.name}`, time: clock(p.at) })), gains: (s.was ? [] : s.got ?? []).map((x) => gain(x, w.one, w.many)) }];
      }),
    };
  };

  const DAYS = 42;
  const calendar = () => {
    const from = new Date(now).setHours(0, 0, 0, 0);
    const until = from + DAYS * DAY;
    return {
      from, days: DAYS,
      lanes: games.map((g) => {
        // The lanes show whatever goes on, whoever knows it. What is saved is counted from the account alone.
        const d = withEvents(g.pack, offsetOf(g.pack, g.account), dataOf(g), state.live?.[g.pack.id], now), first = g.pack.banners[0], c = first?.counters[0];
        const inside = (at: number) => at > now && at < until;
        const chance = (n: number, later: boolean) => {
          if (!first || !c || !aimable(c)) return undefined;
          const key = `${first.id}/${c.id}`, since = d.counters[key] ?? 0;
          const x = c.featured?.within ? chanceByRun(c, since, later ? 0 : d.guaranteed[runKey(first)] ? -Infinity : d.counters[runKey(first)] ?? 0, n) : chanceFeatured(c, since, d.guaranteed[key] ?? false, n);
          return `${x > 0.995 && x < 1 - 1e-9 ? 99 : Math.round(x * 100)}%`;
        };
        /** `later` is a day on which another banner begins. What counts on one banner alone starts again there. */
        const reach = (at: number, later = false) => { const pulls = by(g, at); return first ? { pulls, chance: chance(pulls, later) } : {}; };
        const pics = pictures?.(g.pack.id);
        const items: LaneItem[] = [
          ...(d.about.running ?? []).filter((r) => r.ends > now).map((r): LaneItem => ({ id: `banner ${r.name} ${r.prizes.join()}`, kind: "banner", name: r.prizes[0] ? r.prizes.slice(0, 2).join(", ") : r.name, note: `${r.name && `${r.name}, `}${duration(r.ends - now)} left`, at: Math.min(r.ends, until), runs: true, sure: SURE.exact, ...reach(r.ends), faces: r.prizes.slice(0, 2).flatMap((p) => pics?.person(p)?.face ?? pics?.gear(p) ?? []) })),
          ...(d.about.events ?? []).filter((e) => !e.done && e.kind !== "gift" && inside(e.ends)).map((e): LaneItem => ({ id: `event ${e.name}`, kind: "event", name: e.name, note: `Ends in ${duration(e.ends - now)}`, at: e.ends, runs: true, sure: e.guess ? SURE.estimated : SURE.exact })),
          ...(d.about.trials ?? []).filter((t) => t.done < t.of && inside(t.ends)).map((t): LaneItem => ({ id: `trial ${t.name}`, kind: "trial", name: t.name, note: `${t.done} of ${t.of} ${t.unit}, ends in ${duration(t.ends - now)}`, at: t.ends, runs: true, sure: SURE.exact })),
          ...(g.pack.versions ? comingUp(g.pack.versions, now).filter((m) => inside(m.at)) : []).map((m): LaneItem => ({
            id: `version ${m.at} ${m.what}`, kind: "version", at: m.at, sure: m.known ? "Announced" : SURE["rule of thumb"],
            name: { version: m.version ? `Version ${m.version}` : "New version", half: "Second half", stream: "Livestream" }[m.what], note: { version: "begins", half: m.version ? `of version ${m.version}` : "of the version", stream: m.version ? `for version ${m.version}` : "for the next version" }[m.what], ...(m.what !== "stream" && reach(m.at, true)),
          })),
        ].sort((a, b) => Number(b.kind === "banner") - Number(a.kind === "banner") || a.at - b.at);
        return { game: g, items, ...words(g) };
      }),
    };
  };

  const sky = (): SkyPart[] => games.map((g) => {
    const d = dataOf(g), pics = pictures?.(g.pack.id);
    const face = (name: string) => g.content.roster?.people.find((p) => p.name === name)?.face ?? pics?.person(name)?.face ?? pics?.gear(name);
    const all = g.pack.banners.flatMap((b) => d.pulls[b.id] ?? []).length;
    const stars = g.pack.banners.flatMap((b) => b.counters.slice(0, 1).flatMap((c) => prizes(c, d.pulls[b.id] ?? []).map((p) => ({ name: p.name, at: p.at, pulls: p.pulls, hard: c.hard, ...(p.won === false && { lost: true }), face: face(p.name) })))).sort((a, b) => a.at - b.at);
    if (stars.length) return { game: g, stars, dust: all - stars.length, ...words(g) };
    // Without a history, everybody rare who lives there still gets a place.
    const people = (g.content.roster?.people ?? []).filter((p) => p.rarity >= 5);
    return { game: g, stars: people.map((p, i) => ({ name: p.name, at: i, pulls: 0, hard: 1, face: p.face })), dust: all, guess: true, ...words(g) };
  });

  const accountOf = (id: string) => games.find((g) => g.pack.id === id)!.account.id;
  return {
    route, savings, journal, calendar, sky,
    typeLog: (game, month, what, pulls) => void store.do({ do: "typeLog", accountId: accountOf(game), month, what, pulls }),
    writeJournal: (game, iso, minutes, note) => void store.do({ do: "writeJournal", session: { packId: game, accountId: accountOf(game), from: new Date(`${iso}T12:00:00`).getTime(), minutes, note } }),
    noteJournal: (id, note) => void store.do({ do: "noteJournal", id, note }),
    dropJournal: (id) => void store.do({ do: "dropJournal", id }),
    ...(host.saveImage && { savePicture: (p: Blob, name: string) => host.saveImage!(p, name) }),
    ...(host.photoWallpaper && { photoWallpaper: (game: string, name: string) => host.photoWallpaper!(game, name) }),
    ...(host.wallpaper && { wallpaper: (p: Blob) => host.wallpaper!(p) }),
  };
}
