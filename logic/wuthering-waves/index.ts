// Wuthering Waves' part of the logic core. Like Star Rail's, its fights are quick enough to be played on the spot.
import type { Better, Data, Known, Person, Reason, Rules, Steps, Strength } from "../core/teams.ts";
import type { Learned } from "../core/learned.ts";
import { open, plain, strongest, type Book, type Build, type Files, type Wears } from "./team.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export interface Everything extends Files { people: Person[]; known: Known[]; strengths: Strength[]; learned?: Learned; better?: Better; reasons?: Reason[]; builds: Record<string, Build>; names: Record<string, string> }
/** People in a team, and helpers for somebody no team is known for. */
export const SIZE: number = 3, HELP = ["verina", "sanhua"];

/** The best build that was found for somebody, or an ordinary one. "id/lead" and "id/help" are for the role somebody doesn't usually have. */
export const wears = (b: Book, builds: Record<string, Build>): Wears => (id, main) => (main === undefined ? undefined : builds[`${id}/${main ? "lead" : "help"}`]) ?? builds[id] ?? plain(b, id);

/** Plays a team and tells how it went, the way every game's teams are written down. */
export function played(b: Book, builds: Record<string, Build>, names: Record<string, string>, team: string[]): Strength {
  const r = strongest(b, team, wears(b, builds)), all = r.total || 1;
  return {
    team, dps: Math.round(r.worth), lead: r.lead, share: r.by.map((x) => Math.round(x / all * 100) / 100), by: "played",
    gear: Object.fromEntries(team.map((id) => { const w = r.wear(id), n = Number(/ n=(\d)/.exec(b.gear.get(w.set)?.text.split("\n")[0] ?? "")?.[1] ?? 5); return [id, [names[w.cone] ?? "any weapon", n === 5 ? `5 ${names[w.set]}` : `${n} ${names[w.set]} + 2 ${names[w.two]}`, [w.four, ...w.five.split("+"), w.six]]]; })),
  };
}

export function data(e: Everything): Data & { book: Book } {
  const book = open(e), steps: Steps = {};
  const people = e.people.filter((p) => book.kits.has(p.id)).map((p) => { const k = book.kits.get(p.id)!, how = k.stays === 2 ? "heals" as const : k.stays ? "protects" as const : undefined; return { ...p, stays: k.stays, ...(k.flags.has("unreleased") ? { unreleased: true } : {}), element: p.element ?? book.base[p.id]!.element, ...(how ? { how } : {}) }; });
  // Somebody who heals or protects makes a team much easier to play, but good players do without.
  const rules: Rules = { letter: (p) => (book.kits.get(p.id)!.flags.has("lead") ? "a" : (p as { how?: string }).how === "heals" ? "h" : "u"), copies: "S", bare: "so every hit has to be dodged", alive: [0.9, 0.97, 1], play: (team) => played(book, e.builds, e.names, team) };
  return { people, known: e.known, strengths: e.strengths, steps, ...(e.learned ? { learned: e.learned } : {}), better: e.better ?? {}, reasons: e.reasons ?? [], rules, book };
}
