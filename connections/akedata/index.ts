import type { Connection } from "../../app/core/connection";
import { plainName } from "../../app/core/state";
import type { About, Goal, Machine, Need, Owned, Recipe } from "../../app/core/types";
import { HOST, open, type Amount, type Growth, type Items, type Table, type Text } from "./tables";

// What gear, factory lines and goals take in Arknights: Endfield, worked out from the tables AKEData publishes.

type Say = (t?: Text) => string;
type Names = (id: string) => string;
type Cost = Map<string, number>;
const add = (sum: Cost, id: string, n: number) => { if (id && n > 0) sum.set(id, (sum.get(id) ?? 0) + n); };

export interface Craft { machineId: string; formulaGroupId: string; progressRound: number; ingredients: { group: Amount[] }[]; outcomes: { group: Amount[] }[] }
type Machines = Table<{ name: Text; powerConsume: number }>;

/** Water comes from a pump. Taking a filled bottle apart gives back what went in, so neither is a way of making something. */
const PUMPED = "item_liquid_water";
export function readRecipes(crafts: Table<Craft>, groups: Table<{ msPerRound: number }>, machines: Machines, say: Say, name: Names): Recipe[] {
  // Event recipes come and go, and a transmuting machine only turns something into a gas and back.
  const last = (id: string) => (id.includes("activity") || id.includes("transmuter") ? 1 : 0);
  return Object.entries(crafts).flatMap(([id, c]) => {
    const out = c.outcomes.flatMap((o) => o.group), from = c.ingredients.flatMap((i) => i.group);
    const seconds = (c.progressRound * (groups[c.formulaGroupId]?.msPerRound ?? 1000)) / 1000;
    if (!out[0] || !from.length || !(seconds > 0) || out[0].id === PUMPED || (from.length === 1 && out.length > 1)) return [];
    const machine = machines[c.machineId];
    const recipe: Recipe = {
      machine: say(machine?.name) || "Machine", power: machine?.powerConsume ?? 0, seconds, out: [name(out[0].id), out[0].count],
      ...(out.length > 1 && { more: out.slice(1).map((o): [string, number] => [name(o.id), o.count]) }), in: from.map((i): [string, number] => [name(i.id), i.count]),
    };
    return [{ id, recipe }];
  // Where there are several ways, the plain one goes first.
  }).sort((a, b) => last(a.id) - last(b.id) || (a.recipe.more?.length ?? 0) - (b.recipe.more?.length ?? 0) || a.recipe.in.length - b.recipe.in.length).map((r) => r.recipe);
}

