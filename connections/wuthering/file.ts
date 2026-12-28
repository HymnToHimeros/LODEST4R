import type { Connection, Job, Reading } from "../../app/core/connection";
import { plainName } from "../../app/core/state";
import type { Bag, Owned } from "../../app/core/types";
import { ELEMENTS, HOST, open, WEAPONS, type Entry, type List } from "./tables";

// Two free scanners read the bag off the screen and write a file: wavescan (https://github.com/wavescan/wavescan) one for
// everything, WuWa Inventory Kamera (https://github.com/Psycho-Marcus/WuWa_Inventory_Kamera) one per kind of thing.
// Shapes read there on 28 December 2026. A file changes only what it is about, the rest of the bag stays as it was.

/** What the wavescan file calls a stat, and what the game calls it. */
const STATS: Record<string, string> = {
  HP: "HP%", ATK: "ATK%", DEF: "DEF%", HP_FLAT: "HP", ATK_FLAT: "ATK", DEF_FLAT: "DEF", EnergyRegen: "Energy Regen%", CritRate: "Crit. Rate%", CritDMG: "Crit. DMG%", HealingBonus: "Healing Bonus%",
  BasicAttackDMGBonus: "Basic Attack DMG Bonus%", HeavyAttackDMGBonus: "Heavy Attack DMG Bonus%", ResonanceSkillDMGBonus: "Resonance Skill DMG Bonus%", ResonanceLiberationDMGBonus: "Resonance Liberation DMG Bonus%",
};
const SKILLS: Record<string, string> = {
  basic: "Normal Attack", normal: "Normal Attack", skill: "Resonance Skill", resonance: "Resonance Skill", forte: "Forte Circuit", liberation: "Resonance Liberation", intro: "Intro Skill",
};

interface Scan {
  format: string;
  version: number;
  echoes: { echo: string; echoSet: string | null; cost: number; rank: number | null; level: number | null; stat: string | null; substats: { type: string; value: number }[]; equippedBy: string | null; locked?: boolean }[];
  characters?: { key: string; level: number; talents?: Record<string, number>; resonanceChain?: number; weapon?: { key: string; level: number; rank: number } }[];
  weapons?: { key: string; level: number; rank: number; equippedBy: string | null }[];
}
interface Weapon { id?: number; level: number; rank: number }
interface Resonator { level: number; chain: number; skills?: Record<string, number>; weapon?: Weapon }

/** "BellBorneGeochelone" becomes "Bell Borne Geochelone", for names the lists don't have. */
const words = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

