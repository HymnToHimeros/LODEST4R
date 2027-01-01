// Wuthering Waves' own rules for core/live.ts: how damage comes together, what the negative statuses and Tune Break do, and the enemy everybody is measured against.
// The formula is common knowledge. What negative statuses do comes from the fan wiki (wutheringwaves.wiki.gg) and fits the simulated fights of iriscalcs.moe, the rest marked "guess" is ours, see README.md.
import type { Live } from "../core/live.ts";

/** What one full helping of a negative status is worth at level 90. */
const STATUS = 4595, EROSION = [0, 0.36, 0.899, 1.799, 2.698, 3.597, 4.497];

export const GAME: Live = {
  damage(b) {
    // A level 90 attacker against a level 100 boss that takes 20% less from every element, like in the newest endgame. Below zero only half of a resistance counts.
    const zone = 1520 / (1520 + 1592 * Math.max(0, 1 - (b.def + b.pen) / 100)), own = b.kind === "hit" ? (1 + b.dmg / 100) * b.crit : 1, res = 20 - b.res;
    return b.of * own * zone * (1 - res / (res < 0 ? 200 : 100)) * (1 + b.vuln / 100) * (1 + b.final / 100);
  },
  daze: { full: Infinity, open: 0, more: 100 },
  anomaly: { full: Infinity, grows: 0, lasts: 0, kinds: {}, mixed: () => 0 },
  charge: { full: 100, others: 0 },
  strikes: Infinity,
  // How long an attack takes is measured (seconds.json). Only for somebody who isn't in there yet it is worked out from how far the attack pushes the enemy off balance, or else from the Concerto Energy it gives. A guess.
  seconds(a) {
    if (a.sec !== undefined) return a.sec;
    if (a.kind === "lib") return 0.5; if (a.kind === "intro") return 0.8; if (a.kind === "outro" || a.kind === "echo" || a.kind === "other") return 0.1;
    const [con, off] = a.hits.reduce((s, h) => [s[0]! + h[3], s[1]! + h[4]], [0, 0]); return Math.min(1.7, Math.max(0.45, off! > 0 ? off! / 100 : con! / 6)) * (a.kind === "skill" ? 0.8 : 1);
  },
  relay: { stay: 25, shared: 0.5, waits: 1.5 },
  status: STATUS,
  marks: {
    frazzle: { max: 10, every: 3, hit: (n) => STATUS * (0.195 * n + 0.045), el: "spectro", how: "tick", keeps: (n) => n - 1 },
    // What Zani turns Frazzle into. It does nothing by itself, fades one by one, and makes her parting blow stronger.
    ember: { max: 60, every: 6, hit: () => 0, el: "spectro", how: "tick", keeps: (n) => n - 1 },
    erosion: { max: 3, every: 3, hit: (n) => STATUS * (EROSION[Math.min(6, Math.round(n))] ?? 0) + STATUS * 0.9 * Math.max(0, n - 6), el: "aero", how: "tick", lasts: 15 },
    burst: { max: 10, every: 0, hit: (n) => STATUS * (0.546 * n + 0.126), el: "fusion", how: "full" },
    // Every new one hits. When no more fit the enemy freezes and all of them are gone. Room for more than ten makes them a lot stronger.
    chafe: { max: 10, every: 0, hit: (n) => STATUS * (n > 10 ? 1.63 * (1 + (n - 10) / 3) : 0.1593 * n + 0.0367), el: "glacio", how: "each", lasts: 30, ends: true, bite: "bite" },
    // Ten, and ten more on top that count like new ones for the next hit. Half of the first ten stay.
    flare: { max: 20, every: 5, hit: (n) => STATUS * (0.325 * n + 0.075 * (n > 10 ? 2 : 1)), el: "electro", how: "tick", keeps: (n) => Math.floor(Math.min(10, n) / 2) },
    bane: { max: 3, every: 0, hit: () => 0, el: "havoc", how: "each", lasts: 15, shred: 2 },
    // Tune Strain - Interfered: one more with every Tune Break, and room for one more for everybody in the team who answers it. Does nothing by itself.
    strain: { max: 1, every: 0, hit: () => 0, el: "", how: "each", lasts: 30 },
  },
  // What the newest endgame boss takes until it is off balance, the pause after it, and what the blow on it is worth: players' measurements (iriscalcs.moe).
  tune: { full: 3920, waits: 1.5, pause: 3.1, holds: 8, worth: 10028, blow: 1600, leaves: "strain" },
};
export const UNTIL = 120;
