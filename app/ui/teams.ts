import type { Ask, Told } from "../../logic/core/advise";
import { GAMES, READS, sumOf, type Pack, type Shelf } from "../../logic/games";
import made from "../../logic/made.json";
import { dresser } from "../../design/screens/art";
import type { ArtChoice, Mate, TeamsView } from "../../design/screens/types";
import type { Host, Store } from "../core/host";
import { openFile } from "../core/live";
import { plainName } from "../core/names";
import type { Pictures } from "../core/pictures";
import { emptyData } from "../core/state";
import type { AccountData, CollectionDef, GamePack } from "../core/types";
import type { Advisor, Said } from "./advisor";

// The Team page: gathers what the app knows of an account, has the teams worked out, keeps the last answer, and gives it pictures.
// Nothing is worked out before somebody opens the page, and nothing twice. Every answer stays on this PC.

const KEY = "lodest4r-teams-", DAY = 86_400_000;
/** The names the app uses come with the pictures, a moment after the start. So long they are waited for. */
const NAMES = 5_000;
/** Where it is written down who counts: -1 for somebody left out, otherwise one more than the extra copies of somebody only ticked here. */
const COUNTS = "team/";
// The very same each time, so that an unchanged page is known to be unchanged.
const NOTHING = emptyData(), AS_IT_IS: Record<string, ArtChoice> = {};

interface Kept { /** What was asked, as a short number. */ of: string; said: Said }
interface Going { of: string; stop: () => void; failed?: string }
interface Asked { ask: Ask; of: string }

/** What is known of an account, in the core's words. */
export function askOf(d: AccountData, leaks: boolean, names?: string[]): Ask {
  const typed = (who: string) => d.typedPieces.filter((p) => plainName(p.who ?? "") === plainName(who));
  // As on the page of a character: pieces typed in by hand stand for everything a connection found.
  const people = (d.about.owned ?? []).map((o) => { const own = typed(o.name); return own.length ? { ...o, pieces: own } : o; });
  const counts = Object.entries(d.own).filter(([k]) => k.startsWith(COUNTS)).map(([k, v]) => [k.slice(COUNTS.length), v] as const);
  return { people, weapons: d.about.bag?.gear ?? [], ticked: Object.fromEntries(counts.filter(([, v]) => v > 0).map(([id, v]) => [id, v - 1])), out: counts.filter(([, v]) => v < 0).map(([id]) => id), leaks, ...(names && { names }) };
}

export class Teams {
  private kept = new Map<string, Kept | undefined>();
  private going = new Map<string, Going>();
  private asked = new Map<string, { from: unknown[]; is: Asked }>();
  private drawn = new Map<string, { from: unknown[]; is: TeamsView }>();
  /** Which of the server's files is in use, and when the server was asked last. */
  private newer = new Map<string, string>();
  private looked = new Map<string, number>();
  /** Since when somebody waits for the names of a game. */
  private since = new Map<string, number>();

  /** `quick` is for the layer over the game: it shows what the window worked out, and by itself it only gives a first answer. */
  constructor(private store: Store, private host: Pick<Host, "kept">, private advisor: Advisor, private quick = false, private shelf: Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length"> | undefined = globalThis.localStorage) {
    this.tidy();
    // The other windows of the app work teams out as well.
    globalThis.addEventListener?.("storage", (e) => { if (e.key?.startsWith(KEY)) { this.kept.delete(e.key.slice(KEY.length)); this.store.refresh(); } });
  }

  has(game: string) { return GAMES.includes(game); }

