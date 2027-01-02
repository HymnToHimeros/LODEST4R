// Turns "these four play together" into a script for gcsim, a separate program that plays the fight out.
// Uses the playbook: how each character is played, in which order, and with which gear.
import { readFileSync } from "node:fs";

export interface Way {
  id: string; way: string; order: number; field?: number; weapon: string; refine: number; sets: string[]; main: [string, string, string]; early: string; open: string; loop: string;
  /** Weapons and sets worth trying in every team, see suit.ts. */
  arms: [string, number][]; also: string[];
}

const HERE = new URL("../genshin/", import.meta.url);

export function playbook(text = readFileSync(new URL("playbook.txt", HERE), "utf8")): Way[] {
  return text.split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => {
    const p = l.split(" | ").map((x) => x.trim());
    if (p.length < 6) throw new Error(`Line not understood: ${l}`);
    const [id, way] = p[0]!.split(" ") as [string, string], [usual, more = ""] = p[2]!.split(";") as [string, string?], [weapon, refine] = usual.split(":") as [string, string], [sets, also = ""] = p[3]!.split(";") as [string, string?];
    const list = (t: string) => t.split(",").map((x) => x.trim()).filter(Boolean);
    const [all, loop = ""] = p.slice(5).join(" | ").split(">>") as [string, string?];
    const [early, open] = all.includes("<<") ? all.split("<<") as [string, string] : ["", all];
    return {
      id, way, order: /^\d/.test(p[1]!) ? Number(p[1]) : 90, ...(p[1]!.startsWith("FIELD") ? { field: Number(p[1]!.slice(6)) } : {}),
      weapon, refine: Number(refine), sets: list(sets), also: list(also), arms: list(more).map((x) => [x.split(":")[0]!, Number(x.split(":")[1])] as [string, number]), main: p[4]!.split(",").map((s) => s.trim()) as Way["main"], early: early.trim(), open: open.trim(), loop: loop.trim(),
    };
  });
}

/** The names gcsim uses, where they differ from ours. */
const SIM: Record<string, string> = {};
export const simName = (id: string) => SIM[id] ?? (id.startsWith("traveler-") ? `lumine${id.slice(9)}` : id.replaceAll("-", ""));

/** Two people wearing one of these in a team waste one. */
export const SHARED = new Set(["noblesseoblige", "tenacityofthemillelith", "scrolloftheheroofcindercity", "instructor", "viridescentvenerer", "deepwoodmemories", "songofdayspast", "archaicpetra", "silkenmoonsserenade"]);
/** Characters whose gifts turn ordinary reactions into Lunar ones. */
export const LUNAR = new Set(["ineffa", "flins", "lauma", "nefer", "columbina", "zibai", "linnea"]);
export const LUNAR_SETS = new Set(["aubadeofmorningstarandmoon", "silkenmoonsserenade", "nightoftheskysunveiling"]);
const SPARE: Record<string, string> = { main: "gladiatorsfinale", off: "emblemofseveredfate" };

export const SANDS: Record<string, string> = { atk: "atk%=0.466", hp: "hp%=0.466", def: "def%=0.583", em: "em=187", er: "er=0.518", cr: "cr=0.311", cd: "cd=0.622", heal: "heal=0.359", phys: "phys%=0.583" };
export const stat = (s: string) => SANDS[s] ?? `${s}%=0.466`;

/** Writes our shorthand out: Q, B[...], R[...], E[...]. */
function spell(text: string, name: string): string {
  let out = "", ends: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const two = text.slice(i, i + 2), alone = i === 0 || /[\s\[{;}]/.test(text[i - 1]!);
    if (alone && (two === "R[" || two === "E[")) { out += `if .${name}.skill.ready { `; ends.push("s"); i++; }
    else if (alone && two === "B[") { out += `if .${name}.burst.ready { `; ends.push("s"); i++; }
    else if (alone && text[i] === "Q" && (i + 1 === text.length || /\s/.test(text[i + 1]!))) out += `if .${name}.burst.ready { ${name} burst; }`;
    else if (text[i] === "[") { ends.push("p"); out += "["; }
    else if (text[i] === "]") out += ends.pop() === "s" ? " }" : "]";
    else out += text[i] === "$" ? name : text[i];
  }
  return out;
}

export interface Setup { rounds?: number; iterations?: number; con?: (id: string) => number; enemies?: number }
export interface Script { text: string; carry: string; /** The same script with the preparation in another order. */ orders: string[]; gear: Record<string, { weapon: string; set: string; main: string[] }> }

