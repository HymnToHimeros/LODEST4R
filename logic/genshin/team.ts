import { character, read, weapon } from "./numbers.ts";
import { RANK, pairs, sets, weapons } from "./gear.ts";
import type { Buff, Build, Gear, Kit } from "./types.ts";

export interface Member {
  kit: Kit;
  build: Build;
  con: number;
  level: (talent: string) => number;
  gear: { weapon: string; rank: number };
  weaponGear: Gear;
  cost: number;
  base: ReturnType<typeof character>;
  arm: ReturnType<typeof weapon>;
  /** Bonuses that belong to the team as a whole, carried by the first member. */
  shared: Buff[];
}

export interface Care { con?: number; talents?: number }

export function member(kit: Kit, build: Build, care: Care = {}): Member {
  // 4-star characters are taken as complete, 5-star ones as pulled once.
  const con = care.con ?? (kit.rarity === 4 ? 6 : 0), base = care.talents ?? 9;
  const level = (t: string) => {
    const name = t === "combat1" ? "normal" : t === "combat2" ? "skill" : "burst";
    return base + (con >= 3 && kit.ups[0] === name ? 3 : 0) + (con >= 5 && kit.ups[1] === name ? 3 : 0);
  };
  return {
    kit, build, con, level, gear: { weapon: build.weapon, rank: RANK[build.weapon] ?? 5 }, weaponGear: weapons[build.weapon] ?? {},
    cost: read(kit.cost, kit.id, level), base: character(kit.id), arm: weapon(build.weapon), shared: [],
  };
}

export const gearBuffs = (m: Member): Buff[] => [...(m.weaponGear.buffs ?? []), ...(sets[m.build.sets]?.buffs ?? [])];

/** Can these four stand together, and is there exactly one fighter on the field? */
export function valid(team: Member[]): boolean {
  if (team.filter((m) => m.build.field).length !== 1) return false;
  return team.every((m) => {
    const rest = team.filter((x) => x !== m);
    return (m.build.for ?? []).every((id) => rest.some((x) => x.kit.id === id)) && (m.build.needs ?? []).every((el) => rest.some((x) => x.kit.element === el));
  });
}

export function join(members: Member[]): Member[] {
  const count = new Map<string, number>();
  for (const m of members) count.set(m.kit.element, (count.get(m.kit.element) ?? 0) + 1);
  const shared = [...count].flatMap(([el, n]) => (n >= 2 ? pairs[el]?.buffs ?? [] : []));
  return members.map((m, i) => ({ ...m, shared: i === 0 ? shared : [] }));
}
