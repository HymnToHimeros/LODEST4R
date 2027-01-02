// Reads one game's collected guide pages and writes who exists and which teams are known. Only names, links and who is in a team are kept.
// The pages themselves stay in the project's private files. Genshin's two files were made earlier, from more sources.
// Usage: node logic/tools/collect.ts <star-rail|zenless|wuthering-waves|endfield|silver-palace> <folder with the character pages>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

interface Person { id: string; name: string; rarity?: number; element?: string; role?: string; weapon?: string; unreleased?: boolean }
interface Game { size: number; facts: (page: string) => Partial<Person> | undefined; lines: (page: string, name: string) => string[][][] }

const brackets = (cell: string) => [...cell.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!);
const low = (s?: string) => s?.toLowerCase().replaceAll(" ", "-");
const after = (page: string, start: RegExp) => { const i = page.search(start); return i < 0 ? "" : page.slice(i); };
/** Lines like "[A] | [B] [C] | [D]": places in the team, each with one or more choices. */
const places = (text: string) => text.split("\n").filter((l) => l.startsWith("[") && l.includes("|")).map((l) => l.split("|").map(brackets));

const GAMES: Record<string, Game> = {
  "star-rail": {
    size: 4,
    facts: (p) => { const m = p.match(/^(\d)-star \| ([\w ]+) \| ([\w ]+)$/m); return m ? { rarity: Number(m[1]), element: low(m[2]), role: low(m[3]) } : undefined; },
    lines: (p) => p.split("\n").filter((l) => /^\|.*\[.*\].*\|/.test(l)).map((l) => brackets(l).map((x) => [x])),
  },
  zenless: {
    size: 3,
    facts: (p) => { const m = p.match(/is an \[?([SA])\]? rank character with the ([\w ]+?) attribute who belongs to the ([\w ]+?) Specialty/i); return m ? { rarity: m[1] === "S" ? 5 : 4, element: low(m[2]), role: low(m[3]) } : undefined; },
    lines: (p) => places(after(p, /^## Teams/m)),
  },
  "wuthering-waves": {
    size: 3,
    facts: (p) => { const m = p.match(/is a (\d)★ rarity character from the (\w+) element who uses the ([\w ]+?) type weapon/); return m ? { rarity: Number(m[1]), element: low(m[2]), weapon: low(m[3]) } : undefined; },
    lines: (p) => places(after(p, /^## Example Teams/m).split("\n====")[0]!),
  },
  endfield: {
    size: 4,
    facts: (p) => { const m = p.match(/is a (\d)-star character.*?wields an? ([\w ]+?) and belongs to the (\w+) class.*?access to the (\w+) element/s); return m ? { rarity: Number(m[1]), weapon: low(m[2]), role: low(m[3]), element: low(m[4]) } : undefined; },
    lines: (p, name) => [...p.matchAll(/^#* ?Team Members\n+(.+)$/gm)].map((m) => m[1]!.split("|").map((x) => x.trim())).map((t) => (t.length === 3 && !t.includes(name) ? [name, ...t] : t).map((x) => [x])),
  },
  "silver-palace": {
    size: 4,
    facts: (p) => { const m = p.match(/^(\d)-star \| ([\w ]+) \| ([\w ]+) \|/m); return m ? { rarity: Number(m[1]), element: low(m[2]), role: low(m[3]) } : undefined; },
    lines: (p) => p.split("\n").filter((l) => l.split("|").length === 4 && !l.startsWith("|")).map((l) => l.split("|").map((x) => [x.replace(/^\s*Lead /, "").trim()])),
  },
};

const [, , id, folder] = process.argv as string[], game = GAMES[id!];
if (!game) throw new Error(`Unknown game: ${id}`);
const people: Person[] = [], pages = new Map<string, string>();
for (const f of readdirSync(folder!).filter((x) => x.endsWith(".txt")).sort()) {
  const page = readFileSync(join(folder!, f), "utf8"), slug = f.slice(0, -4), facts = game.facts(page);
  const name = page.match(/^# (.+?)(?: Best)? Build/m)?.[1] ?? slug.replaceAll("-", " ").replace(/\b\w/g, (x) => x.toUpperCase());
  people.push({ id: slug, name, ...facts }); pages.set(slug, page);
}
const simple = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
const by = new Map(people.flatMap((p) => [[simple(p.name), p.id], [simple(p.id), p.id]]));
const names = [...by.keys()].sort((a, b) => b.length - a.length), unknown = new Map<string, number>();
const find = (x: string) => {
  const s = simple(x), hit = by.get(s) ?? (id === "silver-palace" ? by.get(names.find((n) => s.startsWith(n)) ?? "") : undefined);
  if (!hit) unknown.set(x, (unknown.get(x) ?? 0) + 1);
  return hit;
};
const known = new Map<string, { team: string[]; from: Set<string> }>();
for (const p of people) for (const line of game.lines(pages.get(p.id)!, p.name)) {
  // Every choice for every place. Names that aren't characters, such as a helper creature, drop out.
  const slots = line.map((c) => c.map(find).filter((x): x is string => !!x)).filter((c) => c.length);
  if (slots.length !== game.size || slots.reduce((a, c) => a * c.length, 1) > 60) continue;
  for (const team of slots.reduce<string[][]>((all, c) => all.flatMap((t) => c.map((x) => [...t, x])), [[]])) {
    if (new Set(team).size !== game.size) continue;
    const k = [...team].sort().join("+"), old = known.get(k) ?? { team, from: new Set<string>() };
    old.from.add(pages.get(p.id)!.match(/^Page: (\S+)/m)![1]!); known.set(k, old);
  }
}
const out = new URL(`../${id}/`, import.meta.url), list = (l: unknown[]) => "[\n" + l.map((x) => "  " + JSON.stringify(x)).join(",\n") + "\n]\n";
mkdirSync(out, { recursive: true });
writeFileSync(new URL("characters.json", out), list(people));
writeFileSync(new URL("known.json", out), list([...known.values()].map((k) => ({ team: k.team, from: [...k.from].sort() }))));
const used = new Set([...known.values()].flatMap((k) => k.team));
console.log(id, people.length, "characters,", people.filter((p) => !p.element).map((p) => p.id).join(" ") || "none", "without facts;", known.size, "teams; in none:", people.filter((p) => !used.has(p.id)).map((p) => p.id).join(" "));
console.log("  names not found:", [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25).map((x) => x.join(" ")).join(", "));
