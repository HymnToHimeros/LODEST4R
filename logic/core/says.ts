// What the team page says about itself, the same for every game where it is the same.
import { reach, type Data } from "./teams.ts";

export interface Says {
  /** What was fought out. */ mode: string;
  /** How far apart results lie was measured from real results of this game. */ real: boolean;
  /** How many points the estimate for own gear is off, next to fights really played with it: half of the teams less than this, nine of ten less than that (tools/own-check.ts). */ off: [half: number, nine: number];
  /** Extra copies of a character count. */ copies: boolean;
  /** How far to trust it, one thing at a time. */ trust: string[];
  /** Whose work it stands on. */ thanks: { name: string; url: string }[];
}
/** Where the known teams come from, in every game. */
const GUIDES = [{ name: "Prydwen Institute, for known teams", url: "https://www.prydwen.gg" }, { name: "KeqingMains, for known teams", url: "https://keqingmains.com" }];

export const trustOf = (d: Data, s: Says): string[] => [
  `All numbers here are estimates. 100% is the strongest team the game has, with everybody well built. Results lie closer together than damage: half the damage still gives about ${Math.round(reach(d, 0.5) * 100)}% (${s.real ? "estimated from real results" : "a rule of thumb"}).`,
  `For every character we tried out what each weapon, set, main stat, good roll and level does for their strongest teams. Your own are looked up in that table. We played teams with gear drawn by chance to check it: half of them came out within ${s.off[0]} points of what the table says, nine out of ten within ${s.off[1]}.`,
  ...(s.copies ? [] : ["Extra copies of a character aren't counted yet."]),
  ...s.trust,
  "The guides' teams are the base. A team of our own only appears if it comes out at least as strong and as safe as the best of them for the same main character.",
];
export const thanksOf = (d: Data, s: Says) => [...GUIDES.filter((g) => d.known.some((k) => k.from.some((f) => f.includes(new URL(g.url).hostname.replace("www.", ""))))), ...s.thanks];
