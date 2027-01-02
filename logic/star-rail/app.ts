// Everything the app needs of Star Rail's part: which files there are, how they become a calculator, and what the page says about itself.
import { table, type Own, type Table } from "../core/own.ts";
import type { Data } from "../core/teams.ts";
import type { Says } from "../core/says.ts";
import { data, type Everything } from "./index.ts";
import { facts } from "./own.ts";

export const FILES = { kits: "kits.txt", gear: "gear.txt", base: "base.json", cones: "cones.json", names: "gear-names.json", people: "characters.json", known: "known.json", strengths: "strengths.json", learned: "learned.json", better: "better.json", reasons: "reasons.json", builds: "builds.json", own: "own.json" };
export const open = (e: Everything & { own: Record<string, Own> }): { data: Data; table: Table } => {
  const d = data(e); return { data: d, table: table(e.own, facts(), e.names, d.people.filter((p) => p.how === "heals").map((p) => p.id)) };
};
export const SAYS: Says = {
  mode: "Memory of Chaos", real: true, off: [5, 13], copies: false,
  trust: [
    "Every team was played out turn by turn with our own calculator, half against one enemy and half against three. The best ideas for you are played while you wait.",
    "The enemies are weak to everything the team deals. In a real stage, a team without the right element is worse than shown here.",
    "The strongest team there is has the Light Cones made for its characters, and nobody in it has Eidolons, except that 4-star characters have all six.",
    "Compared with how real teams did in the game's four endgame modes, it names the better of two teams right 89 times out of 100. The modes agree with each other about as often.",
    "Teams of Saber, Ashveil and Acheron come out lower here than in practice when they aren't the best one, and so do teams with the Remembrance Trailblazer.",
    "What a team loses without healing or shields is our own rule of thumb.",
  ],
  thanks: [{ name: "hsr-optimizer, for formulas and base values", url: "https://github.com/fribbels/hsr-optimizer" }],
};
