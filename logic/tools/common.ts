import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { load } from "../genshin/data.ts";
import { ELEMENT, playbook, scripts, simName, type Script, type Setup } from "./build.ts";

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
export const hash = (ss: Script[]) => createHash("sha1").update(ss.map((s) => s.text).join()).digest("hex").slice(0, 16);
/** Who acts in which order, read back from a script. */
export const orderOf = (text: string) => [...text.split("let t0 = f();")[1]!.matchAll(/^  (?:if \.)?(\w+)[ .]/gm)].map((m) => m[1]!).filter((x) => x !== "while");
