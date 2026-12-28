import { chanceOnPull } from "./calc";
import type { CounterDef } from "./types";

// Pulling for pretend. It follows the same chances as everything else here and never touches what was saved.

export interface Stand { since: number; sure: boolean; /** Pulls on this banner. */ run: number; /** The featured one came already. */ had: boolean }

/** One pull. `hit` is missing if nothing of the counted kind came. `won` is missing where there is nothing to win or lose. */
export function pullOnce(c: CounterDef, s: Stand, luck: () => number): { next: Stand; hit?: { pulls: number; won?: boolean; /** It had to be. */ sure: boolean } } {
  const within = c.featured?.within;
  const run = s.run + 1;
  const forced = within !== undefined && !s.had && run >= within;
  const chance = forced ? 1 : chanceOnPull(c, s.since + 1);
  if (luck() >= chance) return { next: { ...s, since: s.since + 1, run } };
  const pulls = s.since + 1;
  if (!c.featured) return { next: { ...s, since: 0, run }, hit: { pulls, sure: chance >= 1 } };
  const sure = forced || (s.sure && !within);
  const won = sure || luck() < c.featured.share;
  return { next: { since: 0, sure: !won && !within, run, had: s.had || won }, hit: { pulls, won, sure } };
}
