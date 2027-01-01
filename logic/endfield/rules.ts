// Endfield's own rules for core/live.ts: how damage comes together, what Arts and physical states do, and the enemy everybody is measured against.
// The formula and the sizes of the states are written down on endfield.pages.dev/guides/damage-formula and in the Talos Wiki (endfield.wiki.gg). What is marked "guess" is ours, see README.md.
import type { Live } from "../core/live.ts";

/** States grow with the level of whoever sets them off, here 90. */
const BODY = 1 + 89 / 392, ARTS = 1 + 89 / 196;
/** What Arts Intensity adds to states that weaken the enemy. */
const more = (ai: number) => 1 + 2 * ai / (ai + 300);

export const GAME: Live = {
  damage(b) {
    // Every enemy has 100 defence, which halves all damage. No resistance: how much bosses have differs from one to the next.
    const strong = b.kind === "hit" ? 1 : 1 + b.ap / 100;
    return b.of * strong * (1 + b.dmg / 100) * b.crit * 0.5 * (1 + b.res / 100) * (1 + b.vuln / 100) * (1 + b.amp / 100) * (1 + b.final / 100) * (b.stun / 100) * (1 + b.bonus / 100);
  },
  // Half of eleven bosses stagger at 300 or less and stay down for eleven seconds (listed in the Talos Wiki).
  daze: { full: 300, open: 11, more: 130 },
  anomaly: { full: Infinity, grows: 0, lasts: 0, kinds: {}, mixed: () => 0 },
  charge: { full: Infinity, others: 0 },
  // Seconds between two attacks that hit somebody (guess).
  strikes: 7,
  ends: [90, 105, 120, 135, 150],
  seconds: () => 0,
  squad: {
    foe: {
      hits: { burst: 160 * ARTS, react: (n) => (80 + 80 * n) * ARTS, burn: (n) => (12 + 12 * n) * ARTS, shatter: (n) => (120 + 120 * n) * BODY, lift: 120 * BODY, crush: (n) => (150 + 150 * n) * BODY, breach: (n) => (50 + 50 * n) * BODY },
      // How much more an enemy takes, and how long it lasts, by level (yuanaruru.com/endfield-wiki/systems/combat). Corrosion begins low and grows every second.
      shock: (n, ai) => (8 + 4 * n) * more(ai), torn: (n, ai) => (8 + 4 * n) * more(ai),
      rot: (n, ai) => { const most = (8 + 4 * n) * more(ai); return [0.3 * most, 0.07 * most, most]; },
      push: (ai) => 10 * (1 + ai / 200),
      lasts: { arts: 20, vuln: 30, heat: () => 10, electric: (n) => 6 + 6 * n, cryo: (n) => 4.75 + n, nature: () => 15, breach: (n) => 6 + 6 * n },
    },
    // Eight Skill Points a second and 0.065 energy per point are measured by players. A finisher on a boss gives 100 (Talos Wiki), and 1.75 times the damage. What a last blow gives back stands in kits.txt ("gives"), 25 is only for somebody without it.
    // Strings of attacks take as long as Andre's Bench (andresbench.moe) measured them, so nothing here makes them longer or shorter.
    sp: { most: 300, first: 300, second: 8, final: 25, finish: 100 }, energy: 0.065, slow: 1, alone: 1, finisher: 900 * 1.75, link: { skill: [30, 45, 60, 75], ult: [20, 30, 40, 50] }, offer: 6, moment: { skill: 0.27, combo: 0.6 },
  },
};
export const UNTIL = 150;
