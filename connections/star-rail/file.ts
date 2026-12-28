import type { Connection, Job, Reading } from "../../app/core/connection";
import type { Bag, BagPiece, Owned } from "../../app/core/types";
import { nameOf, pathOf } from "./words";

// The file the Fribbels optimizer reads, version 4. Reliquary Archiver and HSR Scanner both write it.

interface Stat { key: string; value: number }
interface File {
  version?: number;
  metadata?: { uid?: number | null };
  gacha?: { stellar_jade?: number };
  materials?: { id: string; name: string; count: number }[];
  light_cones?: { name: string; level: number; superimposition: number; location?: string }[];
  relics?: { name: string; slot: string; rarity: number; level: number; mainstat: string; substats?: Stat[]; location?: string; lock?: boolean }[];
  characters?: { id: string; name: string; path: string; level: number; eidolon: number; skills?: Record<string, number>; memosprite?: Record<string, number> | null }[];
}

const SKILLS: Record<string, string> = { basic: "Basic ATK", skill: "Skill", ult: "Ultimate", talent: "Talent", elation: "Elation Skill" };
const SPRITE: Record<string, string> = { skill: "Memosprite Skill", talent: "Memosprite Talent" };
/** What the wallet keeps, by the game's own item numbers. */
const PASSES: Record<string, string> = { 101: "pass", 102: "special-pass" };

/** Every main stat is a share, except on the first two pieces and for speed. */
const mainOf = (slot: string, name: string): [string, string] => [name, slot === "Head" || slot === "Hands" || name === "SPD" ? "" : "%"];
const subOf = ({ key, value }: Stat): [string, string, number] => [key.replace(/_$/, ""), key.endsWith("_") ? `${value.toFixed(1)}%` : String(Math.round(value * 10) / 10), 0];
const levels = (names: Record<string, string>, from: Record<string, number | null> | null | undefined) =>
  Object.entries(names).flatMap(([k, name]) => (typeof from?.[k] === "number" ? [{ name, level: from[k] }] : []));

export function readRelicFile(text: string, job?: Pick<Job, "uid">): Reading {
  let f: File;
  try { f = JSON.parse(text) as File; } catch { throw new Error("That file can't be read."); }
  if (!Array.isArray(f?.relics) || !Array.isArray(f.characters)) throw new Error("That isn't a file from Reliquary Archiver or HSR Scanner.");
  if (f.version !== undefined && f.version < 4) throw new Error("That file is in an older form. Make a new one with the tool's latest version.");
  if (job?.uid && f.metadata?.uid && String(f.metadata.uid) !== job.uid) throw new Error(`That belongs to the account with UID ${f.metadata.uid}, not to this one. Nothing was changed.`);
  const people = new Map(f.characters.map((c) => [String(c.id), nameOf(c.id, c.name, pathOf(c.path))]));
  const who = (x: { location?: string }) => (x.location ? { who: people.get(String(x.location)) ?? "Someone" } : {});
  const bag: Bag = {
    pieces: f.relics.map((r): BagPiece => ({
      slot: r.slot, name: r.name, set: r.name, rarity: r.rarity, level: r.level, locked: r.lock ?? false, ...who(r), main: mainOf(r.slot, r.mainstat), subs: (r.substats ?? []).map(subOf),
    })),
    gear: (f.light_cones ?? []).map((l) => ({ name: l.name, level: l.level, rank: l.superimposition, ...who(l) })),
    things: Object.fromEntries((f.materials ?? []).map((m) => [m.name, m.count])),
  };
  const owned = f.characters.map((c): Owned => {
    const name = people.get(String(c.id))!;
    const gear = bag.gear.find((g) => g.who === name);
    const pieces = bag.pieces.filter((p) => p.who === name);
    return {
      // The file doesn't say how rare someone is. A zero leaves what is already known.
      id: String(c.id), name, rarity: 0, level: c.level, rank: c.eidolon, kind: pathOf(c.path), skills: [...levels(SKILLS, c.skills), ...levels(SPRITE, c.memosprite)],
      ...(gear && { gear: { name: gear.name, rarity: 0, level: gear.level, rank: gear.rank } }),
      ...(pieces.length > 0 && { pieces }),
    };
  });
  const wallet: Record<string, number> = {};
  if (typeof f.gacha?.stellar_jade === "number") wallet.jade = f.gacha.stellar_jade;
  for (const m of f.materials ?? []) if (PASSES[m.id]) wallet[PASSES[m.id]!] = m.count;
  return { about: { bag, ...(owned.length > 0 && { owned }) }, some: true, wallet };
}

const file: Connection = { id: "star-rail-file", everyMinutes: Infinity, readFile: readRelicFile };
export default file;
