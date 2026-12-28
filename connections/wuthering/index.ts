import type { Connection } from "../../app/core/connection";
import { plainName } from "../../app/core/state";
import type { About, Goal, Need, Owned } from "../../app/core/types";
import { file } from "./file";
import { history } from "./history";
import { HOST as GITHUB, readSchedule, SCHEDULE, type Schedule } from "./schedule";
import { BOARD, BOARD_HOST, readBoard, type Board } from "./notices";
import { waveplates } from "./waveplates";
import { HOST, open, type Entry, type List } from "./tables";

interface Amount { key: number; value: number }
export interface ResonatorCosts {
  /** By stage, the first one is "1". */
  ascensions: Record<string, Amount[]>;
  skill_trees: Record<string, { skill?: { name?: string; type?: string | null; consume?: Record<string, Amount[]> | null } | null }>;
}
/** The first one is "0". */
export interface WeaponCosts { ascensions: Record<string, Amount[]> }
/** The highest level before each ascension. */
const STAGES = [20, 40, 50, 60, 70, 80];

type Cost = Map<number, number>;
const add = (sum: Cost, more: Amount[] = []) => { for (const { key, value } of more) if (value > 0) sum.set(key, (sum.get(key) ?? 0) + value); };
/** Somebody standing right at a stage's highest level is counted as not past it yet. */
const past = (from: number, to: number) => STAGES.flatMap((top, i) => (from <= top && top < to ? [i] : []));

export function resonatorNeeds(c: ResonatorCosts, goal: Goal, now: Pick<Owned, "level" | "skills">): Cost {
  const sum: Cost = new Map();
  for (const i of past(now.level, goal.level)) add(sum, c.ascensions[i + 1]);
  for (const { skill } of Object.values(c.skill_trees)) {
    const steps = Object.keys(skill?.consume ?? {}).map(Number);
    // Skills that have only one level are part of what is unlocked along the way.
    if (steps.length < 2) continue;
    const from = now.skills?.find((s) => plainName(s.name) === plainName(skill!.name ?? "") || plainName(s.name) === plainName(skill!.type ?? ""))?.level ?? 1;
    for (const l of steps) if (l > from && l <= goal.skills) add(sum, skill!.consume![l]);
  }
  return sum;
}

export function weaponNeeds(c: WeaponCosts, from: number, to: number): Cost {
  const sum: Cost = new Map();
  for (const i of past(from, to)) add(sum, c.ascensions[i]);
  return sum;
}

/** The game's number for a material says what kind it is, and so where it comes from. */
function place(id: number, tag?: string): string | undefined {
  if (/^4110/.test(String(id))) return "Dropped by enemies in the world";
  if (/^4302/.test(String(id))) return "Forgery Challenge";
  return { "Resonator Ascension Material": "Boss Challenge", "Skill Upgrade Material": "Weekly Challenge", "Ascension Material": "Picked up in the world" }[tag ?? ""];
}

const costs: Connection = {
  id: "wuthering-costs",
  open: [HOST],
  everyMinutes: 1440,
  forGoals: true,
  async run({ list, pause, goals, owned, bag }) {
    if (!goals.length) return { about: { needs: [] } };
    const read = await open(list);
    const people = await read<List>("character"), weapons = await read<List>("weapon"), items = await read<List<Entry & { tag?: string[] }>>("en/item");
    const find = (all: List, name: string) => Object.keys(all).find((id) => plainName(all[id]!.en ?? "") === plainName(name));
    const have = new Map(Object.entries(bag?.things ?? {}).map(([name, n]) => [plainName(name), n]));
    const needs = new Map<number, Need>();
    const need = (cost: Cost, who: string) => {
      for (const [id, n] of cost) {
        const had = needs.get(id);
        const amount = (had?.amount ?? 0) + n;
        const from = place(id, items[id]?.tag?.[0]);
        const name = items[id]?.name ?? `Item ${id}`;
        needs.set(id, { id: String(id), name, amount, left: Math.max(0, amount - (have.get(plainName(name)) ?? 0)), ...(from && { from }), who: [...new Set([...(had?.who ?? []), who])] });
      }
    };
    for (const goal of goals) {
      const id = find(people, goal.name);
      if (!id) continue;
      const now = owned.find((o) => o.id === goal.id || plainName(o.name) === plainName(goal.name));
      await pause(400);
      need(resonatorNeeds(await read(`en/character/${id}`), goal, now ?? { level: 1 }), goal.name);
      const weapon = now?.gear && now.gear.level < goal.gear && find(weapons, now.gear.name);
      if (!weapon) continue;
      await pause(400);
      need(weaponNeeds(await read(`en/weapon/${weapon}`), now.gear!.level, goal.gear), now.gear!.name);
    }
    return { about: { needs: [...needs.values()] } };
  },
};

/** Its classes of strength, from ordinary to the strongest, and what an Echo of each costs. */
const KINDS = ["Cost 1", "Cost 3", "Cost 4", "Cost 4"];
export const readEchoes = (echoes: List<Entry & { intensity: number; group?: number[] }>, sets: List<{ name?: { en?: string } }>): NonNullable<About["album"]> => {
  return Object.values(echoes).flatMap((e) => {
    const kind = KINDS[e.intensity];
    const where = (e.group ?? []).flatMap((g) => sets[g]?.name?.en ?? []);
    return e.en && kind ? [{ name: e.en, kind, ...(where.length && { where: where.join(", ") }) }] : [];
  }).sort((a, b) => b.kind.localeCompare(a.kind) || a.name.localeCompare(b.name));
};

const echoes: Connection = {
  id: "wuthering-echoes",
  open: [HOST],
  everyMinutes: 1440,
  async run({ list }) {
    const read = await open(list);
    return { about: { album: readEchoes(await read("echo"), await read("sonata")) } };
  },
};

const calendar: Connection = {
  id: "wuthering-calendar",
  open: [GITHUB, BOARD_HOST],
  everyMinutes: 360,
  async run({ list, ask }) {
    const now = Date.now();
    const known = readSchedule(JSON.parse(await list("tide-tracker-schedule.json", SCHEDULE, 1)) as Schedule, now);
    // The game's own word counts more. Without it, the other list still helps.
    const board = await ask({ method: "GET", url: BOARD, headers: {} }).then((t) => readBoard(JSON.parse(t) as Board, now), () => []);
    const events = [...board, ...(known.events ?? []).filter((e) => !board.some((b) => plainName(b.name) === plainName(e.name)))];
    return { about: { ...known, events } };
  },
};

export default [history, file, costs, echoes, calendar, waveplates];
