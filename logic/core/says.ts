// What the team page says about itself, the same for every game where it is the same.
import { reach, type Data } from "./teams.ts";

export interface Says {
  /** What was fought out. */ mode: string;
  /** How far apart results lie was measured from real results of this game. */ real: boolean;
  /** Extra copies of a character count. */ copies: boolean;
  /** How far to trust it, one thing at a time. */ trust: string[];
  /** Whose work it stands on. */ thanks: { name: string; url: string }[];
}
/** Where the known teams come from, in every game. */
const GUIDES = [{ name: "Prydwen Institute, for known teams", url: "https://www.prydwen.gg" }, { name: "KeqingMains, for known teams", url: "https://keqingmains.com" }];

export const trustOf = (d: Data, s: Says): string[] => [
  `All numbers here are estimates. 100% is the strongest team the game has, with everybody well built. Results lie closer together than damage: half the damage still gives about ${Math.round(reach(d, 0.5) * 100)}% (${s.real ? "estimated from real results" : "a rule of thumb"}).`,
  "For every character we tried out what each weapon, set, main stat, good roll and level does for their strongest teams. Your own are looked up in that table, so what the page says about them is close, but not exact.",
  ...(s.copies ? [] : ["Extra copies of a character aren't counted yet."]),
  ...s.trust,
  "The guides' teams are the base. A team of our own only appears if it comes out at least as strong and as safe as the best of them for the same main character.",
];
export const thanksOf = (d: Data, s: Says) => [...GUIDES.filter((g) => d.known.some((k) => k.from.some((f) => f.includes(new URL(g.url).hostname.replace("www.", ""))))), ...s.thanks];
