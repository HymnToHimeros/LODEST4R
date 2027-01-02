import type { EventsView, EventView } from "../../design/screens/types";
import { begun, goingOf, isOver, isToDo, eventKey, addMoney, type Going } from "../core/events";
import type { Happening } from "../core/live";
import type { Pictures } from "../core/pictures";
import type { Account, AccountData, AppState, GamePack } from "../core/types";
import { duration } from "../core/calc";
import { offsetOf } from "../core/flow";
import { Giver, known } from "./gifts";
import { count, DAY, dayText, span, when } from "./words";

// Fills the page of events: what runs now, what is coming, and what each of them gives.

const KIND: Record<Happening["kind"], string> = { event: "Event", web: "On the web", login: "For signing in", gift: "In the game's mail", challenge: "Endgame round", pass: "Pass", banner: "Banner", shop: "Shop" };
const WEEK = 7 * DAY;

/** A page of the game's maker. Anything else isn't opened from here. */
const MAKERS = /(^|\.)(hoyolab\.com|hoyoverse\.com|kurogames\.com|kurogames-global\.com|kurobbs\.com|gryphline\.com|skport\.com|elementagames\.com|silverpalace\.com)$/;
const makers = (url?: string) => { try { const u = new URL(url ?? ""); return u.protocol === "https:" && MAKERS.test(u.hostname) ? u.href : undefined; } catch { return undefined; } };

function viewOf(g: Going, give: Giver, d: AccountData, now: number, pictures: boolean): EventView {
  const { pics } = give, on = begun(g, now), end = g.until, gives = give.all(g.gives);
  const [n, unit] = span(!on ? g.from! - now : end === undefined ? 0 : end - now), about = g.guess ? "about " : "";
  // What its maker's page shows of it stands at the top, and a page of it is only opened at its maker's.
  const page = makers(g.link), person = (name: string) => ({ name, face: pics?.person(name)?.face ?? pics?.gear(name) });
  const money = give.money(g.money), some = (g.gives ?? []).filter((x) => x.currency && !x.amount && !x.most && give.pack.banners[0]?.pays.some((p) => p.currency === x.currency)).map((x) => give.one(x).name);
  const added = d.gains?.some((x) => x.by === "event" && x.id === eventKey(g.id)), coins = Object.keys(g.money);
  return {
    id: g.id, name: g.name, kind: g.by === "typed" ? "Typed in by you" : KIND[g.kind], ...known(g), ...(pictures && g.picture && { pic: g.picture }),
    left: !on ? `begins in ${n} ${unit}` : g.stays ? "stays in the game" : end === undefined ? "end not known" : end <= now ? (g.claim && g.claim > now ? `over, collect it within ${span(g.claim - now).join(" ")}` : "over") : `${about}${n} ${unit} left`,
    big: !on ? [String(n), `${unit} until it begins`] : g.stays ? ["", "stays"] : end === undefined ? ["", "nobody says when it ends"] : [String(n), `${unit} left`],
    gone: !on ? 0 : end === undefined ? 1 : g.from !== undefined && end > g.from ? Math.min(1, Math.max(0, (now - g.from) / (end - g.from))) : 0,
    days: [!on && `Begins ${when(g.from!, now)}.`, end !== undefined && !g.stays && (g.guess ? `Ends with the version, around ${dayText(end)}.` : `${on && end <= now ? "Ended" : "Until"} ${when(end, now)}.`), g.claim !== undefined && (end === undefined || g.claim > end) && `Its rewards can be collected until ${when(g.claim, now)}.`, g.guess && "Nobody names the day, so it follows from how long a version lasts."].filter(Boolean).join(" "),
    money: money || (some.length ? `${some[0]}, nobody says how many` : ""), gives,
    ...(g.up?.length && { who: g.up.map(person) }), ...(g.also?.length && { also: g.also.join(", ") }), ...(g.how && { how: g.how }), ...(g.needs && { needs: g.needs }),
    ...(g.parts?.length && { parts: g.parts.map(give.part) }), ...(g.tasks && { tasks: g.tasks }), ...(page && { page }), ...(g.done && { done: g.done }), ...(isToDo(g) && on && { ticks: true }), ...(g.by === "typed" && { typed: true }),
    // Where a connection reads the savings they are right by themselves.
    ...(added ? { adds: "is" as const } : g.done === "ticked" && coins.length > 0 && coins.every((c) => !d.walletRead[c]) && { adds: "can" as const }),
  };
}

