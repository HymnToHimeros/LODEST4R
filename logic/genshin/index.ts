// Genshin's part of the logic core. What it says about teams is the same for every game, see core/teams.ts.
import type { Rules } from "../core/teams.ts";
export * from "../core/teams.ts";
export { same } from "../core/learned.ts";

export const LETTER: Record<string, string> = { pyro: "p", hydro: "h", electro: "e", cryo: "c", anemo: "a", geo: "g", dendro: "d" };
export const RULES: Rules = { letter: (p) => LETTER[p.element ?? ""], copies: "C", bare: "so you have to dodge well" };
