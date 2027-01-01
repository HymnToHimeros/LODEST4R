// Star Rail's own rules for core/fight.ts: how damage comes together, how fast turns come, and the enemies everybody is measured against.
import type { Game, Power } from "../core/fight.ts";

/** Weakness Break counts more for some elements. */
const BREAK: Record<string, number> = { physical: 2, fire: 2, wind: 1.5, ice: 1, lightning: 1, quantum: 0.5, imaginary: 0.5 };
/** Fixed amounts of a level 80 character. */
const BREAK80 = 3767.5533, JOY80 = 7535.107;

const shared = (p: Power) => (p.broken ? 1 : 0.9) * (100 / (115 * Math.max(0, 1 - p.pen / 100) + 100)) * (1 + Math.min(1, p.res / 100)) * (1 + Math.min(2.5, Math.max(0, p.vuln / 100))) * (1 + p.final / 100) * (1 + p.true / 100);

export const GAME: Game = {
  turn: (spd) => 10000 / Math.max(1, spd),
  damage(kind, p) {
    const s = shared(p);
    if (kind === "break") return BREAK80 * (BREAK[p.element] ?? 1) * (0.5 + p.tough / 40) * (1 + p.be / 100) * p.of * s;
    if (kind === "super") return BREAK80 / 10 * p.tough * (1 + p.be / 100) * p.of * s;
    if (kind === "joy") return JOY80 * p.of * (1 + p.el / 100) * (1 + 5 * p.punch / (p.punch + 240)) * p.crit * s;
    return p.of * (1 + p.dmg / 100) * (kind === "dot" ? 1 : p.crit) * s;
  },
  // Level 95. The first is a boss, the others are its company. All of them are weak to the team.
  foes: { spd: 144, tough: [120, 60, 60], delay: 25 },
  aha: (speeds, special) => [...speeds].sort((a, b) => b - a).reduce((s, v, i) => s + v / (5 * 2 ** Math.min(i, 3)), special ? 94 : 80),
  points: { start: 3, max: 5 },
};
/** Five rounds: the first is longer than the others. */
export const UNTIL = 550;
