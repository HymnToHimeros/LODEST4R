import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { load } from "../genshin/data.ts";
import { ELEMENT, linesFor, playbook, scripts, simName, type Script, type Setup } from "./build.ts";

export const data = load();
export const people = new Map(data.people.map((p) => [p.id, p]));
for (const p of data.people) if (p.element) ELEMENT.set(p.id, p.element);
export const ways = playbook();
/** Teams the core came up with itself. */
const own = new URL("../genshin/finds.json", import.meta.url);
export const finds: string[][] = existsSync(own) ? JSON.parse(readFileSync(own, "utf8")) : [];
/** The Traveler gets all constellations for free, so they count as complete. */
export const five = (id: string) => people.get(id)?.rarity === 5 && !id.startsWith("traveler-");
export const key = (team: string[]) => [...team].sort().join("+");
export const fromSim = new Map(data.people.map((p) => [simName(p.id), p.id]));
export const write = (team: string[], setup: Setup = {}) => scripts(team, ways, five, { rounds: 4, ...setup });
/** The same way of playing always gets the same key, so that nothing is played twice. The word in front changes when teams are played in another way. */
export const hash = (ss: Script[]) => createHash("sha1").update("again" + ss.map((s) => s.text + Object.keys(s.gear).map((id) => JSON.stringify(linesFor(id, Object.keys(s.gear), ways).map((w) => [w.arms, w.also]))).join()).join()).digest("hex").slice(0, 16);
/** The best fight of every team in a results file. What suits a team is found by trying, and that can miss something, so every team is played twice and the better fight counts. */
export function bests<T extends { key: string; dps?: number }>(file: string): T[] {
  const best = new Map<string, T>();
  for (const l of readFileSync(file, "utf8").split("\n")) if (l) { const r = JSON.parse(l) as T; if ((r.dps ?? 0) > (best.get(r.key)?.dps ?? -1)) best.set(r.key, r); }
  return [...best.values()];
}
/** Who acts in which order, read back from a script. */
export const orderOf = (text: string) => [...text.split("let t0 = f();")[1]!.matchAll(/^  (?:if \.)?(\w+)[ .]/gm)].map((m) => m[1]!).filter((x) => x !== "while");
