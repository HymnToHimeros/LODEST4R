// Turns the played fights into the strengths the ranking uses.
// Usage: node logic/tools/strengths.ts <results file>
import { readFileSync, writeFileSync } from "node:fs";
import type { Strength } from "../genshin/index.ts";
import { data, finds, fromSim, hash, write } from "./common.ts";

const gearNames: Record<string, string> = JSON.parse(readFileSync(new URL("../genshin/gear.json", import.meta.url), "utf8"));
const rows = new Map(readFileSync(process.argv[2]!, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.key, r]));
const out: Strength[] = [], missing: string[][] = [], unnamed = new Set<string>();
const name = (id: string) => gearNames[id] ?? (unnamed.add(id), id);
for (const team of [...data.known.map((k) => k.team), ...finds]) {
  const w = write(team);
  if (!w.length) { missing.push(team); continue; }
  const r = rows.get(hash(w));
  if (!r || !(r.dps > 0)) { console.log("not played:", team.join(", "), r?.error ?? ""); continue; }
  const who = Object.keys(r.rolls).map((s) => fromSim.get(s)!), all = r.per.reduce((a: number, b: number) => a + b, 0);
  // The one on the field comes first, the way players name their teams.
  const seat = who.map((_, i) => i).sort((a, b) => Number(who[b] === r.carry) - Number(who[a] === r.carry));
  out.push({
    team: seat.map((i) => who[i]!), dps: Math.round(r.dps / 100) * 100, lead: r.carry, share: seat.map((i) => Math.round((r.per[i] / all) * 100) / 100), by: "played",
    gear: Object.fromEntries(who.map((id) => { const g = r.gear[id]; return [id, [name(g.weapon), name(g.set), g.main]]; })),
    order: r.order.map((s: string) => fromSim.get(s)!).filter(Boolean),
  });
}
// Teams with somebody the calculator doesn't know yet are guessed from the played teams they share the most people with.
// With a main fighter we know, that fighter's teams count. Otherwise the best team of every fighter those partners also carry.
const middle = (l: number[]) => l.sort((a, b) => a - b)[(l.length - 1) >> 1]!, played = [...out];
const together = (s: Strength, team: string[]) => s.team.filter((x) => team.includes(x)).length;
for (const team of missing) {
  const own = [3, 2].map((n) => played.filter((s) => team.includes(s.lead) && together(s, team) === n)).find((l) => l.length);
  const best = new Map<string, number>();
  for (const s of played) if (together(s, team) >= 2) best.set(s.lead, Math.max(best.get(s.lead) ?? 0, s.dps));
  const near = own ? own.map((s) => s.dps) : best.size > 1 ? [...best.values()] : [];
  if (near.length) out.push({ team, dps: Math.round(middle(near) / 1000) * 1000, lead: own?.[0]!.lead ?? "", share: [], by: "guess" });
}
writeFileSync(new URL("../genshin/strengths.json", import.meta.url), "[\n" + out.map((s) => "  " + JSON.stringify(s)).join(",\n") + "\n]\n");
console.log(out.length, "teams,", out.filter((s) => s.by === "guess").length, "of them guessed; no strength for", data.known.length + finds.length - out.length, "; no name for", [...unnamed].join(" ") || "nothing");
