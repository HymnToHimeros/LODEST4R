// Wuthering Waves' own rules for core/live.ts: how damage comes together, what the negative statuses and Tune Break do, and the enemy everybody is measured against.
// The formula is common knowledge. What negative statuses do comes from the fan wiki, the rest marked "guess" is ours, see README.md.
import type { Live } from "../core/live.ts";

/** What one full helping of a negative status is worth at level 90. */
const STATUS = 4595, EROSION = [0, 0.36, 0.899, 1.799, 2.698, 3.597, 4.497];

export const GAME: Live = {
  damage(b) {
    // A level 90 attacker against a level 90 boss that takes 10% less from every element.
    const zone = 1520 / (1520 + 1512 * Math.max(0, 1 - (b.def + b.pen) / 100)), own = b.kind === "hit" ? (1 + b.dmg / 100) * b.crit : 1;
    return b.of * own * zone * (0.9 + b.res / 100) * (1 + b.vuln / 100) * (1 + b.final / 100);
  },
  daze: { full: Infinity, open: 0, more: 100 },
  anomaly: { full: Infinity, grows: 0, lasts: 0, kinds: {}, mixed: () => 0 },
  charge: { full: 100, others: 0 },
  strikes: Infinity,
  // How long an attack takes: worked out from how far it pushes the enemy off balance, or else from the Concerto Energy it gives. A guess.
  seconds(a) {
    if (a.kind === "lib") return 0.5; if (a.kind === "intro") return 0.8; if (a.kind === "outro" || a.kind === "echo" || a.kind === "other") return 0.1;
    const [con, off] = a.hits.reduce((s, h) => [s[0]! + h[3], s[1]! + h[4]], [0, 0]); return Math.min(1.7, Math.max(0.45, off! > 0 ? off! / 100 : con! / 6)) * (a.kind === "skill" ? 0.8 : 1);
  },
  relay: { stay: 25, shared: 0.5 },
  marks: {
    frazzle: { max: 10, every: 3, hit: (n) => STATUS * (0.195 * n + 0.045), el: "spectro", how: "tick", keeps: [1, 1] },
    erosion: { max: 3, every: 3, hit: (n) => STATUS * (EROSION[Math.min(6, Math.round(n))] ?? 0) + STATUS * 0.75 * Math.max(0, n - 6), el: "aero", how: "tick", lasts: 15 },
    // The last three are guesses in size.
    burst: { max: 10, every: 0, hit: (n) => STATUS * 0.45 * n, el: "fusion", how: "full" },
    chafe: { max: 10, every: 0, hit: () => STATUS * 0.4, el: "glacio", how: "each", lasts: 15 },
    flare: { max: 10, every: 3, hit: (n) => STATUS * 0.3 * n, el: "electro", how: "tick", keeps: [0.5, 0] },
    bane: { max: 3, every: 0, hit: () => 0, el: "havoc", how: "each", lasts: 15, shred: 2 },
  },
  tune: { full: 2200, pause: 10, holds: 8, worth: 8000 },
};
export const UNTIL = 120;
