// Turns the game's own numbers for Zenless Zone Zero (one file per agent, as nanoka.cc offers them) into base.json and moves.json.
// Usage: node logic/tools/zenless-numbers.ts <folder with the raw files, or the file of somebody new> [write]. Only numbers and names of attacks are kept, no descriptions.
// Somebody new has to be in numbers.json first: the game's number for them, and our name.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { Attack } from "../core/live.ts";
import type { Base } from "../zenless/team.ts";

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const [, , folder, mode] = process.argv as string[], ELEMENT: Record<string, string> = { 200: "physical", 201: "fire", 202: "ice", 203: "electric", 204: "wind", 205: "ether", 300: "lumiflux" }, ROLE: Record<string, string> = { 1: "attack", 2: "stun", 3: "anomaly", 4: "support", 5: "defense", 6: "rupture", 7: "armorer" };
/** How often one part of an attack lands, going by how the game writes its number: "{part}*2" lands twice, "{{part}/3}*3" is the whole shown in three pieces and counts once. A part shown only divided ("{part}/29") keeps its whole number. */
export const often = (shown: string | undefined, part: string): number => {
  const m = new RegExp(`\\{Skill:${part},[^}]*\\}\\s*(?:/\\s*([\\d.]+))?\\s*\\}?\\s*(?:\\*\\s*([\\d.]+))?`).exec(shown ?? "");
  return m?.[2] ? +m[2] / +(m[1] ?? 1) : 1;
};
/** What an attack is, by how its name begins. */
const KINDS: [RegExp, string][] = [[/^EX Special/, "ex"], [/^Special/, "special"], [/^Ultimate/, "ult"], [/^Chain/, "chain"], [/^Dash/, "dash"], [/^Dodge Counter/, "counter"], [/^Quick/, "quick"], [/^Assist Follow/, "assist"], [/^(Defensive|Evasive|Counter)/, "parry"], [/^Basic/, "basic"]];
export function convert(d: Raw): { base: Base; moves: Record<string, Attack> } {
  const s = d.stats, last = <T>(o: Record<string, T>): T => o[Math.max(...Object.keys(o).map(Number))]!, top = last(d.level as Record<string, Raw>), core: Record<string, number> = {};
  if (d.extra_level && Object.keys(d.extra_level).length) for (const p of Object.values(last(d.extra_level as Record<string, Raw>).extra as Record<string, Raw>)) core[p.name] = p.value;
  const at = (a: string, g: string, l: string) => Math.round(s[a] + s[g] * 59 / 10000 + (top[l] ?? 0)), n = (k: string) => core[k] ?? 0;
  const base: Base = {
    element: ELEMENT[Object.keys(d.element_type)[0]!] ?? "physical", role: ROLE[Object.keys(d.weapon_type)[0]!] ?? "?", camp: String(Object.values(d.camp)[0]), rank: d.rarity === 4 ? 5 : 4,
    atk: at("attack", "attack_growth", "attack") + n("Base ATK"), hp: at("hp_max", "hp_growth", "hp_max") + n("Base HP"), def: at("defence", "defence_growth", "defence") + n("Base DEF"),
    imp: s.break_stun + n("Impact"), am: s.element_abnormal_power + n("Anomaly Mastery"), ap: s.element_mystery + n("Anomaly Proficiency"), cr: (s.crit + n("CRIT Rate")) / 100, cd: (s.crit_damage + n("CRIT DMG")) / 100, er: ((s.sp_recover || s.rp_recover || 0) + n("Base Energy Regen")) / 100, pen: (s.pen_rate + n("PEN Ratio")) / 100,
    ...(core.HP ? { hpp: core.HP / 100 } : {}), ...(core.ATK ? { atkp: core.ATK / 100 } : {}),
  };
  for (const k of Object.keys(core)) if (!["Base ATK", "Base HP", "Base DEF", "Impact", "Anomaly Mastery", "Anomaly Proficiency", "CRIT Rate", "CRIT DMG", "Base Energy Regen", "PEN Ratio", "HP", "ATK"].includes(k)) console.log(d.name, "has something new in the core skill:", k, core[k]);
  // Skill level 12, or 16 for agents of the lower rank, who count with all their copies.
  const grown = d.rarity === 4 ? 11 : 15, moves: Record<string, Attack> = {}, count: Record<string, number> = {};
  for (const [group, x] of Object.entries(d.skill as Record<string, Raw>)) {
    const seen = new Map<string, Attack>();
    // Some older agents have two versions of an attack: the reworked one counts, with their potential complete.
    const list = x.description as Raw[], reworked = (o: Raw) => (o.potential ?? []).some((q: number) => q > 0), news = new Set(list.filter((m) => m.param && reworked(m)).map((m) => m.name));
    for (const m of list) for (const p of (m.param ?? []) as Raw[]) {
      if (/Daze Mult/.test(p.name) || !reworked(m) && news.has(m.name)) continue;
      if (!reworked(p) && (p.potential ?? []).length && (m.param as Raw[]).some((q) => q.name === p.name && reworked(q))) continue;
      let a = seen.get(m.name);
      const row = [0, 0, 0, 0, 0, 0] as Attack["hits"][number];
      for (const [part, q] of Object.entries((p.param ?? {}) as Record<string, Raw>)) {
        if (q.damage_percentage === undefined) continue;
        const x = often(p.desc, part);
        const v = (k: string) => (q[k] ?? 0) + (q[`${k}_growth`] ?? 0) * grown;
        [v("damage_percentage") / 100, v("stun_ratio") / 100, (v("sp_recovery") || v("rp_recovery")) / 10000, v("fever_recovery") / 10000, (q.attribute_infliction ?? 0) / 100, (q.sp_consume ?? 0) / 10000].forEach((y: number, i: number) => { row[i] = Math.round((row[i]! + x * y) * 100) / 100; });
      }
      if (!row.some((y) => y > 0)) continue;
      if (!a) { const kind = KINDS.find(([r]) => r.test(m.name))?.[1] ?? group.replace("dodge", "counter"), i = (count[kind] = (count[kind] ?? 0) + 1); a = { name: m.name, kind, hits: [] }; seen.set(m.name, a); moves[i > 1 ? kind + i : kind] = a; }
      a.hits.push(row);
    }
  }
  return { base, moves };
}
// One file alone is somebody new, who joins the others.
const one = statSync(folder!).isFile(), ours = <T>(f: string) => JSON.parse(readFileSync(new URL(`../zenless/${f}`, import.meta.url), "utf8")) as T, from = one ? dirname(folder!) : folder!;
const bases = one ? ours<Record<string, Base>>("base.json") : {}, all = one ? ours<Record<string, Record<string, Attack>>>("moves.json") : {}, names = ours<Record<string, string>>("numbers.json");
for (const f of one ? [basename(folder!)] : readdirSync(folder!).filter((f) => /^\d+\.json$/.test(f)).sort()) {
  const d = JSON.parse(readFileSync(`${from}/${f}`, "utf8")) as Raw, id = names[/(\d+)\.json$/.exec(f)?.[1] ?? ""]; if (!d.stats || !id) { console.log("left out:", f, d.name); continue; }
  const { base, moves } = convert(d); if (/^\W*$/.test(base.camp)) base.camp = bases[id]?.camp ?? base.camp; /* Some versions leave the faction's name out. */ bases[id] = base; all[id] = moves;
}
if (mode === "write") {
  const out = (f: string, o: object) => writeFileSync(new URL(`../zenless/${f}`, import.meta.url), `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  out("base.json", bases); out("moves.json", all);
}
console.log(Object.keys(bases).length, "agents");
