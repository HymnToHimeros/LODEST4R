// Looks at a game after somebody was added, before it goes to the server: what has changed, and whether it is believable. Ends with 1 if it isn't.
// "Look again" is for things that are odd but possible: go through the abilities once more, and hand it in if they are right.
// Usage: node logic/tools/changed.ts <game> <that game's folder as it was before> <who is new, with commas>
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fit, type Mine } from "../core/own.ts";
import { peaks, reach, type Strength } from "../core/teams.ts";
import { open } from "./accounts.ts";

const [, , game = "", before = "", who = ""] = process.argv, { data: d, table: t } = await open(game), fresh = who.split(",").filter(Boolean), people = new Map(d.people.map((p) => [p.id, p])), faults: string[] = [], odd: string[] = [], key = (s: string[]) => [...s].sort().join("+");
const alive = (s: string[]) => (d.rules.alive ?? [0.77, 0.92, 1])[Math.min(2, s.reduce((a, id) => a + (people.get(id)?.stays ?? 0), 0))]!, value = (s: Strength) => s.dps * alive(s.team), top = (l: Strength[]) => l.reduce((a, s) => Math.max(a, value(s)), 0);
const old = JSON.parse(readFileSync(join(before, "strengths.json"), "utf8")) as Strength[], was = new Map(old.map((s) => [key(s.team), s])), all = d.strengths, pc = (x: number) => `${Math.round(x * 100)}%`, best = top(old.filter((s) => !s.team.some((id) => fresh.includes(id) || people.get(id)?.unreleased)));

// Nobody who was there before fights differently because somebody else has come.
const both = all.filter((s) => was.has(key(s.team))).map((s) => ({ s, by: s.dps / was.get(key(s.team))!.dps - 1 })), moved = both.filter((x) => Math.abs(x.by) > 0.05).sort((a, b) => Math.abs(b.by) - Math.abs(a.by));
console.log(`${game}: ${old.length} teams before, ${all.length} now. ${moved.length} of the old ones changed by more than 5%.`); for (const { s, by } of moved.slice(0, 8)) console.log(`  ${s.team.join("+")} ${by > 0 ? "+" : ""}${pc(by)}`);
const gone = old.filter((s) => !all.some((x) => key(x.team) === key(s.team))); if (gone.length) console.log(`${gone.length} teams from before are gone: ${gone.slice(0, 12).map((s) => s.team.join("+")).join(", ")}`); if (gone.length > old.length * 0.02) faults.push("Too many teams from before are gone.");
if (moved.length > both.length * 0.03) faults.push("Too many old teams have changed. Only the newcomers should have.");
for (const k of d.known) if (!all.some((s) => key(s.team) === key(k.team))) { faults.push(`The known team ${k.team.join("+")} wasn't played.`); break; }

for (const id of fresh) {
  const p = people.get(id); if (!p) { faults.push(`${id} isn't among the characters that can be in a team.`); continue; }
  const mine = all.filter((s) => s.team.includes(id)).sort((a, b) => value(b) - value(a)), lead = mine.filter((s) => s.lead === id), help = mine.filter((s) => s.lead !== id), mate = (s: Strength) => s.team.filter((x) => x !== id).join(", ");
  const share = (s?: Strength) => (s ? `${pc(value(s) / best)} of the best damage there was, ${pc(reach(d, value(s) / best))} on the page, with ${mate(s)}` : "none");
  console.log(`\n${p.name}${p.unreleased ? " (not out yet)" : ""}: in ${mine.length} teams\n  as main damage: ${share(lead[0])}\n  as a helper: ${share(help[0])}`); for (const s of mine.slice(0, 8)) console.log(`    ${pc(value(s) / best)} ${s.team.join("+")} (${s.lead}, ${s.by})`);
  if (!mine.length) { console.log("  They only come up in ideas. That is right for somebody weak and wrong for somebody new and strong."); if ((p.rarity ?? 5) >= 5) odd.push(`${p.name} has five stars and no team of their own. Collect teams that others play.`); }
  else if (value(mine[0]!) > best * 1.15) faults.push(`${p.name} makes a team ${pc(value(mine[0]!) / best - 1)} stronger than everything before. That is too good to believe until somebody can say why.`);
  else if ((p.rarity ?? 5) >= 5 && value(mine[0]!) < best * 0.4) odd.push(`${p.name}'s best team only does ${pc(value(mine[0]!) / best)} of the best damage. For somebody new with five stars that is probably a mistake in their abilities.`);
  const own = t.own[id] ?? t.own[`${id}/lead`] ?? t.own[`${id}/help`]; if (!own) faults.push(`Nobody has measured what gear does for ${p.name}. Run own.ts.`);
  else { const bare: Mine = { id, name: p.name, rarity: p.rarity ?? 5, level: t.facts.top[0], rank: 0 }, f = fit(t, id, bare, !!t.own[`${id}/lead`], true); console.log(`  without any gear ${pc(f.left)} of a well built one`); }
}
const now = peaks(d); console.log(`\nThe strongest team: ${Math.round(now.all)}, before ${Math.round(best)}.`);
if (odd.length) console.log(`\nLook again:\n${odd.map((f) => `- ${f}`).join("\n")}`);
console.log(faults.length ? `\nDON'T HAND THIS IN:\n${faults.map((f) => `- ${f}`).join("\n")}` : "\nNothing unbelievable."); process.exit(faults.length ? 1 : 0);
