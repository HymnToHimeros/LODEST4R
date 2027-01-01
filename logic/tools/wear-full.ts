// What the tools for Genshin's own gear have in common (own-full.ts measures it, own-full-check.ts checks it): the strongest teams with their timing, and a script in which one person wears something else.
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { bests, key, orderOf, people, write } from "./common.ts";
import { insert, many, type Played, type Rolls } from "./play.ts";
import { ALIVE } from "../genshin/index.ts";
import { simName, stat } from "./build.ts";
import { suited, wear } from "./suit.ts";

/** Counted with one copy: five stars, and what only comes from wishes or the battle pass. Same list as in gear.ts. */
const ONCE = new Set(["serpentspine", "deathmatch", "wolffang", "theblacksword", "solarpearl", "theviridescenthunt", "sacrificialjade", "scionoftheblazingsun", "talkingstick", "balladofthefjords", "jadevista", "frostbreath", "clashofkings", "hereticsmoltenblade", "forgedbythegoldenmelody", "thealleyflash", "thewidsith"]), GIVEN = new Set(["exaiphanesblade"]);
export type Weapon = [id: string, kind: string, stars: number];
export const arms = (file: string) => { const weapons = JSON.parse(readFileSync(file, "utf8")) as Weapon[], stars = new Map(weapons.map((w) => [w[0], w[2]])); return { weapons, stars, once: (w: string) => ONCE.has(w) || (stars.get(w) === 5 && !GIVEN.has(w)) }; };

export type Row = Played & { team: string[]; key: string; order: string[] };
/** Every team that was played, strongest first. */
export function strongest(file: string): Row[] {
  const best = new Map<string, Row>(); for (const r of bests<Row>(file)) if (r.dps) best.set(key(r.team), r);
  const value = (r: Row) => valueOf(r); return [...best.values()].sort((a, b) => value(b) - value(a));
}
export const valueOf = (r: Row) => r.dps * ALIVE[Math.min(2, r.team.reduce((a, id) => a + (people.get(id)!.stays ?? 0), 0))]!;

/** The results file keeps the gear of a team and not its timing, so that is worked out once more. What was worked out is kept beside that file. */
export async function timedOf(gcsim: string, from: string, rows: Row[], once: (w: string) => boolean): Promise<Map<Row, Played>> {
  const file = from.replace(/[^/]*$/, "own-timed.jsonl"), had = new Map<string, Played>(); if (existsSync(file)) for (const l of readFileSync(file, "utf8").split("\n")) if (l) { const [k, p] = JSON.parse(l) as [string, Played]; had.set(k, p); }
  const all = await many(rows, async (r) => {
    const id = `${r.key}|${r.order.join()}|${JSON.stringify(r.gear)}`, kept = had.get(id); if (kept) return [r, kept] as const;
    const s = write(r.team).find((x) => x.carry === r.carry); if (!s) return undefined;
    const text = [s.text, ...s.orders].find((t) => orderOf(t).join() === r.order.join()) ?? s.text, p = await suited(gcsim, wear({ ...s, text }, r.gear, once), r.rolls, 12, [2]); appendFileSync(file, JSON.stringify([id, p]) + "\n"); return [r, p] as const;
  });
  return new Map(all.filter((x) => x !== undefined));
}

/** What somebody wears, as it stands in the script. */
export interface Worn { weapon: string; refine: number; set: string; count: number; main: string[]; rolls: Rolls; level: [number, number]; arm: [number, number]; talents: [number, number, number] }
/** Levels that are tried, of a character and of a weapon: this one, and how far it is ascended. */
export const LEVELS = [[90, 90], [80, 90], [60, 70], [30, 40]] as [number, number][];
/** Two rolls of everything come with the standard build. Without them: */
export const BARE: Rolls = Object.fromEntries(["atk%", "hp%", "def%", "em", "er", "cr", "cd"].map((k) => [k, -2]));
export function standard(r: Played, id: string): Worn {
  const n = simName(id), g = r.gear[id]!;
  return { weapon: g.weapon, refine: Number(new RegExp(`${n} add weapon="[^"]*" refine=(\\d)`).exec(r.script)![1]), set: g.set, count: 4, main: g.main, rolls: r.rolls[n]!, level: LEVELS[0]!, arm: LEVELS[0]!, talents: [9, 9, 9] };
}
/** The script of a team in which some of them wear something else. */
export function dressed(r: Played, others: Record<string, Worn>): string {
  let text = r.script; const rolls = { ...r.rolls };
  for (const [id, w] of Object.entries(others)) {
    const n = simName(id); rolls[n] = w.rolls;
    text = text.replace(new RegExp(`(^|\\n)${n} char [^\\n]*`), (x) => x.replace(/lvl=\d+\/\d+/, `lvl=${w.level.join("/")}`).replace(/talent=[\d,]+/, `talent=${w.talents.join(",")}`))
      .replace(new RegExp(`${n} add weapon="[^"]*" refine=\\d lvl=\\d+/\\d+`), `${n} add weapon="${w.weapon}" refine=${w.refine} lvl=${w.arm.join("/")}`)
      .replace(new RegExp(`\\n${n} add set="[^"]*" count=4;`), w.count ? `\n${n} add set="${w.set}" count=${w.count};` : "")
      .replace(new RegExp(`((?:^|\\n)${n} add stats hp=4780 atk=311)[^;\\n]*`), `$1 ${w.main.filter(Boolean).map(stat).join(" ")}`);
  }
  return insert(text, rolls);
}
