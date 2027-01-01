// Finds the best way to play a team in games where that can be chosen freely: who is in front for how long, who goes first, what is saved up.
// Knows no game and no names. Every game says itself what can be done differently.
import { live, type Fighter, type Live, type Report, type Way } from "./live.ts";

export type Shown = Report & { way: Way };

/** One way of playing, with everything a little quicker or slower. Small delays move what meets what, and a result by several percent with it. The best of many ways would mostly be the luckiest, and nobody plays to the tenth of a second, so the average counts. */
export function often(game: Live, f: Fighter[], lead: number, until: number, way: Way, lags = [1, 1.03, 1.06, 1.09]): Shown {
  const l = lags.map((lag) => live(game, f, lead, until, { ...way, lag })), mean = (v: (r: Report) => number) => l.reduce((x, r) => x + v(r), 0) / l.length;
  return { ...l[0]!, steady: mean((r) => r.steady), total: mean((r) => r.total), by: f.map((_, i) => mean((r) => r.by[i]!)), way };
}

/** What a step has to be worth, so that it doesn't chase chance. */
const STEP = 1.003;
/** A list of ways can miss the good one by far: one team in eight was more than a tenth too weak in Silver Palace. So the best ways of the list are changed, one thing at a time, for as long as that helps. */
export function climb(from: Way[], near: (w: Way) => Way[], play: (w: Way) => Shown): Shown {
  const seen = new Map<string, Shown>(), go = (w: Way) => { const k = JSON.stringify(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : 1))); let r = seen.get(k); if (!r) seen.set(k, (r = play(w))); return r; };
  return from.map((w) => {
    let at = go(w);
    for (;;) { const next = near(at.way).map(go).reduce((a, x) => (x.steady > a.steady ? x : a)); if (next.steady <= at.steady * STEP) return at; at = next; }
  }).reduce((a, x) => (x.steady > a.steady ? x : a));
}

/** The same way with something else in one place. Nothing in it means that it is left out. */
export function other<K extends keyof Way>(w: Way, k: K, v: Way[K] | undefined): Way { const { [k]: _, ...rest } = w; return (v === undefined ? rest : { ...rest, [k]: v }) as Way; }
