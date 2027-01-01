// Made-up accounts, written the way the app knows real ones. For trying the team builder out, for its tests, and for the sample answers of the design.
import { disk } from "../core/disk.ts";
import type { Mine, Spare, Table } from "../core/own.ts";
import type { Says } from "../core/says.ts";
import type { Data, Person } from "../core/teams.ts";

let seed = 7;
/** The same number always gives the same accounts. */
export const reseed = (n: number) => { seed = n; };
export const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
export const pick = <T,>(l: T[]): T => l[Math.floor(rnd() * l.length)]!;
const r1 = (x: number) => Math.round(x * 10) / 10, cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
interface Look { slots: [string, string[]][]; subs: [string, string, number][]; skills: [string, number][]; levels: [number, number]; piece: number }
/** What the games write on gear. An @ stands for the element of whoever wears it. */
const LOOK: Record<string, Look> = {
  genshin: { slots: [["Flower of Life", ["HP 4780"]], ["Plume of Death", ["ATK 311"]], ["Sands of Eon", ["ATK 46.6%", "HP 46.6%", "Energy Recharge 51.8%", "Elemental Mastery 187", "DEF 58.3%"]], ["Goblet of Eonothem", ["@ DMG Bonus 46.6%", "ATK 46.6%", "HP 46.6%"]], ["Circlet of Logos", ["CRIT Rate 31.1%", "CRIT DMG 62.2%", "ATK 46.6%", "Healing Bonus 35.9%"]]],
    subs: [["CRIT Rate", "%", 3.3], ["CRIT DMG", "%", 6.6], ["ATK", "%", 5], ["HP", "%", 5], ["DEF", "%", 6.2], ["Elemental Mastery", "", 20], ["Energy Recharge", "%", 5.5], ["ATK", "", 17], ["HP", "", 254], ["DEF", "", 20]], skills: [["Normal Attack: Sample", 10], ["Sample Skill", 13], ["Sample Burst", 13]], levels: [90, 90], piece: 20 },
  "star-rail": { slots: [["Head", ["HP 705"]], ["Hands", ["ATK 352"]], ["Body", ["CRIT Rate 32.4%", "CRIT DMG 64.8%", "ATK 43.2%", "Outgoing Healing Boost 34.5%"]], ["Feet", ["SPD 25", "ATK 43.2%"]], ["Planar Sphere", ["@ DMG Boost 38.8%", "ATK 43.2%", "HP 43.2%"]], ["Link Rope", ["ATK 43.2%", "Energy Regeneration Rate 19.4%", "Break Effect 64.8%"]]],
    subs: [["CRIT Rate", "%", 2.9], ["CRIT DMG", "%", 5.8], ["ATK", "%", 3.9], ["HP", "%", 3.9], ["DEF", "%", 4.9], ["SPD", "", 2.3], ["Break Effect", "%", 5.8], ["Effect RES", "%", 3.9], ["ATK", "", 19], ["HP", "", 38]], skills: [["Basic ATK", 6], ["Skill", 10], ["Ultimate", 10], ["Talent", 10]], levels: [80, 80], piece: 15 },
  zenless: { slots: [["Slot 1", ["HP 2200"]], ["Slot 2", ["ATK 316"]], ["Slot 3", ["DEF 184"]], ["Slot 4", ["CRIT Rate 24%", "CRIT DMG 48%", "Anomaly Proficiency 92", "ATK 30%"]], ["Slot 5", ["@ DMG Bonus 30%", "PEN Ratio 24%", "ATK 30%"]], ["Slot 6", ["ATK 30%", "Anomaly Mastery 30%", "Impact 18%", "Energy Regen 60%"]]],
    subs: [["CRIT Rate", "%", 2.4], ["CRIT DMG", "%", 4.8], ["ATK", "%", 3], ["HP", "%", 3], ["Anomaly Proficiency", "", 9], ["PEN", "", 9], ["ATK", "", 19], ["DEF", "%", 4.8]], skills: [["Basic Attack", 12], ["Dodge", 12], ["Assist", 12], ["Special Attack", 12], ["Chain Attack", 12], ["Core Skill", 7]], levels: [60, 60], piece: 15 },
  "wuthering-waves": { slots: [["Cost 4", ["Crit. Rate 22%", "Crit. DMG 44%"]], ["Cost 3", ["@ DMG Bonus 30%", "ATK 30%"]], ["Cost 3", ["@ DMG Bonus 30%", "Energy Regen 32%"]], ["Cost 1", ["ATK 18%"]], ["Cost 1", ["ATK 18%"]]],
    subs: [["Crit. Rate", "%", 8.1], ["Crit. DMG", "%", 16.2], ["ATK", "%", 8.6], ["Energy Regen", "%", 9.2], ["Basic Attack DMG Bonus", "%", 8.6], ["Resonance Skill DMG Bonus", "%", 8.6], ["HP", "", 400], ["DEF", "", 50]], skills: [["Normal Attack", 10], ["Resonance Skill", 10], ["Forte Circuit", 10], ["Resonance Liberation", 10], ["Intro Skill", 10]], levels: [90, 90], piece: 25 },
  endfield: { slots: [], subs: [], skills: [["Basic Attack", 12], ["Battle Skill", 12], ["Combo Skill", 12], ["Ultimate", 12]], levels: [90, 90], piece: 0 },
  "silver-palace": { slots: [], subs: [], skills: [["Basic", 10], ["Skill", 10]], levels: [80, 80], piece: 0 },
};

