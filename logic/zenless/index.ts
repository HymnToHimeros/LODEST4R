// Zenless Zone Zero's part of the logic core. Like Star Rail's, its fights are quick enough to be played on the spot.
import type { Better, Data, Known, Person, Rules, Steps, Strength } from "../core/teams.ts";
import type { Learned } from "../core/learned.ts";
import { open, plain, strongest, type Book, type Build, type Files } from "./team.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export interface Everything extends Files { people: (Person & { role: string })[]; known: Known[]; strengths: Strength[]; learned?: Learned; better?: Better; builds: Record<string, Build>; names: Record<string, string> }
/** People in a team, and helpers for somebody no team is known for. */
export const SIZE: number = 3, HELP = ["astra-yao", "nicole-demara"];
/** One letter for each specialty. */
const LETTER: Record<string, string> = { attack: "a", stun: "s", anomaly: "n", support: "u", defense: "d", rupture: "r", armorer: "m" };
const MAIN: Record<string, string> = { cr: "CRIT Rate", cd: "CRIT DMG", atk: "ATK%", hp: "HP%", def: "DEF%", ap: "Anomaly Proficiency", own: "own element", pen: "PEN Ratio", am: "Anomaly Mastery", imp: "Impact", er: "Energy Regen" };

/** The best build that was found for somebody, or an ordinary one. */
export const wears = (b: Book, builds: Record<string, Build>) => (id: string): Build => builds[id] ?? plain(b, id);

/** Plays a team and tells how it went, the way every game's teams are written down. */
export function played(b: Book, builds: Record<string, Build>, names: Record<string, string>, team: string[]): Strength {
  const wear = wears(b, builds), r = strongest(b, team, wear), all = r.total || 1;
  return {
    team, dps: Math.round(r.worth), lead: r.lead, share: r.by.map((x) => Math.round(x / all * 100) / 100), by: "played",
    gear: Object.fromEntries(team.map((id) => { const w = wear(id); return [id, [names[w.cone] ?? "any W-Engine", [`4 ${names[w.set]}`, `2 ${names[w.two]}`].join(" + "), [w.four, w.five, w.six].map((x) => MAIN[x]!)]]; })),
  };
}

export function data(e: Everything): Data & { book: Book } {
  const book = open(e), steps: Steps = {};
  const people = e.people.filter((p) => book.kits.has(p.id)).map((p) => { const k = book.kits.get(p.id)!, how = /; heal/.test(k.text) && !k.flags.has("lead") ? "heals" as const : /shield/.test(k.text) ? "protects" as const : undefined; return { ...p, role: book.base[p.id]!.role, element: p.element ?? book.base[p.id]!.element, ...(how ? { how } : {}) }; });
  // Nobody has to heal here: good players parry and dodge, and real teams do without.
  const rules: Rules = { letter: (p) => LETTER[(p as { role?: string }).role ?? ""], copies: "M", bare: "", alive: [1, 1, 1], play: (team) => played(book, e.builds, e.names, team) };
  return { people, known: e.known, strengths: e.strengths, steps, ...(e.learned ? { learned: e.learned } : {}), better: e.better ?? {}, rules, book };
}
