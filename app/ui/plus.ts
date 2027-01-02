import { said } from "../core/said";
import type { Actions, AwayView, FirstView, GameContent, WayView } from "../../design/screens/types";
import { awayOf, type News } from "../core/away";
import { duration } from "../core/calc";
import { asideKey, firstOf, type First } from "../core/first";
import { matters } from "../core/tempo";
import { wantable, wayTo, worthIn, type Source } from "../core/goal";
import type { Pictures } from "../core/pictures";
import { emptyData } from "../core/state";
import type { Store } from "../core/host";
import type { Account, AccountData, AppState, Certainty, GamePack, Tempo } from "../core/types";

// Fills the four things that pull everything together: what comes first, the way to somebody, what happened meanwhile,
// and how reliable whoever looks after the account is (see report.ts).

const DAY = 86_400_000;
const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
const amount = (n: number) => n.toLocaleString("en-GB");
const count = (n: number, one: string, many: string) => `${amount(n)} ${n === 1 ? one : many}`;
const dayText = (t: number, now: number) => said(t, { day: "numeric", month: "long", ...(Math.abs(t - now) > 300 * DAY && { year: "numeric" }) });
const percent = (x: number) => (x >= 1 ? "100%" : x > 0.99 ? "99%" : `${Math.round(x * 100)}%`);

/* ---- What comes first ---- */

const doneOf = (d: AccountData, pack: GamePack, x: First) => { const times = pack.checklist.find((c) => c.id === x.id)?.times ?? 1; return x.what === "item" && times > 1 ? { done: Math.max(0, times - x.count), of: times } : {}; };

export function firstViews(pack: GamePack, account: Account, d: AccountData, now: number, tempo: Tempo = { how: "all" }): FirstView[] {
  return firstOf(pack, account, d, now).filter((x) => matters(tempo, pack, x)).map((x): FirstView => {
    const stamina = x.what === "stamina" ? x.id.slice("stamina-".length) : undefined;
    const spend = stamina && (x.spends ?? 0) * x.count;
    return {
      id: x.id, kind: x.what, when: x.when, worth: x.worth, until: x.ends, minutes: x.minutes, why: x.why, ...doneOf(d, pack, x), ...(x.aside && { aside: true }), ...(x.events && { events: x.events }),
      name: spend ? `Spend ${amount(spend)} ${x.name}` : x.name, ...(stamina && { icon: stamina, spend: Number(spend) }),
    };
  });
}

/* ---- The way to somebody ---- */

const EASY = { 0.5: "Even odds", 0.9: "Nine in ten", 1: "Certain" } as const;