  private ask(game: string, account: string, names?: string[]): Asked {
    const { state } = this.store, d = state.data[account] ?? NOTHING, { showLeaks } = state.settings, use = this.newer.get(game) ?? (made as Record<string, { sum: string }>)[game]?.sum;
    const from = [d.about.owned, d.about.bag?.gear, d.typedPieces, d.own, showLeaks, names, use], before = this.asked.get(account);
    if (before?.from.every((x, i) => x === from[i])) return before.is;
    const ask = askOf(d, showLeaks, names), is = { ask, of: sumOf(JSON.stringify([READS, use, ask])) };
    this.asked.set(account, { from, is });
    return is;
  }
  private last(account: string): Kept | undefined {
    if (!this.kept.has(account)) {
      let k: Kept | undefined;
      try { const x = JSON.parse(this.shelf?.getItem(KEY + account) ?? "null") as Kept | null; if (x?.of && Array.isArray(x.said?.told?.teams)) k = x; } catch { /* It is worked out again. */ }
      this.kept.set(account, k);
    }
    return this.kept.get(account);
  }

  /** Nothing stays behind of accounts that were removed. */
  private tidy() {
    const { accounts } = this.store.state;
    if (!accounts.length || !this.shelf) return;
    for (const key of Array.from({ length: this.shelf.length }, (_, i) => this.shelf!.key(i))) if (key?.startsWith(KEY) && !accounts.some((a) => KEY + a.id === key)) this.shelf.removeItem(key);
  }

  /** The page is open. Everything that isn't worked out yet is begun, and what was begun for how the account was before is called off. */
  open(game: string, account: string, pics?: Pictures) {
    if (!this.has(game)) return;
    void this.look(game);
    const { ask, of } = this.ask(game, account, pics?.everyone), k = this.last(account), now = this.going.get(account);
    if (now?.of === of) return;
    if (k?.of === of && !k.said.told.more) { now?.stop(); this.going.delete(account); return; }
    if (pics?.early) {
      const since = this.since.get(game) ?? Date.now(), left = since + NAMES - Date.now();
      if (!this.since.has(game)) { this.since.set(game, since); setTimeout(() => this.store.refresh(), NAMES + 50); }
      if (left > 0) return;
    }
    now?.stop();
    const mine: Going = { of, stop: () => {} };
    this.going.set(account, mine);
    mine.stop = this.advisor.ask({ game, ask, quick: this.quick }, (said) => {
      // Nothing comes back of somebody who is gone by now.
      if (this.going.get(account) !== mine || !this.store.state.accounts.some((a) => a.id === account)) return;
      if (said instanceof Error) mine.failed = said.message;
      else {
        this.kept.set(account, { of, said });
        if (!said.told.more) {
          this.going.delete(account);
          // No room for it on this PC only means that it is worked out again next time.
          if (!this.quick) try { this.tidy(); this.shelf?.setItem(KEY + account, JSON.stringify({ of, said })); } catch { /* as above */ }
        }
      }
      this.store.refresh();
    });
  }

  /** Once a day: whether the server has newer team data, with characters that came out after this version of the app. */
  private async look(game: string, now = Date.now()) {
    if (!this.store.state.settings.server || now - (this.looked.get(game) ?? 0) < DAY) return;
    this.looked.set(game, now);
    try {
      const shelf = JSON.parse(await this.host.kept("team-index.json", openFile("logic/index.json"), 1)) as Shelf, x = shelf[game];
      if (!x || x.needs > READS || !(x.made > ((made as Record<string, { made: string }>)[game]?.made ?? "")) || this.newer.get(game) === x.sum || !/^\w+$/.test(x.sum)) return;
      const text = await this.host.kept(`team-${game}-${x.sum}.json`, openFile(`logic/${game}.json`), 365);
      if ((JSON.parse(text) as Pack).sum !== x.sum) return;
      this.advisor.bring(game, text);
      this.newer.set(game, x.sum);
      this.store.refresh();
    } catch { /* Without the server, or before it has anything, the data that came with the app is used. */ }
  }

