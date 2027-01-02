// Everything the app needs of Genshin's part: which files there are and what the page says about itself. Its fights are played by a separate program beforehand, so there is no calculator in it.
import { table, type Own, type Table } from "../core/own.ts";
import type { Data } from "../core/teams.ts";
import type { Says } from "../core/says.ts";
import { data, type Everything } from "./index.ts";
import { facts } from "./own.ts";

export const FILES = { names: "gear.json", people: "characters.json", known: "known.json", strengths: "strengths.json", steps: "steps.json", learned: "learned.json", better: "better.json", reasons: "reasons.json", own: "own.json" };
export const open = (e: Everything & { names: Record<string, string>; own: Record<string, Own> }): { data: Data; table: Table } => {
  const d = data(e); return { data: d, table: table(e.own, facts(), e.names, d.people.filter((p) => p.how === "heals").map((p) => p.id)) };
};
export const SAYS: Says = {
  mode: "the Spiral Abyss", real: false, off: [5, 15], copies: true,
  trust: [
    "Known teams and our own finds were fought out in full. Our ideas for you are made for exactly your characters, and their strength is what the core expects from the teams it learned from.",
    "There is one enemy that stands still, level 100, 10% resistance. Groups of enemies favour other teams.",
    "The strongest team there is has 4-star weapons, talents at 9 and good artifacts. With the weapons made for your characters you can go beyond it.",
    "Guides compare some teams with each other. Of those they call good, 9 out of 10 come out good here.",
    "Anastasya, Danica, Kachina, Lohen, Mitya, Nefer, Valeriy and Vesna fight with a version we wrote from their kits. Their timings are our estimates, and apart from Kachina and Valeriy their constellations count as if they added nothing.",
    "What a team loses without healing or shields is our own rule of thumb.",
  ],
  thanks: [{ name: "gcsim, for playing out the fights", url: "https://gcsim.app" }],
};