export interface Ready { data: Data; table: Table; says: Says }
/** A game the way the app opens it, from the files here. */
export async function open(game: string): Promise<Ready> {
  const app = await import(`../${game}/app.ts`) as { FILES: Record<string, string>; SAYS: Says; open(files: Record<string, unknown>): { data: Data; table: Table } };
  return { ...app.open(disk(new URL(`../${game}/x`, import.meta.url).href, app.FILES)), says: app.SAYS };
}

/** Somebody with a level, a weapon and gear. `good` says how well raised they are, from 0 to 1. */
export function somebody(game: string, { table: t }: Ready, p: Person, good: number, shelf: { name: string; set: string }[] = []): Mine {
  const l = LOOK[game]!, own = t.own[`${p.id}/lead`] ?? t.own[p.id], name = (x?: string) => (x ? t.names[x] ?? x : ""), up = (top: number) => Math.max(1, Math.round((top * (0.3 + 0.7 * Math.min(1, good * 1.25))) / 10) * 10);
  const weapon = own && pick(Object.keys(own.weapons)), set = own && pick(Object.keys(own.sets)), extra = own?.extra && pick(Object.keys(own.extra)), level = Math.round(l.piece * (0.2 + 0.8 * good));
  const piece = ([slot, mains]: Look["slots"][number], i: number) => {
    const m = pick(mains).replace("@", cap(p.element ?? "x")), at = m.lastIndexOf(" "), s = name(extra && i >= 4 ? extra : set);
    const subs = [...l.subs].sort(() => rnd() - 0.5).slice(0, 4).map(([n, unit, one]): [string, string, number] => { const rolls = 1 + Math.floor(rnd() * (1 + good * 2)); return [n, `${r1(one * rolls)}${unit}`, rolls - 1]; });
    return { slot, name: s, set: s, rarity: 5, level, main: [m.slice(0, at), m.slice(at + 1)] as [string, string], subs };
  };
  return {
    id: p.id, name: p.name, rarity: p.rarity ?? 5, level: up(l.levels[0]), rank: p.rarity === 4 ? Math.floor(rnd() * 7) : rnd() < 0.2 ? 1 : 0, ...(p.element ? { element: cap(p.element) } : {}),
    skills: l.skills.map(([n, top]) => ({ name: n, level: Math.max(1, Math.round(top * (0.1 + 0.8 * good))) })), ...(weapon ? { gear: { name: name(weapon), rarity: 5, level: up(l.levels[1]), rank: 1 + Math.floor(rnd() * 5) } } : {}),
    pieces: l.slots.length ? l.slots.map(piece) : shelf.length ? [0, 1, 2, 3].map((i) => ({ slot: `${i}`, ...pick(shelf), rarity: 5, level: 0, main: ["", ""] as [string, string], subs: [] })) : [],
  };
}

/** An account with so many characters, drawn by chance and raised about so well. */
export function account(game: string, g: Ready, many: number, good = 0.7): { people: Mine[]; weapons: Spare[] } {
  const who = g.data.people.filter((p) => !p.unreleased).sort(() => rnd() - 0.5).slice(0, many);
  // Where a piece of gear gives its stats by its own name, everybody gets some from the shelf.
  const shelf = Object.entries(g.table.names).filter(([id]) => (g.table.facts.gives?.(id) ?? []).length).map(([, name]) => ({ name, set: "" }));
  return { people: who.map((p) => somebody(game, g, p, Math.min(1, Math.max(0, good + (rnd() - 0.5) * 0.7)), shelf)), weapons: [] };
}
