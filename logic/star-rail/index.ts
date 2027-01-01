// Star Rail's part of the logic core. Unlike Genshin's, its fights are quick enough to be played on the spot.
import type { Better, Data, Known, Person, Reason, Rules, Steps, Strength } from "../core/teams.ts";
import type { Learned } from "../core/learned.ts";
import { open, pace, plain, strongest, type Book, type Build, type Files } from "./team.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export interface Everything extends Files { people: (Person & { role: string })[]; known: Known[]; strengths: Strength[]; learned?: Learned; better?: Better; reasons?: Reason[]; builds: Record<string, Build>; names: Record<string, string> }
/** People in a team, and helpers for somebody no team is known for. */
export const SIZE: number = 4, HELP = ["robin", "ruan-mei", "huohuo", "sunday"];
/** One letter for each path. Paths say more about how characters go together than elements do. */
const LETTER: Record<string, string> = { destruction: "d", hunt: "u", erudition: "e", harmony: "h", nihility: "n", preservation: "p", abundance: "a", remembrance: "r", elation: "j" };

/** The best build that was found for somebody, or an ordinary one. */
export const wears = (b: Book, builds: Record<string, Build>) => (id: string): Build => builds[id] ?? plain(b, id);

/** Plays a team and tells how it went, the way every game's teams are written down. */
export function played(b: Book, builds: Record<string, Build>, names: Record<string, string>, team: string[], thorough = false): Strength {
  const wear = wears(b, builds), r = strongest(b, team, wear, thorough), both = team.map((_, i) => r.one.by[i]! + r.three.by[i]! / 2), all = both.reduce((x, y) => x + y, 0) || 1;
  return {
    team, dps: Math.round(r.worth), lead: r.lead, share: both.map((x) => Math.round(x / all * 100) / 100), by: "played", speed: team.map((id, i) => Math.round(pace(b, id, r.worn[i]!))),
    gear: Object.fromEntries(team.map((id, i) => { const w = r.worn[i]!; return [id, [names[w.cone] ?? "any Light Cone", [names[w.set], names[w.ring]].filter(Boolean).join(" + "), [w.body, w.feet, w.sphere, w.rope]]]; })),
  };
}

export function data(e: Everything): Data & { book: Book } {
  const book = open(e), steps: Steps = {};
  const people = e.people.filter((p) => book.kits.has(p.id)).map((p) => { const k = book.kits.get(p.id)!; return { ...p, stays: k.stays, ...(k.stays ? { how: /shield/.test(k.text) || p.role === "preservation" ? "protects" as const : "heals" as const } : {}) }; });
  const rules: Rules = { letter: (p) => LETTER[(p as { role?: string }).role ?? ""], copies: "E", bare: "so somebody can fall in a long fight", play: (team) => played(book, e.builds, e.names, team) };
  return { people, known: e.known, strengths: e.strengths, steps, ...(e.learned ? { learned: e.learned } : {}), better: e.better ?? {}, reasons: e.reasons ?? [], rules, book };
}