export function wayView(pack: GamePack, account: Account, d: AccountData, now: number, wallet: Record<string, number>, lying: number, pics?: Pictures): Pick<NonNullable<GameContent["pulls"]>, "way" | "aims"> {
  const all = wantable(pack);
  if (!all.length) return {};
  const [one, many] = pack.pullWords;
  const face = (name: string) => pics?.person(name)?.face ?? pics?.gear(name);
  const running = (d.about.running ?? []).filter((r) => r.ends > now).flatMap((r) => r.prizes.slice(0, 1).map((name) => ({ name, face: face(name), left: `leaves in ${duration(r.ends - now)}`, key: all.find((w) => pics?.person(name)?.face ? w.b === pack.banners[0] : pics?.gear(name) ? w.b !== pack.banners[0] : false)?.key ?? all[0]!.key })));
  const aims = { key: all[0]!.key, running: running.filter((r, i) => running.findIndex((x) => x.name === r.name) === i), names: [...(pics?.everyone ?? [])].sort((a, b) => a.localeCompare(b)), one: pack.collection?.one ?? "Character" };
  const w = wayTo(pack, account, d, now, wallet, lying);
  if (!w) return { aims };

  const short = Math.max(0, w.need - w.all), enough = w.saved >= w.need;
  const lastly = w.when && `At this pace there is enough around ${dayText(w.when, now)}.`;
  const { verdict, more, state } = enough ? { state: "yes" as const, verdict: "You have enough", more: w.saved > w.need ? `${count(w.saved - w.need, one, many)} more than it takes.` : "Exactly what it takes." }
    : !w.until ? { state: "open" as const, verdict: w.when ? `Around ${dayText(w.when, now)}` : `${count(w.need - w.saved, one, many)} to go`, more: w.when ? `${count(w.need - w.saved, one, many)} to go at this pace.` : "Pick a day, or tell it what comes in, and it says whether you make it." }
      : w.kept >= w.need ? { state: "yes" as const, verdict: "You'll make it", more: w.kept > w.need ? `If you keep going as listed, with ${count(w.kept - w.need, one, many)} to spare.` : "If you keep going as listed, with nothing to spare." }
        : w.all >= w.need ? { state: "close" as const, verdict: "You can make it", more: `Finish what is open now. Without it ${count(w.need - w.kept, one, many)} ${w.need - w.kept === 1 ? "is" : "are"} missing.` }
          : { state: "no" as const, verdict: `${count(short, one, many)} short`, more: [`Even with everything below. The chance is ${percent(w.chance(w.all))} then.`, lastly].filter(Boolean).join(" ") };
  const view = (s: Source) => ({
    id: s.id, name: s.name, kind: s.kind, on: !s.off, pulls: worthIn(pack, s.gives), sure: SURE[s.sure], ...(s.ends && { until: s.ends }),
    note: [
      s.kind === "help" ? `${count(s.times!, "time", "times")}, done for you` : s.kind === "keeps" && s.times ? count(s.times, "time", "times") : "",
      s.habit && `you did ${s.habit.done} of the last ${s.habit.of}`, s.ends && `${duration(s.ends - now)} left`,
    ].filter(Boolean).join(", "),
  });
  const biggest = (a: { pulls: number }, b: { pulls: number }) => b.pulls - a.pulls;
  const look = pics?.person(w.name);
  return {
    aims,
    way: {
      name: w.name, face: look?.face ?? pics?.gear(w.name), art: look?.card ?? look?.art, tone: look?.element && pack.collection?.tones[look.element],
      saved: w.saved, kept: w.kept, all: w.all, need: w.need, most: w.most, short, state, verdict, more,
      line: `${w.name}: ${w.saved} of ${w.need}${enough ? ", enough" : w.until && short ? `, ${short} short` : ""}`,
      odds: w.odds, oddsName: EASY[w.odds as keyof typeof EASY] ?? percent(w.odds),
      chances: { now: percent(w.chance(w.saved)), then: percent(w.chance(w.all)) },
      ...(w.until && { day: dayText(w.until, now), left: duration(w.until - now) }), ...(w.runs && { runs: true }),
      open: w.sources.filter((s) => s.kind === "once").map(view).sort(biggest), keeps: w.sources.filter((s) => s.kind !== "once").map(view).sort(biggest),
    } satisfies WayView,
  };
}

/** Everything these pages can do. */
export function plusActions(store: Store, pack: GamePack, accountId: string): Pick<Actions, "aside" | "setAim" | "countOn"> {
  const d = () => store.state.data[accountId] ?? emptyData();
  return {
    aside: (id, until) => void store.do({ do: "own", accountId, key: asideKey(id), value: until }),
    setAim: (aim, key) => void store.do({ do: "setAim", accountId, aim, ...(key && { key }) }),
    countOn: (id, on) => { const rest = (d().plan.without ?? []).filter((x) => x !== id); void store.do({ do: "setPlan", accountId, change: { without: on ? rest : [...rest, id] } }); },
  };
}

/* ---- While nobody looked ---- */

const since = (from: number, now: number) => {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(from).setHours(0, 0, 0, 0)) / DAY), h = new Date(from).getHours();
  const part = h < 5 ? "night" : h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
  return h < 5 && days < 2 ? (days ? "the night before last" : "last night") : days === 0 ? `this ${part}` : days === 1 ? `yesterday ${part}` : days < 7 ? `${said(from, { weekday: "long" })} ${part}` : dayText(from, now);
};

