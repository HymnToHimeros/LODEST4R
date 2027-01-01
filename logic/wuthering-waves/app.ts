// Everything the app needs of Wuthering Waves's part: which files there are, how they become a calculator, and what the page says about itself.
import { table, type Own, type Table } from "../core/own.ts";
import type { Data } from "../core/teams.ts";
import type { Says } from "../core/says.ts";
import { data, type Everything } from "./index.ts";
import { facts } from "./own.ts";

export const FILES = { kits: "kits.txt", gear: "gear.txt", base: "base.json", moves: "moves.json", seconds: "seconds.json", names: "gear-names.json", people: "characters.json", known: "known.json", strengths: "strengths.json", learned: "learned.json", better: "better.json", reasons: "reasons.json", builds: "builds.json", own: "own.json" };
export const open = (e: Everything & { own: Record<string, Own> }): { data: Data; table: Table } => {
  const d = data(e); return { data: d, table: table(e.own, facts(e), e.names, d.people.filter((p) => p.how === "heals").map((p) => p.id)) };
};
export const SAYS: Says = {
  mode: "the Tower of Adversity", real: false, off: [3, 9], copies: false,
  trust: [
    "Every team was played out second by second with our own calculator: two minutes against one boss, taking turns with Intro and Outro. The best ideas for you are played while you wait.",
    "The boss takes 20% less from every element. In a real stage, the right element matters more.",
    "The strongest team there is has the weapons made for its Resonators. Limited 5-star Resonators have no extra copies there, 4-star ones and Rover all six.",
    "There is no list of real clears for this game that we may use. By the guides it names the better of two teams right 8 times out of 10, by the simulator I.R.I.S. 9 times out of 10.",
    "Teams with Jiyan, Jinhsi, Phoebe or Camellya come out a little higher here than in that simulator, and teams with Changli as a helper lower.",
    "What a team loses without healing or shields is our own rule of thumb.",
  ],
  thanks: [{ name: "I.R.I.S., for measured attack times", url: "https://iriscalcs.moe" }, { name: "The fan wiki, for what negative statuses do", url: "https://wutheringwaves.fandom.com" }],
};
