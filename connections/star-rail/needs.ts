import type { Connection } from "../../app/core/connection";
import { plainName } from "../../app/core/state";
import type { Bag, Goal, Need, Owned } from "../../app/core/types";
import { nameOf, pathOf, traceOf } from "./words";

// What goals cost. HoYoLAB has no such calculator for this game, so the prices come from Nanoka,
// a fan website with the game's own numbers. Only the version that is live is read, never a test version.

const NANOKA = "https://static.nanoka.cc";

interface Cost { item_id: number; item_num: number }
interface Point { point_id: number; material_list?: Cost[] }
export interface CharacterFile { stats: Record<string, { cost?: Cost[] }>; skill_trees: Record<string, Record<string, Point>> }
export interface ConeFile { stats: { max_level: number; promotion_cost_list?: Cost[] }[] }

/** The steps at level 20, 30 and so on that lie between two levels. Someone standing right on one counts as not past it. */
const steps = (now: number, to: number) => [0, 1, 2, 3, 4, 5].filter((n) => now <= 20 + n * 10 && to > 20 + n * 10);

export function costOf(goal: Goal, who: Owned | undefined, c: CharacterFile, cone?: ConeFile): Cost[] {
  const out = steps(who?.level ?? 1, goal.level).flatMap((n) => c.stats[n]?.cost ?? []);
  for (const levels of Object.values(c.skill_trees)) {
    const first = Object.values(levels)[0];
    const trace = first && traceOf(first.point_id);
    if (!trace) continue;
    const [name, max] = trace;
    const now = who?.skills?.find((s) => s.name === name)?.level ?? 1;
    for (let n = now + 1; n <= Math.min(goal.skills, max); n++) out.push(...(levels[n]?.material_list ?? []));
  }
  if (cone && who?.gear) for (const n of steps(who.gear.level, goal.gear)) out.push(...(cone.stats[n]?.promotion_cost_list ?? []));
  return out;
}

/**
 * About how much Trailblaze Power one of these costs at the highest difficulty, from the Honkai: Star Rail Wiki, read on 28 December 2026:
 * 24,000 Credits or 45,000 EXP for 10 Power, and 5 or 6 pieces from a Stagnant Shadow for 30.
 * Trace materials: players counted 600 runs in October 2023. 10 Power give as much as 5.75 of the lowest kind, with three making one of the next.
 * Echo of War isn't counted, because it only pays three times a week.
 */
export function powerFor(id: number): number | undefined {
  if (id === 2) return 10 / 24_000;
  if (id === 213) return (10 * 20_000) / 45_000;
  // The last digit is the kind, 1 to 3.
  if (id > 110_110 && id < 110_400) return (3 ** ((id % 10) - 1) * 10) / 5.75;
  return id > 110_400 && id < 110_500 ? 30 / 5.5 : undefined;
}

/** Adds everything up, and takes off what is in the bag. */
export function sumUp(parts: { who: string; costs: Cost[] }[], names: Record<string, { item_name: string }>, bag?: Bag): Need[] {
  const all = new Map<number, { amount: number; who: Set<string> }>();
  for (const { who, costs } of parts) for (const c of costs) {
    const x = all.get(c.item_id) ?? { amount: 0, who: new Set<string>() };
    x.amount += c.item_num;
    x.who.add(who);
    all.set(c.item_id, x);
  }
  // A file without materials says nothing about them.
  const things = bag && Object.keys(bag.things).length ? bag.things : {};
  return [...all].map(([id, { amount, who }]) => {
    const name = names[id]?.item_name ?? `Item ${id}`;
    const each = powerFor(id);
    return { id: String(id), name, amount, left: Math.max(0, amount - (things[name] ?? 0)), ...(each && { each }), who: [...who] };
  });
}

type List = Record<string, { en: string; baseType: string }>;

const needs: Connection = {
  id: "star-rail-needs",
  open: ["static.nanoka.cc"],
  everyMinutes: 360,
  forGoals: true,
  async run({ ask, pause, goals, owned, bag }) {
    if (!goals.length) return { about: { needs: [] } };
    const read = async <T,>(path: string) => {
      await pause(300);
      return JSON.parse(await ask({ method: "GET", url: `${NANOKA}/${path}`, headers: {} })) as T;
    };
    const version = (await read<{ hsr?: { live?: string } }>("manifest.json")).hsr?.live;
    if (!version || !/^[\w.-]+$/.test(version)) throw new Error("Nanoka doesn't say which version of the game is live.");
    const files = `hsr/${version}`;
    const people = Object.entries(await read<List>(`${files}/character.json`));
    const cones = Object.entries(await read<List>(`${files}/lightcone.json`));
    const parts: { who: string; costs: Cost[] }[] = [];
    for (const g of goals) {
      const id = people.find(([id]) => id === g.id)?.[0] ?? people.find(([id, p]) => plainName(nameOf(id, p.en, pathOf(p.baseType))) === plainName(g.name))?.[0];
      if (!id) continue;
      const who = owned.find((o) => o.id === g.id) ?? owned.find((o) => plainName(o.name) === plainName(g.name));
      const cone = who?.gear && cones.find(([, l]) => plainName(l.en) === plainName(who.gear!.name))?.[0];
      parts.push({ who: g.name, costs: costOf(g, who, await read<CharacterFile>(`${files}/en/character/${id}.json`), cone ? await read<ConeFile>(`${files}/en/lightcone/${cone}.json`) : undefined) });
    }
    return { about: { needs: sumUp(parts, await read<Record<string, { item_name: string }>>(`${files}/en/item.json`), bag) } };
  },
};

export default needs;
