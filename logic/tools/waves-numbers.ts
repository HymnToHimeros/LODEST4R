// Turns the game's own numbers for Wuthering Waves (one file per character, as nanoka.cc offers them) into base.json and moves.json.
// Usage: node logic/tools/waves-numbers.ts <folder with the raw files, or the file of somebody new> [write]. Only numbers and names of attacks are kept, no descriptions.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { Attack } from "../core/live.ts";

type Raw = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const [, , folder, mode] = process.argv as string[];
const ELEMENT = ["", "glacio", "fusion", "electro", "aero", "spectro", "havoc"], WEAPON = ["", "broadblade", "sword", "pistols", "gauntlets", "rectifier"];
/** What an attack counts as. */
const KIND: Record<number, string> = { 0: "basic", 1: "heavy", 2: "lib", 3: "intro", 4: "skill", 5: "echo", 7: "outro" };
/** First letter of an attack's short name, by where the game lists it. */
const GROUP: Record<string, string> = { "Normal Attack": "n", "Resonance Skill": "s", "Resonance Liberation": "l", "Forte Circuit": "f", "Intro Skill": "i", "Outro Skill": "o", "Inherent Skill": "p", "Tune Break": "t" };
const NAMES: Record<string, string> = { shorekeeper: "the-shorekeeper" };
const terms = (v: string): number[] | undefined => { const out: number[] = []; for (const t of v.replaceAll(" ", "").split("+")) { const m = /^([\d.]+)%(?:\*(\d+))?$/.exec(t); if (!m) return; out.push(...Array<number>(Number(m[2] ?? 1)).fill(Math.round(Number(m[1]) * 100))); } return out; };
const round = (x: number) => Math.round(x * 100) / 100, plainName = (s: string) => s.replace(/ (DMG|Damage)$/, "");

export function convert(d: Raw) {
  const last = <T>(o: Record<string, T>): T => o[Math.max(...Object.keys(o).map(Number))]!, s = last(last(d.stats as Record<string, Raw>) as Record<string, Raw>), plus: Record<string, number> = {};
  const moves: Record<string, Attack> = {}, loose: string[] = [];
  for (const node of Object.values(d.skill_trees as Record<string, Raw>)) {
    const k = node.skill as Raw | undefined; if (!k) continue;
    if (node.node_type === 4) { const n = String(k.name).replace(/(\+| Up)$/, ""); plus[n] = round((plus[n] ?? 0) + parseFloat(k.param?.[0] ?? "0")); continue; }
    const g = GROUP[k.type as string]!, hits = Object.values((k.damage ?? {}) as Record<string, Raw>), used = new Set<Raw>(), at = 9, mine: string[] = [], pick = (l: unknown[]) => l[Math.min(at, l.length - 1)];
    const rows = Object.values((k.level ?? {}) as Record<string, Raw>);
    for (const r of rows) {
      const t = terms(String(pick(r.param[0]))); if (!t || !hits.length || /Heal|Regen|Cost/.test(r.name)) continue;
      const list: Raw[] = []; for (const x of t) { const near = (h: Raw) => Math.abs((pick(h.rate_lv) as number) - x) <= 1, h = hits.find((y) => !used.has(y) && near(y)) ?? hits.find(near); if (h) { used.add(h); list.push(h); } }
      if (!list.length) continue;
      const sum = (f: string) => round(list.reduce((a, h) => a + (Number(h[f]) || 0), 0) / 100), id = `${g}${mine.length + 1}`, of = { HP: "hp", DEF: "def" }[list[0]!.related_property as string] as "hp" | "def" | undefined; mine.push(id);
      moves[id] = { name: plainName(r.name), kind: KIND[list[0]!.type as number] ?? "other", ...(of ? { of } : {}), hits: [[round(t.reduce((a, x) => a + x, 0) / 100), round(sum("tough_lv")), sum("energy"), sum("element_power"), sum("weakness_lvl"), 0]] };
    }
    // Concerto that is written apart from the hits belongs to the attack with that name, or to the first one.
    for (const r of rows) if (/Concerto (Energy|Regen)/.test(r.name)) {
      const v = Number(pick(r.param[0])), n = r.name.replace(/ ?Concerto (Energy|Regen).*/, ""), id = n ? mine.find((x) => moves[x]!.name === n) ?? mine.find((x) => moves[x]!.name.startsWith(n)) ?? mine.find((x) => n.startsWith(moves[x]!.name)) : mine[0];
      if (id && v) moves[id]!.hits[0]![3] = round(moves[id]!.hits[0]![3] + v); else if (v) loose.push(`${g}: ${r.name} ${v}`);
    }
  }
  const n = (k: string) => plus[k] ?? 0;
  return { base: { element: ELEMENT[d.element]!, weapon: WEAPON[d.weapon]!, rank: d.rarity as number, atk: s.atk as number, hp: s.life as number, def: round(s.def), atkp: n("ATK"), hpp: n("HP"), defp: n("DEF"), cr: 5 + n("Crit. Rate"), cd: 150 + n("Crit. DMG"), own: round(Object.entries(plus).filter(([k]) => / DMG Bonus$/.test(k)).reduce((a, [, x]) => a + x, 0)), heal: n("Healing Bonus") }, moves, loose };
}
const slug = (d: Raw) => { const x = String(d.name).toLowerCase().replaceAll(":", "").replace(/[^a-z]+/g, "-"); return NAMES[x] ?? x; };
if (folder) {
  // One file alone is somebody new, who joins the others.
  const one = statSync(folder).isFile(), had = (f: string) => (one ? JSON.parse(readFileSync(new URL(`../wuthering-waves/${f}`, import.meta.url), "utf8")) as Raw : {}), base = had("base.json"), moves = had("moves.json"), from = one ? dirname(folder) : folder;
  for (const f of one ? [basename(folder)] : readdirSync(folder).sort()) { const d = JSON.parse(readFileSync(`${from}/${f}`, "utf8")) as Raw, id = slug(d); if (base[id] && !one) continue; const c = convert(d); base[id] = c.base; moves[id] = c.moves; if (c.loose.length) console.log(id, c.loose.join("; ")); }
  const known = (JSON.parse(readFileSync(new URL("../wuthering-waves/characters.json", import.meta.url), "utf8")) as { id: string }[]).map((p) => p.id);
  console.log(Object.keys(base).length, "characters; unknown to us:", Object.keys(base).filter((x) => !known.includes(x)).join(), "; without numbers:", known.filter((x) => !base[x]).join());
  const write = (f: string, o: Raw) => writeFileSync(new URL(`../wuthering-waves/${f}`, import.meta.url), `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n")}\n}\n`);
  if (mode === "write") { write("base.json", base); write("moves.json", moves); }
}
