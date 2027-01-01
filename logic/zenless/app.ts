// Everything the app needs of Zenless Zone Zero's part: which files there are, how they become a calculator, and what the page says about itself.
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
  mode: "Shiyu Defense", real: true, off: [3, 7], copies: false,
  trust: [
    "Every team was played out second by second with our own calculator, against one boss with stuns, anomalies, parries and chain attacks. The best ideas for you are played while you wait.",
    "The boss has no weakness and no resistance. In a real stage, the right element matters a lot.",
    "The strongest team there is has the W-Engines made for its agents. Limited S-Rank agents have no Mindscapes there, A-Rank agents all six. Bangboo are missing.",
    "Compared with how real teams did in the game's two endgame modes, it names the better of two teams right 86 times out of 100.",
    "Teams around Miyabi, Promeia, Alice and Yixuan come out a little higher here than in practice, teams around Severian and Pyrois lower.",
    "Healing doesn't change a team's place, because good players parry and dodge.",
  ],
  thanks: [{ name: "zzz_calculator, for checking the formulas", url: "https://github.com/ZztIsolation/zzz_calculator" }, { name: "zsim.cc, for checking whole teams", url: "https://zsim.cc" }, { name: "波波獭, for measured attack times", url: "https://www.miyoushe.com/zzz/collection/2996079" }],
};
