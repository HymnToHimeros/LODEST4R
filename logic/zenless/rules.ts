// Zenless Zone Zero's own rules for core/live.ts: how damage comes together, what anomalies do, and the enemy everybody is measured against.
// The formulas are common knowledge, checked against the open zzz_calculator (MIT). Times and the enemy's limits are our estimates, see README.md.
import type { Live } from "../core/live.ts";

/** A level 60 attacker against a level 60 boss. */
const LEVEL = 794, DEF = 952.8;
/** What is left of an anomaly when another one ends it, per second. */
const LEFT: Record<string, number> = { fire: 100, electric: 125, ether: 125, ice: 7.5, physical: 7.5, frost: 75, wind: 0 };
const TURBULENT: Record<string, number> = { physical: 800, ice: 1300, fire: 900, electric: 650, ether: 650, frost: 0 };

export const GAME: Live = {
  damage(b) {
    const zone = b.ignores ? 1 : LEVEL / (DEF * Math.max(0, 1 - b.def / 100) * Math.max(0, 1 - b.pen / 100) + LEVEL);
    // Anomalies are as strong as their maker's Anomaly Proficiency; at level 60 they count twice.
    return b.of * (1 + b.dmg / 100) * b.crit * zone * (1 + b.res / 100) * (1 + b.vuln / 100) * (b.stun / 100) * (1 + b.final / 100) * (b.kind === "hit" ? 1 : b.ap / 100 * 2 * (1 + b.bonus / 100));
  },
  daze: { full: 13000, open: 13, each: 1, more: 150 },
  anomaly: {
    // Measured by players: a boss takes 3,000, 2% more each time and up to nine times, physical 20% more, wind half the first and 85% the second time.
    full: 3000, grows: 0.02, lasts: 10, rests: 3, longer: (el, before) => (el === "physical" ? 1.2 : el === "wind" ? [0.5, 0.85][before] ?? 1 : 1),
    kinds: { physical: { hit: 713, second: 0, daze: 7.5 }, ice: { hit: 500, second: 0, cd: 10 }, frost: { hit: 500, second: 0, lasts: 20, cd: 10 }, fire: { hit: 0, second: 100 }, electric: { hit: 0, second: 125 }, ether: { hit: 0, second: 125 }, wind: { hit: 1250, second: 0, lasts: 30 } },
    mixed: (was, left, wind) => (wind ? TURBULENT[was] ?? 0 : was === "frost" ? 600 : was === "wind" ? 100 : 450) + left * (LEFT[was] ?? 0),
    jolts: 290, stirs: 10,
  },
  charge: { full: 3000, others: 0.5, sets: 170, mixes: 85, parry: 215, dodge: 20, chain: 10 },
  strikes: 5,
  ends: [100, 120, 140, 160, 180],
  seconds(a, energy, charge) {
    // The game's clock, the stun and every boost stand still during an ultimate.
    if (a.kind === "ult") return 0.2; if (a.kind === "ex" || a.kind === "assist") return 1.5; if (a.kind === "chain" || a.kind === "counter" || a.kind === "quick") return 1;
    // An ordinary attack's charge says how long it takes: the game gives about the same per second to everybody.
    const [e, f] = a.hits.reduce((s, h) => [s[0]! + h[2], s[1]! + h[3]], [0, 0]); return Math.min(6, Math.max(0.6, Math.max(f! / 7.6, e!) / 3 || Math.max(charge / 7.6, energy) / 3));
  },
};
export const UNTIL = 180;
