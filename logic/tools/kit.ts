// Prints what a character can do, with the numbers at the level our calculators use, for writing their kit. Reads Nanoka (https://nanoka.cc), which also has the test versions.
// The text belongs to the game: read it, write the facts down in our own notation (core/KITS.md), and keep the text out of the repository.
// Usage: node logic/tools/kit.ts <genshin|star-rail|zenless|wuthering-waves> <number or name> [weapon]     without a name: who is new in the test version
//        node logic/tools/kit.ts <game> <number or name> since <version>     only what has changed since that version
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const AT = "https://static.nanoka.cc", KEY: Record<string, [key: string, weapons: string]> = { genshin: ["gi", "weapon"], "star-rail": ["hsr", "lightcone"], zenless: ["zzz", "weapon"], "wuthering-waves": ["ww", "weapon"] };
const [, , game = "", who, what, than] = process.argv, at = KEY[game]; if (!at) throw new Error(`Nanoka has ${Object.keys(KEY).join(", ")}. For the other games look for the ability texts on the web.`);
const kept = join(tmpdir(), "nanoka"); mkdirSync(kept, { recursive: true });
const fileOf = (path: string) => join(kept, path.replace(/[/+]/g, "_"));
/** Every file is fetched once and kept, with a rest in between: it is somebody's free service. */
async function get(path: string): Promise<Any> {
  const file = fileOf(path); if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const r = await fetch(`${AT}/${path}`, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${path}: Nanoka said ${r.status}`);
  const text = await r.text(); writeFileSync(file, text); await new Promise((go) => setTimeout(go, 1500)); return JSON.parse(text);
}
const versions = (await get("manifest.json"))[at[0]] as { live: string; latest: string }, kind = what === "weapon" ? at[1] : "character", list = (v: string) => get(`${at[0]}/${v}/${kind}.json`) as Promise<Record<string, Any>>;
const clean = (s: unknown) => String(s ?? "").replace(/<IconMap:Icon_?(\w+)>/g, "[$1]").replace(/\{LAYOUT[^}]*\}|\{\/?LINK[^}]*\}/g, "").replace(/\{Cus:Sap,S=(\w+)[^}]*\}/g, "$1").replace(/\{Cus:[^}]*(?:Touch|PC)=(\w+)[^}]*\}/g, "$1").replace(/<Term:(\d+)><\/Term>/g, "[a term Nanoka leaves out, number $1: look up what it is called]").replace(/<[^>]+>/g, "").replace(/\\n|\s*\n\s*/g, " / ").trim();
const n = (x: number, digits = 4) => String(Number(x.toFixed(digits)));
let out: string[] = []; const say = (...x: unknown[]) => void out.push(x.filter((y) => y !== undefined && y !== "").join(" ")), show = () => { console.log(out.join("\n")); out = []; };
/** "#1[i]%" and the numbers it stands for. */
const numbered = (s: unknown, p: number[] = []) => clean(s).replace(/#(\d+)\[[^\]]*\](%?)/g, (_, i, pc) => (p[i - 1] === undefined ? "?" : n(p[i - 1]! * (pc ? 100 : 1)) + pc));
const last = (o: Any, want: number) => { const k = Object.keys(o ?? {}).map(Number).sort((a, b) => a - b); return o?.[k.filter((x) => x <= want).at(-1) ?? k.at(-1) ?? ""]; };

/** Everything somebody can do, line by line, as it is in one version. */
async function read(id: string, v: string) {
  const path = `${at![0]}/${v}/en/${kind}/${id}.json`, d = await get(path); say("##", id, d.name, `(${v})`);
  if (kind !== "character") {
    if (game === "star-rail") { const r = d.refinements, s = last(d.stats, 9); say(d.base_type, d.rarity, "at level 80:", JSON.stringify(s && { atk: s.base_attack + s.base_attack_add * 79, hp: s.base_hp + s.base_hp_add * 79, def: s.base_defence + s.base_defence_add * 79 })); for (const l of ["1", "5"]) say(`S${l}:`, numbered(r?.desc, r?.level?.[l]?.param_list)); }
    else say(clean(JSON.stringify(d)).slice(0, 6000));
  } else if (game === "star-rail") {
    // Some older characters were strengthened later. Everybody plays that version, so it takes the place of the old one.
    const more = Object.values(d.enhanced ?? {}).at(-1) as Any; if (more) { say("strengthened later"); for (const k of ["ranks", "skills", "skill_trees"]) d[k] = more[k] ?? d[k]; }
    const s = last(d.stats, 9); say(d.rarity, d.base_type, d.damage_type, "energy", d.sp_need, "| level 80: atk", n(s.attack_base + s.attack_add * 79, 1), "hp", n(s.hp_base + s.hp_add * 79, 1), "def", n(s.defence_base + s.defence_add * 79, 1), "spd", s.speed_base);
    const skill = (x: Any) => { const p = last(x.level, /Normal/.test(x.type ?? "") ? 6 : 10)?.param_list; say(`--- ${x.name} [${x.type_name ?? ""} ${x.type ?? ""} ${x.tag ?? ""}]`, x.sp_base != null ? `energy ${x.sp_base}` : "", x.bp_need != null && x.bp_need >= 0 ? `costs ${x.bp_need}` : "", x.bp_add ? `gives ${x.bp_add}` : "", "toughness", JSON.stringify(x.show_stance_list)); say(numbered(x.desc, p)); for (const e of Object.values(x.extra ?? {}) as Any[]) say(`    (${clean(e.name)}: ${numbered(e.desc, e.param_list)})`); };
    Object.values(d.skills).forEach(skill); if (d.memosprite && Object.keys(d.memosprite).length) { say("=== memosprite", d.memosprite.name, JSON.stringify(Object.fromEntries(Object.entries(d.memosprite).filter(([k, v]) => k !== "skills" && typeof v !== "object")))); Object.values(d.memosprite.skills ?? {}).forEach(skill); }
    const gains: Record<string, number> = {}; for (const t of Object.values(d.skill_trees) as Any[]) { const x = last(t, 1); for (const g of x.status_add_list ?? []) gains[g.property_type] = (gains[g.property_type] ?? 0) + g.value; if (x.point_desc) say(`--- trace ${x.point_name}:`, numbered(x.point_desc, x.param_list)); } say("traces give", JSON.stringify(gains));
    for (const [k, r] of Object.entries(d.ranks) as [string, Any][]) say(`--- E${k} ${r.name}:`, numbered(r.desc, r.param_list));
    say("the game itself suggests: relics", d.relics?.set4_id_list?.join(), "ornaments", d.relics?.set2_id_list?.join(), "light cones", d.lightcones?.join(), "teams", (d.teams ?? []).map((t: Any) => t.member_list?.join("+")).join("; "));
  } else if (game === "genshin") {
    const m = d.stats_modifier, up = (m.ascension ?? []).at(-1) ?? {}, at90 = (k: string) => n(d[`base_${k}`] * (m[k]?.["90"] ?? 1) + (up[`fight_prop_base_${{ hp: "hp", atk: "attack", def: "defense" }[k]}`] ?? 0), 0);
    say(d.rarity, d.element, d.weapon, "| level 90: hp", at90("hp"), "atk", at90("atk"), "def", at90("def"), "and", JSON.stringify(Object.fromEntries(Object.entries(up).filter(([k]) => !/_base_(hp|attack|defense)$/.test(k)))));
    for (const s of d.skills) { say(`--- ${s.name}`); say(clean(s.desc)); const x = last(s.promote, 9) ?? last(s.promote, 0); for (const t of x?.desc ?? []) if (t) say("   ", clean(String(t).replace(/\{param(\d+):([^}]*)\}/g, (_, i, f) => (/P/.test(f) ? `${n(x.param[i - 1] * 100, 2)}%` : n(x.param[i - 1], 3))))); }
    for (const s of [...d.passives, ...d.constellations]) { say(`--- ${s.name}`); say(clean(s.desc)); }
  } else if (game === "zenless") {
    const s = d.stats, top = last(d.level, 60), g = (a: string, b: string) => n(s[a] + s[b] * 59 / 10000 + (top[a] ?? 0), 0), extra = Object.values(last(d.extra_level, 99)?.extra ?? {}) as Any[];
    say(d.rarity === 4 ? "S" : "A", Object.values(d.weapon_type).join("/"), Object.values(d.element_type).join("/"), Object.values(d.camp ?? {}).join("/"), "| hp", g("hp_max", "hp_growth"), "atk", g("attack", "attack_growth"), "def", g("defence", "defence_growth"), "impact", s.break_stun, "mastery", s.element_abnormal_power, "proficiency", s.element_mystery, "energy", s.sp_recover / 100, "| core", extra.map((x) => `${x.name} ${x.value}`).join(", "));
    say("its numbers, once it has a line in zenless/numbers.json: node logic/tools/zenless-numbers.ts", fileOf(path), "write");
    for (const [cat, v] of Object.entries(d.skill) as [string, Any][]) for (const x of v.description) {
      if (x.desc) say(`--- ${cat}: ${x.name}:`, clean(x.desc));
      for (const p of x.param ?? []) say("    ", p.name, (Object.values(p.param ?? {}) as Any[]).filter((q) => q.damage_percentage != null).map((q) => { const a = (k: string) => (q[k] ?? 0) + (q[`${k}_growth`] ?? 0) * 11; return [a("damage_percentage") ? `damage ${n(a("damage_percentage") / 100, 1)}` : "", a("stun_ratio") ? `daze ${n(a("stun_ratio") / 100, 1)}` : "", a("sp_recovery") ? `energy ${n(a("sp_recovery") / 10000, 2)}` : "", q.sp_consume ? `costs ${q.sp_consume / 10000}` : "", a("fever_recovery") ? `decibels ${n(a("fever_recovery") / 10000, 0)}` : "", q.attribute_infliction ? `buildup ${n(q.attribute_infliction / 100, 1)}` : "", a("rp_recovery") ? `adrenaline ${n(a("rp_recovery") / 10000, 1)}` : ""].filter(Boolean).join(" "); }).join(" ; "));
    }
    // Reworked passives come after the old ones and have the same levels.
    const P = Object.entries(d.passive.level) as [string, Any][], best = P.sort(([a, x], [b, y]) => x.level - y.level || Number(a) - Number(b)).at(-1)![1]; best.name.forEach((x: string, i: number) => say(`--- core, ${x}:`, clean(best.desc[i]))); for (const [k, v] of Object.entries(d.talent ?? {}) as [string, Any][]) say(`--- M${k}:`, clean(v.desc));
  } else {
    const st = last(last(d.stats, 6), 90); say("stats at 90", JSON.stringify(st)); say("its numbers: node logic/tools/waves-numbers.ts", fileOf(path), "write"); const TYPE: Record<string, string> = { 0: "basic", 1: "heavy", 2: "liberation", 3: "intro", 4: "skill", 5: "echo", 7: "outro" };
    for (const t of Object.values(d.skill_trees) as Any[]) {
      const s = t.skill; if (!s?.name) continue; if (t.node_type === 4) { say("trace", clean(s.name), (s.param ?? []).join(" ")); continue; }
      let text = clean(s.desc); (s.param ?? []).forEach((v: unknown, i: number) => { text = text.replaceAll(`{${i}}`, String(v)); }); say(`--- ${s.type}: ${s.name}:`, text);
      for (const r of Object.values(s.level ?? {}) as Any[]) { const p = r.param?.[0] ?? []; say("    ", r.name, p[Math.min(9, p.length - 1)]); } for (const q of Object.values(s.damage ?? {}) as Any[]) say("      blow", `${n((q.rate_lv?.[Math.min(9, q.rate_lv.length - 1)] ?? 0) / 100, 2)}%`, TYPE[q.type] ?? q.type, "energy", q.energy, "concerto", q.element_power, "vibration", q.tough_lv);
    }
    for (const c of Object.values(d.chains ?? d.constellations ?? {}) as Any[]) { let text = clean(c.desc); (c.param ?? []).forEach((v: unknown, i: number) => { text = text.replaceAll(`{${i}}`, String(v)); }); say(`--- S: ${c.name}:`, text); }
  }
}

/** In test versions the Chinese texts are renewed first, and the English ones can show old numbers for weeks. Prints every text whose numbers differ. Small whole numbers don't count, because they are often written as words. */
async function renewed(id: string, v: string) {
  const [en, zh] = [await get(`${at![0]}/${v}/en/${kind}/${id}.json`), await get(`${at![0]}/${v}/zh/${kind}/${id}.json`)], sum = (x: string) => (clean(x.replace(/<Term[^>]*><\/Term>/g, "").replace(/(\d),(\d{3})/g, "$1$2")).match(/\d+(\.\d+)?%?/g) ?? []).filter((y) => /[.%]|\d\d/.test(y)).sort().join(" "), found = new Set<string>();
  const walk = (a: Any, b: Any, name: string) => {
    if (typeof a === "string" && typeof b === "string") { if (/\p{Script=Han}/u.test(b) && !b.includes("{param") && sum(a) !== sum(b)) found.add(`--- ${name}: ${clean(b)}`); }
    else if (a && b && typeof a === "object" && typeof b === "object") for (const k of Object.keys(b)) { const [x, y] = k === "level" || k === "promote" ? [last(a[k], 99), last(b[k], 99)] : [a[k], b[k]]; walk(x, y, typeof a.name === "string" ? a.name : name); }
  };
  for (const k of ["skills", "skill", "passives", "passive", "constellations", "talent"]) walk(en[k], zh[k], k);
  if (found.size) say(`\nThese Chinese texts have other numbers than the English ones above. They are renewed first, so go by them:\n${[...found].join("\n")}`);
}

const now = await list(versions.latest), live = versions.live === versions.latest ? now : await list(versions.live);
if (!who) {
  say(`${game}: live ${versions.live}, newest ${versions.latest}`);
  for (const [id, x] of Object.entries(now)) if (!live[id]) say(id, x.en ?? x.name, x.rank ?? x.rarity, x.element ?? x.damageType ?? "", x.weapon ?? x.baseType ?? x.type ?? "");
  show();
} else {
  const id = now[who] ? who : Object.entries(now).find(([, x]) => String(x.en ?? x.name).toLowerCase() === who.toLowerCase())?.[0]; if (!id) throw new Error(`Nobody called ${who} there.`);
  // Who is out already counts the way they are in the running version.
  const v = live[id] ? versions.live : versions.latest; await read(id, v);
  if (kind === "character" && v !== versions.live && ["genshin", "zenless"].includes(game)) await renewed(id, v);
  if (what === "since") {
    const fresh = out; out = []; await read(id, than!); const old = out; out = []; const only = (a: string[], b: string[]) => a.slice(1).filter((x) => !b.includes(x) && !x.startsWith("its numbers"));
    // A text with the same numbers in it was only put into other words.
    const sum = (x: string) => (x.match(/\d+(\.\d+)?/g) ?? []).sort().join(), words = (a: string[], b: string[]) => a.filter((x) => b.some((y) => sum(x) === sum(y))), gone = only(old, fresh), come = only(fresh, old), same = new Set([...words(gone, come), ...words(come, gone)]), told = (x: string) => !same.has(x);
    say(fresh[0], `compared with ${than}:`, gone.some(told) || come.some(told) ? "" : "no number has changed.", same.size ? `${words(come, gone).length} texts say the same in other words, with the same numbers.` : ""); for (const x of gone.filter(told)) say("was:", x); for (const x of come.filter(told)) say("now:", x);
  }
  show();
}