const mix = <T>(l: T[]): T[][] => (l.length < 2 ? [l] : l.flatMap((x, i) => mix([...l.slice(0, i), ...l.slice(i + 1)]).map((r) => [x, ...r])));

/** The playbook lines that count for somebody in this team. A line called "with-somebody" (or "with-one+two") is for teams with that partner, and replaces the usual one there. */
export function linesFor(id: string, team: string[], ways: Way[]): Way[] {
  const all = ways.filter((w) => w.id === id), tied = all.filter((w) => w.way.startsWith("with-") && w.way.slice(5).split("+").every((x) => team.includes(x)));
  return tied.length ? tied : all.filter((w) => !w.way.startsWith("with-"));
}

/** The line somebody follows as the main fighter or as a helper. A main fighter who only helps does the first part of what they usually do. */
export function lineFor(id: string, main: boolean, team: string[], ways: Way[]): Way {
  const mine = linesFor(id, team, ways), usual = ways.find((w) => w.id === id && !w.way.startsWith("with-"));
  return mine.find((w) => !!w.field === main) ?? (main ? undefined : usual) ?? mine[0]!;
}

/** One script for each way these four could reasonably be played. */
export function scripts(team: string[], ways: Way[], five: (id: string) => boolean, setup: Setup = {}): Script[] {
  const of = (id: string) => linesFor(id, team, ways);
  for (const id of team) if (!of(id).length) return [];
  const leads = team.flatMap((id) => of(id).filter((w) => w.field));
  const out: Script[] = [];
  for (const lead of leads.length ? leads : [undefined]) {
    const others = team.filter((id) => id !== lead?.id).map((id) => lineFor(id, false, team, ways)).map((w) => (w.field ? { ...w, order: 60, field: undefined, loop: "" } : w));
    others.sort((a, b) => a.order - b.order);
    const all = lead ? [...others, lead] : others, used = new Set<string>(), gear: Script["gear"] = {};
    const elements = new Set(team.map((id) => ELEMENT.get(id)));
    const lunar = team.some((id) => LUNAR.has(id));
    // Whoever has the fewest choices picks first.
    for (const w of [...all].sort((a, b) => Number(!!b.field) - Number(!!a.field) || a.sets.length - b.sets.length)) {
      const set = w.sets.find((s) => !(SHARED.has(s) && used.has(s)) && !(s === "deepwoodmemories" && !elements.has("dendro")) && !(LUNAR_SETS.has(s) && !lunar)) ?? SPARE[w.field ? "main" : "off"]!;
      used.add(set);
      gear[w.id] = { weapon: w.weapon, set, main: w.main };
    }
    const n = simName, con = setup.con ?? ((id: string) => (five(id) ? 0 : 6)), length = lead?.field ?? 20;
    const lines = all.map((w) => {
      const x = n(w.id), g = gear[w.id]!;
      return `${x} char lvl=90/90 cons=${con(w.id)} talent=9,9,9;\n${x} add weapon="${w.weapon}" refine=${w.refine} lvl=90/90;\n${x} add set="${g.set}" count=4;\n${x} add stats hp=4780 atk=311 ${w.main.map(stat).join(" ")};`;
    });
    const filler = lead ? spell(lead.loop, n(lead.id)) : `${n(all[0]!.id)} attack:2;`;
    const body = (first: Way[]) => [
      `options swap_delay=12 iteration=${setup.iterations ?? 100};`,
      `target lvl=100 resist=0.1 radius=2 pos=0,2.4 hp=999999999;`,
      `energy every interval=480,720 amount=1;`, `active ${n(lead?.early ? lead.id : (first[0] ?? lead!).id)};`,
      `for let i=0; i<${setup.rounds ?? 5}; i=i+1 {`, `  let t0 = f();`, ...(lead?.early ? [`  ${spell(lead.early, n(lead.id))}`] : []),
      ...first.map((w) => `  ${spell(`${w.early} ${w.open}`.trim(), n(w.id))}`), ...(lead ? [`  ${spell(lead.open, n(lead.id))}`] : []),
      `  while f() < t0 + ${length * 60} { ${filler} }`, `}`,
    ];
    const text = (first: Way[]) => [...lines, ...body(first)].join("\n") + "\n";
    out.push({ text: text(others), orders: mix(others).slice(1).map(text), carry: lead?.id ?? "", gear });
  }
  return out;
}

export const ELEMENT = new Map<string, string>();