  /** What the page shows. Cheap, because every screen asks for it with every change. */
  view(pack: GamePack, account: string, pics?: Pictures, choices = AS_IT_IS): TeamsView | undefined {
    if (!this.has(pack.id)) return undefined;
    const { of } = this.ask(pack.id, account, pics?.everyone), k = this.last(account), now = this.going.get(account), { failed } = now ?? {};
    const busy = failed ? undefined : !k ? "first" : k.of !== of || k.said.told.more ? "finer" : undefined, { own } = this.store.state.data[account] ?? NOTHING;
    const from = [k, busy, failed, pics, choices, own], before = this.drawn.get(account);
    if (before?.from.every((x, i) => x === from[i])) return before.is;
    const is = k ? viewOf(k.said, pack.collection, own, pics, choices) : { knows: false, teams: [], byOnce: [], wished: [], fighters: [], others: [], mode: "", trust: [], thanks: [] };
    const all: TeamsView = { ...is, ...(busy && { busy }), ...(failed && { none: `The teams couldn't be worked out. ${failed}` }) };
    this.drawn.set(account, { from, is: all });
    return all;
  }
}

/** How somebody was ticked or left out, as it is kept. */
export const countOf = (as: "in" | "out" | number | null) => (as === "out" ? -1 : typeof as === "number" ? as + 1 : 0);
export const countKey = (id: string) => COUNTS + id;

const cap = (x?: string) => x && x.slice(0, 1).toUpperCase() + x.slice(1);
/** Gives an answer its pictures and the game's words. */
export function viewOf({ mode, copies, trust, thanks, places, made: day, told }: Said, col: CollectionDef | undefined, own: Record<string, number>, pics?: Pictures, choices = AS_IT_IS): TeamsView {
  const dress = dresser(choices), done = new Map<string, Mate>();
  const mate = (id: string): Mate => {
    let m = done.get(id);
    if (!m) {
      const x: Told["mates"][string] = told.mates[id] ?? { name: id, rarity: 0 }, look = pics?.person(x.as ?? x.name), group = look?.element && plainName(look.element) === plainName(x.element ?? "") ? look.element : cap(x.element);
      m = dress({ id, name: x.name, rarity: x.rarity, art: look?.art, card: look?.card, face: look?.face, group, tone: group && col?.tones[group], ...(x.leaked && { leaked: true }) });
      done.set(id, m);
    }
    return m;
  };
  /** "4 Of One Set + Of Another": the first one's picture stands for both. */
  const setPic = (set: string) => { const one = set.replace(/^\d+ /, "").split(" + ")[0]!; for (const p of ["", ...places]) { const pic = pics?.piece(one, p); if (pic) return pic; } return undefined; };
  const lifts = (l: Told["teams"][number]["lifts"]) => l.map((x) => ({ who: mate(x.who), text: x.text, to: x.to }));
  const site = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
  return {
    ...(told.none && { none: told.none }), knows: told.knows, byOnce: told.byOnce, ...(told.pair && { pair: told.pair }), ...(told.pairOnce && { pairOnce: told.pairOnce }),
    teams: told.teams.map(({ from, seats, ...x }) => ({ ...x, seats: seats.map((s) => ({ ...mate(s.id), ...s })), lifts: lifts(x.lifts), known: from.map((url) => ({ name: site(url), url })) })),
    wished: told.wished.map((w) => ({ who: mate(w.id), ...(w.from && { from: w.from }), to: w.to, more: w.more, with: w.with.map(mate), note: w.note })),
    fighters: told.fighters.map(({ best, ...f }) => ({
      ...mate(f.id), ...f, ...(f.ticked && { copies: Math.max(0, (own[countKey(f.id)] ?? 1) - 1) }), ...(best && { best: { ...best, with: best.with.map(mate) } }), lifts: lifts(f.lifts),
      builds: f.builds.map((b) => ({ ...b, pic: pics?.gear(b.weapon), setPic: setPic(b.set), with: b.with.map(mate) })),
      swaps: f.swaps.map((s) => ({ name: s.name, list: s.list.map((x) => ({ ...x, pic: /^(Weapons|Other weapons)/.test(s.name) ? pics?.gear(x.name) : setPic(x.name) })) })),
    })),
    others: told.others.map(mate), mode, ...(copies && { copies: col?.rankName ?? "Extra copies" }),
    trust: [...trust, ...(told.strangers.length ? [`Not in the team data yet, and so in no team: ${told.strangers.join(", ")}.`] : []), ...(day ? [`The team data is from ${new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`] : [])], thanks,
  };
}
