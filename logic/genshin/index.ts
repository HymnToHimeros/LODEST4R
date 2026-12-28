import { readFileSync, readdirSync } from "node:fs";
import { rank, type Rated } from "../core/rank.ts";
import { score, type Result } from "./score.ts";
import { member, valid, type Care, type Member } from "./team.ts";
import type { Kit } from "./types.ts";

const DIR = new URL("./kits/", import.meta.url);
export const kits: Kit[] = readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(new URL(f, DIR), "utf8")) as Kit);
export const kit = (id: string) => { const k = kits.find((x) => x.id === id); if (!k) throw new Error(`Nobody has read the kit of "${id}" yet.`); return k; };

/** One character with one build, written "raidenshogun:sword". Without a build, the first one. */
export function pick(what: string, care?: Care): Member {
  const [id, b] = what.split(":") as [string, string?], k = kit(id);
  const build = b ? k.builds.find((x) => x.id === b) : k.builds[0];
  if (!build) throw new Error(`${k.name} has no build "${b}".`);
  return member(k, build, care);
}

/** Every team of four from these characters, with every fitting mix of builds. */
export function* teams(ids: string[], care?: Care): Generator<Member[]> {
  const all = ids.map((id) => kit(id).builds.map((b) => member(kit(id), b, care)));
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) for (let c = b + 1; c < all.length; c++) for (let d = c + 1; d < all.length; d++)
    for (const A of all[a]!) for (const B of all[b]!) for (const C of all[c]!) for (const D of all[d]!) { const t = [A, B, C, D]; if (valid(t)) yield t; }
}

export const rate = (t: Member[]): Rated<{ team: Member[]; result: Result }> => { const result = score(t); return { members: t.map((m) => m.kit.id), strength: result.dps, detail: { team: t, result } }; };
export const best = (ids: string[], care?: Care) => rank([...teams(ids, care)].map(rate));