export async function readWuthering(text: string, { list, bag }: Pick<Job, "list" | "bag">): Promise<Reading> {
  let file: unknown;
  try { file = JSON.parse(text); } catch { throw new Error("That file can't be read."); }
  const old: Bag = bag ?? { pieces: [], gear: [], things: {} };
  const read = await open(list);
  type Person = Entry & { rank: number; element: number; weapon: number };

  const people = async () => {
    const all = await read<List<Person>>("character"), weapons = await read<List<Entry & { rank: number }>>("weapon");
    const byName = <T extends Entry>(from: List<T>, key: string) => Object.values(from).find((e) => plainName(e.en ?? "") === plainName(key));
    return { all, weapons, byName };
  };
  const levels = (skills: Record<string, number> = {}) => Object.entries(skills).flatMap(([k, level]) => (SKILLS[k] ? [{ name: SKILLS[k], level }] : []));
  const gearOf = (w: { level: number; rank: number }, found: (Entry & { rank: number }) | undefined, name: string) => ({ name: found?.en ?? name, rarity: found?.rank ?? 0, level: w.level, rank: w.rank });
  const person = (id: string, p: Person | undefined, name: string) => ({ id, name: p?.en ?? name, rarity: p?.rank ?? 0, ...(p && { element: ELEMENTS[p.element], kind: WEAPONS[p.weapon] }) });

  if (isRecord(file) && file.format === "WutheringToolsScan") {
    const scan = file as unknown as Scan;
    if (scan.version !== 1) throw new Error("That file comes from a newer wavescan than LODEST4R knows. Nothing was changed.");
    const { all, weapons, byName } = await people();
    const echoes = await read<List>("echo"), sets = await read<List<{ name?: { en?: string } }>>("sonata");
    const who = (key: string | null) => (key ? { who: byName(all, key)?.en ?? words(key) } : {});
    const setName = (key: string) => Object.values(sets).find((s) => plainName(s.name?.en ?? "") === plainName(key))?.name?.en ?? words(key);
    // An Echo whose level, class or main stat the scanner couldn't make out says nothing useful, so it is left out.
    const pieces = scan.echoes.flatMap((e) => {
      if (e.level === null || e.rank === null || e.stat === null) return [];
      const [main, set] = [STATS[e.stat] ?? `${e.stat} DMG Bonus%`, e.echoSet ? setName(e.echoSet) : ""];
      return [{
        slot: `Cost ${e.cost}`, name: byName(echoes, e.echo)?.en ?? words(e.echo), set, rarity: e.rank, level: e.level, locked: e.locked ?? false, ...who(e.equippedBy),
        // The file says which main stat it is, not how big.
        main: [main.replace("%", ""), main.endsWith("%") ? "%" : ""] as [string, string],
        subs: e.substats.map((s): [string, string, number] => {
          const stat = STATS[s.type] ?? words(s.type);
          return [stat.replace("%", ""), stat.endsWith("%") ? `${s.value}%` : String(s.value), 0];
        }),
      }];
    });
    const gear = scan.weapons?.map((w) => ({ name: byName(weapons, w.key)?.en ?? words(w.key), level: w.level, rank: w.rank, ...who(w.equippedBy) }));
    const owned = (scan.characters ?? []).map((c): Owned => {
      const base = person(`name-${c.key}`, byName(all, c.key), words(c.key));
      const worn = pieces.filter((p) => "who" in p && p.who === base.name);
      return {
        ...base, level: c.level, rank: c.resonanceChain ?? 0,
        ...(c.talents && { skills: levels(c.talents) }), ...(c.weapon && { gear: gearOf(c.weapon, byName(weapons, c.weapon.key), words(c.weapon.key)) }), ...(worn.length > 0 && { pieces: worn }),
      };
    });
    const got = [...new Set(scan.echoes.map((e) => byName(echoes, e.echo)?.en ?? words(e.echo)))];
    return { about: { got, bag: { ...old, pieces, ...(gear && { gear }) }, ...(owned.length > 0 && { owned }) }, some: true };
  }

  // The other tool writes no name into its files, so each is known by its shape.
  const isWeapon = (x: unknown) => isRecord(x) && Object.values(x).every((w) => isRecord(w) && "rank" in w && "ascension" in w);
  if (Array.isArray(file) && file.length && file.every(isWeapon)) {
    const { weapons } = await people();
    const gear = (file as Record<string, Weapon>[]).flatMap((x) => Object.entries(x)).map(([id, w]) => ({ name: weapons[id]?.en ?? `Weapon ${id}`, level: w.level, rank: w.rank }));
    return { about: { bag: { ...old, gear } }, some: true };
  }
  if (Array.isArray(file) && file.some((x) => isRecord(x) && Object.values(x).some((e) => isRecord(e) && "tuneLv" in e)))
    throw new Error("This tool's Echo file leaves out what an Echo costs and who wears it. Use a file from wavescan for Echoes. Nothing was changed.");
  if (isRecord(file) && Object.keys(file).length && Object.keys(file).every((k) => /^\d+$/.test(k))) {
    if (Object.values(file).every((n) => typeof n === "number")) {
      const items = await read<List>("en/item");
      const things = Object.fromEntries(Object.entries(file as Record<string, number>).flatMap(([id, n]) => (items[id]?.name ? [[items[id].name, n]] : [])));
      if (!Object.keys(things).length) throw new Error("None of the materials in that file are known. Nothing was changed.");
      return { about: { bag: { ...old, things } }, some: true };
    }
    if (Object.values(file).every((c) => isRecord(c) && "chain" in c && "level" in c)) {
      const { all, weapons } = await people();
      const owned = Object.entries(file as unknown as Record<string, Resonator>).filter(([id, c]) => all[id] && c.level > 0).map(([id, c]): Owned => ({
        ...person(id, all[id], id), level: c.level, rank: c.chain, skills: levels(c.skills),
        ...(c.weapon?.id && { gear: gearOf(c.weapon, weapons[c.weapon.id], `Weapon ${c.weapon.id}`) }),
      }));
      if (owned.length) return { about: { owned }, some: true };
    }
  }
  throw new Error("That isn't a file from wavescan or WuWa Inventory Kamera that LODEST4R can use. Nothing was changed.");
}

export const file: Connection = { id: "wuthering-file", open: [HOST], everyMinutes: Infinity, readFile: readWuthering };
