// Everything the app needs of Silver Palace's part: which files there are, how they become a calculator, and what the page says about itself.
import { table, type Own, type Table } from "../core/own.ts";
import type { Data } from "../core/teams.ts";
import type { Says } from "../core/says.ts";
import { data, type Everything } from "./index.ts";
import { facts } from "./own.ts";

export const FILES = { kits: "kits.txt", gear: "gear.txt", base: "base.json", moves: "moves.json", names: "gear-names.json", people: "characters.json", known: "known.json", strengths: "strengths.json", learned: "learned.json", better: "better.json", reasons: "reasons.json", builds: "builds.json", own: "own.json" };
export const open = (e: Everything & { own: Record<string, Own> }): { data: Data; table: Table } => {
  const d = data(e); return { data: d, table: table(e.own, facts(), e.names, d.people.filter((p) => p.how === "heals").map((p) => p.id)) };
};
export const SAYS: Says = {
  mode: "boss fights", real: false, off: [2, 4], copies: false,
  trust: [
    "Every possible team was played out second by second with our own calculator: 40 to 100 seconds against one boss, with quick swapping, stuns, executions and the seven Resonances.",
    "The boss stands alone and has the same resistance to every element. In a real fight, groups of enemies and the right element matter.",
    "The strongest team there is has the Motives made for its characters and no extra copies of anybody.",
    "There is no list of real clears for this game that we may use. Main damage dealers come out in the order guides have them 12 times out of 14, helpers only 12 times out of 19, so trust their order least.",
    "Teams with Firtho or Feys instead of Gratia, and teams with Susan or Grimm, come out lower here than guides place them, Morgane and Gucia higher.",
    "What a team loses without healing or shields is our own rule of thumb.",
  ],
  thanks: [{ name: "hakugincalc.com, for the formula", url: "https://hakugincalc.com" }, { name: "ヨミチ, for measured damage", url: "https://www.youtube.com/watch?v=lWUVaYKGJKk" }, { name: "Silver Palace Wiki, for gear values", url: "https://silverpalacegame.wiki" }],
};
