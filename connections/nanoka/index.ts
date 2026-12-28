import type { Connection } from "../../app/core/connection";
import { plainName } from "../../app/core/state";
import type { About, Goal, Need, Owned } from "../../app/core/types";
import { freeLevels } from "../names/zenless";

// Nanoka publishes the game's own tables, one folder per version. Only the version that is live is ever read, never the test version.
// What an upgrade costs is worked out here from those tables. Nothing of theirs is kept in LODEST4R.

const DATA = "https://static.nanoka.cc";

type Cost = Record<string, number>;
export interface AgentCosts {
  /** What it takes to get past each stage's highest level. */
  level: Record<string, { level_max: number; materials?: Cost }>;
  /** EXP to the next level, from level 1 on. */
  level_exp: number[];
  skill: Record<string, { material?: Record<string, Cost> }>;
  passive: { materials?: Record<string, Cost> };
}
export interface EngineCosts {
  level: Record<string, { exp: number }>;
  /** One group per stage: "10:12000,101012:4|10:28000,101022:12". */
  materials: string;
}

const SKILLS: Record<string, string> = { basic: "Basic Attack", dodge: "Dodge", assist: "Assist", special: "Special Attack", chain: "Chain Attack" };
/** The biggest logs, worth 3,000 EXP each. */
const AGENT_LOG = "300003", ENGINE_MODULE = "301003", LOG_EXP = 3000;
/** A stage of a W-Engine ends every ten levels. */
const ENGINE_STAGE = 10;

const add = (sum: Cost, more: Cost = {}) => { for (const [id, n] of Object.entries(more)) sum[id] = (sum[id] ?? 0) + n; };
const between = (table: Record<string, Cost> | undefined, from: number, to: number, sum: Cost) => { for (let l = from; l < to; l++) add(sum, table?.[l]); };

/** Everything an Agent still takes. Somebody standing right at a stage's highest level is counted as not past it yet. */
export function agentNeeds(c: AgentCosts, goal: Goal, now: Pick<Owned, "level" | "rank" | "skills">): Cost {
  const sum: Cost = {};
  for (const s of Object.values(c.level)) if (now.level <= s.level_max && s.level_max < goal.level) add(sum, s.materials);
  const exp = c.level_exp.slice(now.level - 1, Math.max(now.level, goal.level) - 1).reduce((a, b) => a + b, 0);
  if (exp > 0) add(sum, { [AGENT_LOG]: Math.ceil(exp / LOG_EXP) });
  const level = (name: string) => now.skills?.find((s) => s.name === name)?.level ?? 1;
  for (const [key, name] of Object.entries(SKILLS)) between(c.skill[key]?.material, Math.max(1, level(name) - freeLevels(now.rank)), Math.min(12, goal.skills), sum);
  // The core skill has six steps where the others have twelve levels, so a goal of 12 means all six.
  between(c.passive.materials, level("Core Skill"), Math.floor(Math.min(12, goal.skills) / 2) + 1, sum);
  return sum;
}

export function engineNeeds(c: EngineCosts, from: number, to: number): Cost {
  const sum: Cost = {};
  c.materials.split("|").forEach((group, i) => {
    const top = (i + 1) * ENGINE_STAGE;
    if (from <= top && top < to) add(sum, Object.fromEntries(group.split(",").filter(Boolean).map((x) => x.split(":")).map(([id, n]) => [id!, Number(n)])));
  });
  let exp = 0;
  for (let l = from; l < to; l++) exp += c.level[l]?.exp ?? 0;
  if (exp > 0) add(sum, { [ENGINE_MODULE]: Math.ceil(exp / LOG_EXP) });
  return sum;
}

/** The game's number for a material says what kind it is, and so where it drops. */
function place(id: string): string | undefined {
  if (/^1105\d\d$/.test(id)) return "Expert Challenge";
  if (/^1100\d\d$/.test(id)) return "Notorious Hunt";
  if (/^(1001|1002|1010)\d\d$/.test(id) || id === AGENT_LOG || id === ENGINE_MODULE || id === "10") return "Combat Simulation";
  return undefined;
}

/**
 * About how much Battery Charge one of these costs. What one enemy card (20 Battery) gives at level 50 comes from the
 * Zenless Zone Zero Wiki, read on 28 December 2026. Three of one kind make one of the next, which is how the kinds are weighed.
 */