const seen = new Map<string, { of: unknown[]; give: Giver }>();
/** The same pictures and words for as long as the game and its pictures stay the same. */
export function giverOf(pack: GamePack, pics?: Pictures): Giver {
  const had = seen.get(pack.id);
  if (had?.of[0] === pack && had.of[1] === pics) return had.give;
  const give = new Giver(pack, pics);
  seen.set(pack.id, { of: [pack, pics], give });
  return give;
}

/** How fresh what the server says is, or why there is nothing. */
export function freshOf(state: AppState, packId: string, now: number): string {
  const at = state.live?.[packId]?.at;
  if (!state.settings.server) return "The LODEST4R server is switched off in Settings, so nothing comes in by itself.";
  return at ? `Gathered by the LODEST4R server from the makers' own notice boards. Asked ${now - at < 60_000 ? "just now" : `${duration(now - at)} ago`}.` : "The LODEST4R server gathers them, and it hasn't answered yet.";
}

export function eventsView(state: AppState, pack: GamePack, account: Account, d: AccountData, now: number, pics?: Pictures): EventsView {
  const live = state.live?.[pack.id], give = giverOf(pack, pics), all = goingOf(pack, offsetOf(pack, account), d, live).filter((g) => !isOver(g, now));
  const view = (g: Going) => viewOf(g, give, d, now, state.settings.pictures);
  const on = all.filter((g) => begun(g, now)), ours = on.filter(isToDo), open = ours.filter((g) => !g.done), rest = on.filter((g) => !isToDo(g));
  const coming = all.filter((g) => !begun(g, now)).sort((a, b) => a.from! - b.from!);
  const shelf = (name: string, of: Going[], side?: string) => (of.length ? [{ name, ...(side && { side }), items: of.map(view) }] : []);
  const ends = (g: Going) => (g.claim ?? g.until ?? Infinity) - now;
  const mail = open.filter((g) => g.kind === "gift"), others = open.filter((g) => g.kind !== "gift"), soon = others.filter((g) => !g.stays && ends(g) <= WEEK);
  // What stays for good isn't counted: nobody knows whether it was done long ago.
  const sum = open.filter((g) => !g.stays).map((g) => g.money).reduce(addMoney, {}), pulls = give.pulls(sum);
  const rooms: EventsView["rooms"] = [
    { id: "now", name: "Now", note: others.length ? `${others.length} open` : ours.length ? "All done" : "None", shelves: [...shelf("Ends this week", soon), ...shelf(soon.length ? "Still open for longer" : "Running", others.filter((g) => !g.stays && ends(g) > WEEK)), ...shelf("In the mail", mail, "collect it in the game"), ...shelf("Stays in the game", others.filter((g) => g.stays))] },
    ...(coming.length ? [{ id: "coming", name: "Coming", note: `in ${span(coming[0]!.from! - now).join(" ")}`, shelves: [...shelf("Events", coming.filter(isToDo)), ...shelf("Banners and rounds", coming.filter((g) => !isToDo(g)))] }] : []),
    ...(rest.length ? [{ id: "others", name: "Banners and rounds", note: count(rest.length, "running now", "running now"), shelves: [...shelf("Banners", rest.filter((g) => g.kind === "banner")), ...shelf("Endgame rounds", rest.filter((g) => g.kind === "challenge")), ...shelf("Passes and shops", rest.filter((g) => g.kind === "pass" || g.kind === "shop"))] }] : []),
  ];
  return { left: { money: give.money(sum), pulls: pulls >= 1 ? give.words(pulls) : "" }, rooms, done: ours.filter((g) => g.done).map(view), earlier: Boolean(live?.longer?.some((l) => l.id === "events")), read: freshOf(state, pack.id, now) };
}

