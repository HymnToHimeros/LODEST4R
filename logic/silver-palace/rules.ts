// Silver Palace's own rules for core/live.ts: how damage comes together, what the seven Resonances do, and the enemy everybody is measured against.
// The formula follows hakugincalc.com and Icy Veins; what is our own guess is marked, see README.md.
import type { Live } from "../core/live.ts";

/** The boss everybody compares with, the Thought Experiment, has 950 DEF. */
const DEF = 950;

export const GAME: Live = {
  damage(b) {
    const boosted = (1 + b.dmg / 100) * (1 + b.amp / 100) * (1 + b.final / 100) * b.crit;
    // Resonance goes past DEF, but meets a resistance of its own, half of which counts.
    if (b.kind === "anomaly") return b.of * boosted * 0.9 * (1 + (b.pen - 50) / 200);
    return b.of * boosted * 1000 / (1000 + DEF * Math.max(0, 1 - b.def / 100)) * (0.9 + b.res / 100);
  },
  daze: { full: 4500, open: 11, more: 100 },
  anomaly: { full: 1500, grows: 0, lasts: 0, kinds: {}, mixed: () => 0 },
  charge: { full: 120, others: 0.5 },
  // Seconds between two attacks that can be parried or dodged (guess).
  strikes: 6,
  seconds: (a) => a.sec ?? 1,
  // Players dodge and move about while the boss is awake, so everything takes a fifth longer then (guess).
  swaps: { energy: 100, swap: 0.3, slow: 1.2, rest: 18, longer: 5, per: 180, worn: 0.0025, most: 50, rings: { ignis: 390, glacies: 234, fulmen: 468, gravitas: 468, radiatio: 468, alba: 312, ferrugo: 624 }, parry: [60, 3, 2] },
};
export const UNTIL = 180;
