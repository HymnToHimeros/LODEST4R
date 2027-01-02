// How Endfield writes down what somebody wears, and what it is worth there. Every piece of gear has its own fixed stats, so the pieces themselves are compared.
import type { Facts } from "../core/own.ts";

/** How hard a skill hits at ranks 1 to 12. */
const SKILL = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.95, 2.1, 2.25];

export const facts = ({ gear, builds }: { gear: string; builds: Record<string, { wear: string }> }): Facts => {
  const pieces = new Map(gear.split(/^# /m).slice(1).map((b) => b.split("\n")[0]!).filter((h) => / piece /.test(h)).map((h) => [h.split(/\s/)[0]!, [...h.matchAll(/ p\.(\w+)=([\d.]+)/g)].map((m): [string, number] => [m[1]!, Number(m[2])])]));
  return {
    top: [90, 90, 0], places: {}, mains: {}, stats: {}, worn: 4, full: () => 3,
    skill: (level) => SKILL[Math.min(12, Math.max(1, level)) - 1]! / SKILL[11]!,
    alias: { administrator: "endministrator" },
    gives: (id) => pieces.get(id) ?? [], wears: (id) => builds[id]?.wear.split("+") ?? [],
    words: { set: "3 pieces of", skills: "skills", copies: "P", stats: {}, places: {} },
  };
};