/** The machines of the factory and everything that goes between them, without decorations and planted fields. */
const NOT_BUILT = [15, 42];
export function readMachines(all: Table<{ name: Text; powerConsume: number; type: number; range: { width: number; depth: number } }>, say: Say): Machine[] {
  const by = new Map<string, Machine>();
  for (const m of Object.values(all)) {
    const name = say(m.name);
    // Some are in the files twice, once as a version that takes no power. The one that takes power is the usual one.
    if (name && !NOT_BUILT.includes(m.type) && (by.get(name)?.power ?? -1) < m.powerConsume) by.set(name, { name, power: m.powerConsume, width: m.range.width, depth: m.range.depth });
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The game's own handbook about the factory, without the signs that colour its words. */
export function readTexts(entries: Table<{ groupId: string; order: number; desc: Text }>, pages: Table<{ pageIds: string[] }>, page: Table<{ content: Text }>, say: Say): NonNullable<About["texts"]> {
  return Object.entries(entries).filter(([id, e]) => e.groupId === "wiki_group_tutorial_factory" && pages[id]).sort(([, a], [, b]) => a.order - b.order).flatMap(([id, e]) => {
    const text = pages[id]!.pageIds.map((p) => say(page[p]?.content).replace(/<[^>]*>/g, "").trim()).filter(Boolean).join("\n\n");
    const title = say(e.desc);
    return title && text ? [{ title, text }] : [];
  });
}

const SLOTS = ["Armor", "Gloves", "Kit"];
type Chains = Table<{ chainList: { isDefault: boolean; costGoldId: string; costGoldNum: number; costItemId: string[]; costItemNum: number[] }[] }>;
export function readMakes(formulas: Table<{ level: string; outcomeEquipId: string }>, chains: Chains, gear: Table<{ partType: number; suitID: string }>, sets: Table<{ list: { suitName: Text }[] }>, say: Say, name: Names): NonNullable<About["makes"]> {
  return Object.values(formulas).flatMap((f) => {
    const ways = chains[f.level]?.chainList ?? [];
    const way = ways.find((w) => w.isDefault) ?? ways[0];
    const piece = gear[f.outcomeEquipId];
    if (!way || !piece) return [];
    const set = say(sets[piece.suitID]?.list[0]?.suitName);
    const needs = way.costItemId.map((id, i): [string, number] => [name(id), way.costItemNum[i] ?? 0]);
    if (way.costGoldNum > 0) needs.push([name(way.costGoldId), way.costGoldNum]);
    return [{ name: name(f.outcomeEquipId), slot: SLOTS[piece.partType] ?? "Gear", ...(set && { set }), needs }];
  });
}

type Terms = Table<{ tagId: string; tagName: Text }>;
type Places = Table<{ primAttrTermIds: string[]; secAttrTermIds: string[]; skillTermIds: string[] }>;
/** What each weapon wants from its Essence, and the places where all of that can come up. */
export function readMatches(wanted: Table<{ list: string[] }>, terms: Terms, places: Places, points: Table<{ gameGroupId: string; gameName: Text }>, say: Say, name: Names): NonNullable<About["matches"]> {
  const tag = new Map(Object.values(terms).map((t) => [t.tagId, say(t.tagName)]));
  const offers = Object.entries(places).map(([id, p]) => {
    const full = say(Object.values(points).find((x) => x.gameGroupId === id)?.gameName);
    return { name: full.split(": ").at(-1) ?? full, tags: new Set([...p.primAttrTermIds, ...p.secAttrTermIds, ...p.skillTermIds].map((t) => terms[t]?.tagId)) };
  }).filter((p) => p.name);
  const all = Object.entries(wanted).flatMap(([key, { list }]) => {
    const tags = key.split("+");
    const wants = tags.flatMap((t) => tag.get(t) || []);
    const where = offers.filter((p) => tags.every((t) => p.tags.has(t))).map((p) => p.name).sort((a, b) => a.localeCompare(b));
    return list.map((id) => ({ name: name(id), wants, where }));
  });
  // Some weapons are in the files twice, once with a second look.
  return [...new Map(all.map((w) => [w.name, w])).values()];
}

interface Weapon { engName: Text; levelTemplateId: string; breakthroughTemplateId: string }
export interface Costs {
  growth: Growth;
  levels: Table<{ exp: number; gold: number }>;
  cards: Table<{ expGain: number; expType: number }>;
  weapons: Table<Weapon>;
  weaponLevels: Table<{ list: { weaponLv: number; lvUpExpSum: number; lvUpGoldSum: number }[] }>;
  weaponBreaks: Table<{ list: { breakthroughLv: number; breakthroughGold: number; breakItemList: Amount[] }[] }>;
  weaponCards: Table<{ expItemId: string; itemExp: number }>;
}
const GOLD = "item_gold";
/** The highest level before each promotion. */
const STAGES = [20, 40, 60, 80];
/** From level 61 on, only the second kind of record helps. */
const SECOND = 60;
const GROUPS = ["NormalAttack", "NormalSkill", "ComboSkill", "UltimateSkill"];

/** Everything an operator still takes. Somebody standing right at a stage's highest level is counted as not promoted yet. */
export function operatorNeeds(c: Costs, id: string, goal: Goal, now: Pick<Owned, "level" | "skills">, say: Say): Cost {
  const sum: Cost = new Map();
  const who = c.growth[id]!;
  for (const b of Object.values(who.charBreakCostMap)) {
    const top = STAGES[b.breakStage - 1];
    if (b.nodeType === 1 && top !== undefined && now.level <= top && top < goal.level) for (const i of b.requiredItem) add(sum, i.id, i.count);
  }
  const exp = [0, 0];
  for (let l = now.level; l < goal.level; l++) {
    exp[l < SECOND ? 0 : 1]! += c.levels[l]?.exp ?? 0;
    add(sum, GOLD, c.levels[l]?.gold ?? 0);
  }
  const card = (type: number) => Object.entries(c.cards).filter(([, x]) => x.expType === type).sort(([, a], [, b]) => b.expGain - a.expGain)[0];
  [card(0), card(2)].forEach((x, i) => { if (x) add(sum, x[0], Math.ceil(exp[i]! / x[1].expGain)); });
  GROUPS.forEach((g, i) => {
    const group = Object.keys(who.skillGroupMap).find((k) => k.endsWith(`_${g}`));
    if (!group) return;
    const skill = now.skills?.find((s) => plainName(s.name) === plainName(say(who.skillGroupMap[group]!.name))) ?? (now.skills?.length === GROUPS.length ? now.skills[i] : undefined);
    for (const s of who.skillLevelUp) {
      if (s.skillGroupId !== group || s.level <= (skill?.level ?? 1) || s.level > goal.skills) continue;
      add(sum, GOLD, s.goldCost);
      for (const x of s.itemBundle) add(sum, x.id, x.count);
    }
  });
  return sum;
}

export function weaponNeeds(c: Costs, w: Weapon, from: number, to: number): Cost {
  const sum: Cost = new Map();
  for (const b of c.weaponBreaks[w.breakthroughTemplateId]?.list ?? []) {
    if (b.breakthroughLv <= 1 || from > b.breakthroughLv || b.breakthroughLv >= to) continue;
    add(sum, GOLD, b.breakthroughGold);
    for (const i of b.breakItemList) add(sum, i.id, i.count);
  }
  const at = (l: number) => c.weaponLevels[w.levelTemplateId]?.list.find((x) => x.weaponLv === l);
  const a = at(from), b = at(to);
  if (a && b && to > from) {
    add(sum, GOLD, b.lvUpGoldSum - a.lvUpGoldSum);
    const best = Object.values(c.weaponCards).sort((x, y) => y.itemExp - x.itemExp).find((x) => x.expItemId);
    if (best) add(sum, best.expItemId, Math.ceil((b.lvUpExpSum - a.lvUpExpSum) / best.itemExp));
  }
  return sum;
}

/** The game's name for a material says what kind it is, and so where it comes from. */
function place(id: string): string | undefined {
  if (id.startsWith("item_plant_")) return "Gathered in the world, or grown in the Growth Chamber";
  if (id.startsWith("item_char_skill_specialize")) return "Protocol Space: Advanced Progression";
  if (id === GOLD || /^item_(char_break|char_skill_level|weapon_break|expcard|weapon_expcard)/.test(id)) return "Protocol Space";
  return undefined;
}

const data: Connection = {
  id: "endfield-data",
  open: [HOST],
  everyMinutes: 1440,
  forGoals: true,
  async run({ list, goals, owned }) {
    const { table, say } = await open(list);
    const items = await table<Items[string]>("ItemTable");
    const name = (id: string) => say(items[id]?.name) || id;
    const about: About = {
      recipes: readRecipes(await table("FactoryMachineCraftTable"), await table("FactoryMachineCraftGroupTable"), await table("FactoryBuildingTable"), say, name),
      machines: readMachines(await table("FactoryBuildingTable"), say),
      texts: readTexts(await table("WikiEntryDataTable"), await table("WikiTutorialPageByEntryTable"), await table("WikiTutorialPageTable"), say),
      makes: readMakes(await table("EquipFormulaTable"), await table("EquipFormulaChainTable"), await table("EquipTable"), await table("EquipSuitTable"), say, name),
      matches: readMatches(await table("GemTagKeyToWeaponTable"), await table("GemTable"), await table("WorldEnergyPointGroupTable"), await table("WorldEnergyPointTable"), say, name),
      needs: [],
    };
    if (!goals.length) return { about };
    const costs: Costs = {
      growth: await table("CharGrowthTable"), levels: await table("CharLevelUpTable"), cards: await table("ExpItemDataMap"), weapons: await table("WeaponBasicTable"),
      weaponLevels: await table("WeaponUpgradeTemplateSumTable"), weaponBreaks: await table("WeaponBreakThroughTemplateTable"), weaponCards: await table("WeaponExpItemTable"),
    };
    const needs = new Map<string, Need>();
    const need = (cost: Cost, who: string) => {
      for (const [id, n] of cost) {
        const had = needs.get(id);
        const amount = (had?.amount ?? 0) + n;
        const from = place(id);
        needs.set(id, { id, name: name(id), amount, left: amount, ...(from && { from }), who: [...new Set([...(had?.who ?? []), who])] });
      }
    };
    for (const goal of goals) {
      const id = Object.keys(costs.growth).find((x) => plainName(say(costs.growth[x]!.name)) === plainName(goal.name));
      if (!id) continue;
      const now = owned.find((o) => o.id === goal.id || plainName(o.name) === plainName(goal.name));
      need(operatorNeeds(costs, id, goal, now ?? { level: 1 }, say), goal.name);
      const gear = now?.gear;
      const weapon = gear && gear.level < goal.gear && Object.entries(costs.weapons).find(([x, w]) => plainName(say(w.engName)) === plainName(gear.name) || plainName(name(x)) === plainName(gear.name))?.[1];
      if (weapon) need(weaponNeeds(costs, weapon, gear.level, goal.gear), gear.name);
    }
    return { about: { ...about, needs: [...needs.values()] } };
  },
};
export default [data];