/** Nothing if nobody was away, or if nothing happened. */
export function awayView(state: AppState, games: { pack: GamePack; account: Account }[], now: number, pictures?: (packId: string) => Pictures | undefined): AwayView | undefined {
  const from = state.visit?.from;
  if (from === undefined) return undefined;
  let found = 0;
  const parts = games.flatMap(({ pack, account }) => {
    const d = state.data[account.id];
    if (!d) return [];
    const { codes, leaks, newcomers } = state.live?.[pack.id] ?? {};
    const { news, pulls } = awayOf(pack, account, d, from, now, { codes, ...(state.settings.showLeaks && { leaks, newcomers }) });
    if (!news.length) return [];
    found += news.find((x) => x.kind === "codes")?.n ?? 0;
    const [one, many] = pack.pullWords, pics = pictures?.(pack.id);
    const sums = (g: Record<string, number> = {}) => Object.entries(g).filter(([, n]) => n > 0).map(([c, n]) => `+${amount(n)} ${pack.currencies.find((x) => x.id === c)?.name ?? c}`).join(", ");
    const say = (x: News): Omit<AwayView["games"][number]["news"][number], "id" | "sure"> => {
      switch (x.kind) {
        case "code": return { text: `Gift code ${x.name} was redeemed`, gives: sums(x.gives) };
        case "help": return { text: `${x.who ?? "Somebody else"} did ${x.name}`, note: x.n! > 1 ? `${x.n} times` : undefined, gives: sums(x.gives) };
        case "came": return { text: x.name || "Came in, by the game's own record", gives: sums(x.gives) };
        case "pulls": return { text: `${count(x.n!, one, many)} on ${x.name}` };
        case "new": return { text: x.id.startsWith("prize") ? `${x.name} came` : `${x.name} began`, note: x.id.startsWith("prize") && x.n ? `after ${count(x.n, one, many)}` : undefined, face: x.id.startsWith("prize") ? pics?.person(x.name)?.face ?? pics?.gear(x.name) : undefined };
        case "full": return { text: `${x.name} ran full`, note: `${duration(now - x.at)} ago${x.n ? `, about ${amount(x.n)} lost so far` : ""}`, bad: true };
        case "played": return { text: "Somebody played, not on this computer", note: x.n! > 1 ? `${x.n} times` : undefined };
        case "left": return { text: `The banner with ${x.name} left` };
        case "codes": return { text: x.n === 1 ? `A new gift code, ${x.name}` : `${x.n} new gift codes`, note: x.n === 1 ? undefined : x.name };
        case "coming": return { text: `${x.name} turned up in the test version`, note: "Leaked, not confirmed" };
        case "leaks": return { text: x.n === 1 ? "A new leak" : `${x.n} new leaks`, note: x.n === 1 ? x.name : undefined };
        case "over": return { text: `The last day of ${x.who ?? "your account manager"} is over`, note: "Everything is yours to do again" };
      }
    };
    return [{ game: pack.id, ...(pulls && pulls.now !== pulls.was && { pulls: { was: pulls.was, now: pulls.now, words: pulls.now === 1 ? one : many } }), news: news.map((x) => ({ id: x.id, sure: SURE[x.sure], ...say(x) })) }];
  });
  if (!parts.length) return undefined;
  const all = parts.flatMap((p) => p.news), n = (test: (id: string) => boolean) => all.filter((x) => test(x.id)).length;
  const codes = n((id) => id.startsWith("code ")), full = n((id) => id.startsWith("full ")), prizes = all.filter((x) => x.id.startsWith("prize "));
  const line = [
    ...prizes.slice(0, 1).map((x) => x.text), full && (full === 1 ? all.find((x) => x.id.startsWith("full "))!.text : `${full} staminas ran full`), codes && `${count(codes, "gift code", "gift codes")} redeemed`,
    found && count(found, "new gift code", "new gift codes"),
    ...parts.filter((p) => p.pulls && p.pulls.now > p.pulls.was).slice(0, 2).map((p) => `${p.pulls!.now - p.pulls!.was} more ${p.pulls!.now - p.pulls!.was === 1 ? games.find((g) => g.pack.id === p.game)!.pack.pullWords[0] : games.find((g) => g.pack.id === p.game)!.pack.pullWords[1]}`),
  ].filter(Boolean).slice(0, 3) as string[];
  return { since: since(from, now), line: line.length ? line.join(", ") : count(all.length, "thing happened", "things happened"), games: parts };
}

