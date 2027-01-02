// Genshin's part of the logic core. What it says about teams is the same for every game, see core/teams.ts.
import type { Better, Data, Known, Person, Reason, Rules, Steps, Strength } from "../core/teams.ts";
import type { Learned } from "../core/learned.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export const LETTER: Record<string, string> = { pyro: "p", hydro: "h", electro: "e", cryo: "c", anemo: "a", geo: "g", dendro: "d" };
export const RULES: Rules = { letter: (p) => LETTER[p.element ?? ""], copies: "C", bare: "so you have to dodge well" };
export interface Everything { people: Person[]; known: Known[]; strengths: Strength[]; steps: Steps; learned?: Learned; better?: Better; reasons?: Reason[] }
export const data = (e: Everything): Data => ({ people: e.people, known: e.known, strengths: e.strengths, steps: e.steps, ...(e.learned ? { learned: e.learned } : {}), better: e.better ?? {}, reasons: e.reasons ?? [], rules: RULES });
