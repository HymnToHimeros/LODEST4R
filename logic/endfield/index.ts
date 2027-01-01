// Endfield's part of the logic core. Like Star Rail's, its fights are quick enough to be played on the spot.
import type { Better, Data, Known, Person, Reason, Rules, Steps, Strength } from "../core/teams.ts";
import type { Learned } from "../core/learned.ts";
import { open, plain, strongest, type Book, type Build, type Files } from "./team.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export interface Everything extends Files { people: Person[]; known: Known[]; strengths: Strength[]; learned?: Learned; better?: Better; reasons?: Reason[]; builds: Record<string, Build>; names: Record<string, string> }
/** People in a team, and helpers for somebody no team is known for. */
export const SIZE: number = 4, HELP = ["ardelia", "antal", "perlica"];

/** The best build that was found for somebody, or an ordinary one. */
export const wears = (b: Book, builds: Record<string, Build>) => (id: string): Build => builds[id] ?? plain(b, id);

/** The four pieces by name, two of the same told once. */
const worn = (w: Build, names: Record<string, string>) => { const l = w.wear.split("+"); return [...new Set(l)].map((x) => `${l.filter((y) => y === x).length > 1 ? "2 × " : ""}${names[x] ?? x}`); };

/** Plays a team and tells how it went, the way every game's teams are written down. */
export function played(b: Book, builds: Record<string, Build>, names: Record<string, string>, team: string[], thorough = false): Strength {
  const wear = wears(b, builds), r = strongest(b, team, wear, thorough), all = r.total || 1;
  return {
    team, dps: Math.round(r.worth), lead: r.lead, share: r.by.map((x) => Math.round(x / all * 100) / 100), by: "played",
gear: Object.fromEntries(team.map((id) => { const w = wear(id); return [id, [names[w.cone] ?? "any weapon", `3 ${names[w.set]}`, worn(w, names)]]; })),
  };
}

export function data(e: Everything): Data & { book: Book } {
  const book = open(e), steps: Steps = {};
  const people = e.people.filter((p) => book.kits.has(p.id)).map((p) => { const k = book.kits.get(p.id)!, how = k.stays === 2 ? "heals" as const : k.stays ? "protects" as const : undefined; return { ...p, stays: k.stays, ...(k.flags.has("unreleased") ? { unreleased: true } : {}), element: p.element ?? book.base[p.id]!.element, ...(how ? { how } : {}) }; });
  // Somebody who heals or protects makes a team much easier to play, but good players do without.
  const rules: Rules = { letter: (p) => book.base[p.id]!.element[0]!, copies: "P", bare: "so every hit has to be dodged", alive: [0.9, 0.97, 1], live: 6, play: (team) => played(book, e.builds, e.names, team) };
  return { people, known: e.known, strengths: e.strengths, steps, ...(e.learned ? { learned: e.learned } : {}), better: e.better ?? {}, reasons: e.reasons ?? [], rules, book };
}
