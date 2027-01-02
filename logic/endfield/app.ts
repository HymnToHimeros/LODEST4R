// Everything the app needs of Endfield's part: which files there are, how they become a calculator, and what the page says about itself.
import { table, type Own, type Table } from "../core/own.ts";
import type { Data } from "../core/teams.ts";
import type { Says } from "../core/says.ts";
import { data, type Everything } from "./index.ts";
import { facts } from "./own.ts";

export const FILES = { kits: "kits.txt", gear: "gear.txt", base: "base.json", names: "gear-names.json", people: "characters.json", known: "known.json", strengths: "strengths.json", learned: "learned.json", better: "better.json", reasons: "reasons.json", builds: "builds.json", own: "own.json" };
export const open = (e: Everything & { own: Record<string, Own> }): { data: Data; table: Table } => {
  const d = data(e); return { data: d, table: table(e.own, facts(e), e.names, d.people.filter((p) => p.how === "heals").map((p) => p.id)) };
};
export const SAYS: Says = {
  mode: "boss fights", real: false, off: [3, 9], copies: false,
  trust: [
    "Every team was played out second by second with our own calculator: about two minutes against one boss, with all four fighting at once. The best ideas for you are played while you wait.",
    "The boss has no resistance to any element. In a real fight, the right element matters.",
    "The strongest team there is has the weapons made for its operators, skills at rank 12 and fully improved gear. How far your own pieces are improved isn't counted yet.",
    "There is no list of real clears for this game that we may use. Of any two operators it puts the one guides rate better first 8 times out of 10.",
    "Teams from older guides come out lower here than the guides place them, because newer operators are simply stronger partners. Yvonne and Da Pan come out higher than guides rate them, Rossi, Laevatain and the Endministrator lower.",
    "What a team loses without healing or shields is our own rule of thumb.",
  ],
  thanks: [{ name: "Endfield Talos Wiki, for the game's numbers", url: "https://endfield.wiki.gg" }, { name: "Andre's Bench, for measured weapons and gear", url: "https://andresbench.moe" }, { name: "endfield.pages.dev, for attack times", url: "https://endfield.pages.dev" }],
};