export function batteryFor(id: string): number | undefined {
  if (id === "10") return 20 / 25_000;
  if (id === AGENT_LOG) return (20 * LOG_EXP) / 12_600;
  if (id === ENGINE_MODULE) return (20 * LOG_EXP) / 16_200;
  // Expert Challenge: about five for 40 Battery.
  if (/^1105\d\d$/.test(id)) return 8;
  const [, kind, step] = /^(1001|1002|1010)([123])\d$/.exec(id) ?? [];
  if (!kind) return undefined;
  return (20 / { "1001": 16.5, "1002": 13.5, "1010": 19.5 }[kind]!) * 3 ** (Number(step) - 1);
}

const costs: Connection = {
  id: "zenless-costs",
  open: ["static.nanoka.cc"],
  everyMinutes: 1440,
  forGoals: true,
  async run({ ask, pause, goals, owned, bag }) {
    if (!goals.length) return { about: { needs: [] } };
    const read = async <T,>(path: string) => JSON.parse(await ask({ method: "GET", url: `${DATA}/${path}`, headers: {} })) as T;
    const live = (await read<{ zzz?: { live?: string } }>("manifest.json")).zzz?.live;
    if (!live || !/^[\w.]+$/.test(live)) throw new Error("Nanoka doesn't say which version of the game is live.");
    const base = `zzz/${live}`;
    const find = (list: Record<string, { en?: string }>, name: string) => Object.keys(list).find((id) => plainName(list[id]!.en ?? "") === plainName(name));
    const agents = await read<Record<string, { en?: string }>>(`${base}/character.json`);
    const engines = await read<Record<string, { en?: string }>>(`${base}/weapon.json`);
    const items = await read<Record<string, { name?: string }>>(`${base}/en/item.json`);

    const have = new Map(Object.entries(bag?.things ?? {}).map(([name, n]) => [plainName(name), n]));
    const needs = new Map<string, Need>();
    const need = (cost: Cost, who: string) => {
      for (const [id, n] of Object.entries(cost)) {
        const had = needs.get(id);
        const amount = (had?.amount ?? 0) + n;
        const from = place(id);
        const each = batteryFor(id);
        const name = items[id]?.name ?? `Item ${id}`;
        needs.set(id, { id, name, amount, left: Math.max(0, amount - (have.get(plainName(name)) ?? 0)), ...(from && { from }), ...(each && { each }), who: [...new Set([...(had?.who ?? []), who])] });
      }
    };
    for (const goal of goals) {
      const now = owned.find((o) => o.id === goal.id || plainName(o.name) === plainName(goal.name));
      const id = agents[goal.id] ? goal.id : find(agents, goal.name);
      if (!id) continue;
      await pause(400);
      need(agentNeeds(await read(`${base}/en/character/${id}.json`), goal, now ?? { level: 1, rank: 0 }), goal.name);
      const engine = now?.gear && now.gear.level < goal.gear && find(engines, now.gear.name);
      if (!engine) continue;
      await pause(400);
      need(engineNeeds(await read(`${base}/en/weapon/${engine}.json`), now.gear!.level, goal.gear), now.gear!.name);
    }
    return { about: { needs: [...needs.values()] } };
  },
};
const KINDS: Record<number, string> = { 3: "A-rank", 4: "S-rank" };
export const readBangboo = (all: Record<string, { en?: string; rank?: number }>): NonNullable<About["album"]> =>
  Object.values(all).flatMap((b) => { const kind = KINDS[b.rank ?? 0]; return b.en && kind ? [{ name: b.en, kind }] : []; }).sort((a, b) => b.kind.localeCompare(a.kind) || a.name.localeCompare(b.name));

const bangboo: Connection = {
  id: "zenless-bangboo",
  open: ["static.nanoka.cc"],
  everyMinutes: 1440,
  async run({ list }) {
    const live = (JSON.parse(await list("nanoka-manifest.json", `${DATA}/manifest.json`, 1)) as { zzz?: { live?: string } }).zzz?.live;
    if (!live || !/^[\w.]+$/.test(live)) throw new Error("Nanoka doesn't say which version of the game is live.");
    return { about: { album: readBangboo(JSON.parse(await list(`nanoka-zenless-${live}-bangboo.json`, `${DATA}/zzz/${live}/bangboo.json`, 30))) } };
  },
};

export default [costs, bangboo];
