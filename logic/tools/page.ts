// Makes the trial page: every team already worked out, so the page itself does no maths beyond sorting.
// Usage: node logic/tools/page.ts <where to put it>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { best, kits } from "../genshin/index.ts";
import { sets } from "../genshin/gear.ts";
import { data } from "../genshin/numbers.ts";
import { without } from "../genshin/score.ts";

const SAY: Record<string, string> = { sword: "sword combo", spear: "spear attacks", plain: "normal attacks", normals: "normal attacks", judgment: "water beam", arrow: "charged arrow", absorb: "charged attack" };
const STAT: Record<string, string> = { atk: "attack", hp: "health", em: "elemental mastery", er: "energy recharge", cr: "crit rate", cd: "crit damage" };
const REACTION: Record<string, string> = { vaporize: "Vaporize", overload: "Overloaded", "electro-charged": "Electro-Charged", swirl: "Swirl", bloom: "Bloom", hyperbloom: "Hyperbloom", burgeon: "Burgeon", burning: "Burning", aggravate: "Aggravate", spread: "Spread", crystallize: "Crystallize" };
const pc = (n: number) => `${Math.round(n * 100)}%`;
const big = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const teams = best(kits.map((k) => k.id)).map(({ detail: { team, result: r }, strength }) => {
  const lose = team.map((m, i) => (m.build.field ? null : Math.round(without(team, i, r.setups, strength) * 100)));
  const good: string[] = [], weak: string[] = [];
  const key = lose.reduce<number>((a, x, i) => ((x ?? -99) > (lose[a] ?? -99) ? i : a), 0);
  good.push(`${team[key]!.kit.name} matters most. Without them the team loses ${lose[key]}%.`);
  const eaten = (r.fight.reactions.hyperbloom ?? 0) > 5 || (r.fight.reactions.burgeon ?? 0) > 5;
  const main = Object.entries(r.fight.reactions).filter(([k, n]) => REACTION[k] && n >= 5 && k !== "crystallize" && k !== "burning" && !(k === "bloom" && eaten)).sort((x, y) => y[1] - x[1]).slice(0, 2);
  if (main.length) good.push(`${main.map(([k, n], i) => `${REACTION[k]} about ${Math.round(n)} times${i ? "" : " a round"}`).join(", ")}.`);
  const heals = team.filter((m) => m.kit.comfort?.some((c) => c.startsWith("heals"))), shields = team.filter((m) => m.kit.comfort?.includes("shield"));
  if (heals.length) good.push(`${heals.map((m) => m.kit.name).join(" and ")} heal${heals.length > 1 ? "" : "s"}.`);
  if (shields.length) good.push(`${shields.map((m) => m.kit.name).join(" and ")} shield${shields.length > 1 ? "" : "s"}.`);
  if (!heals.length && !shields.length) weak.push("Nobody heals or shields, so you have to dodge well.");
  team.forEach((m, i) => {
    const s = r.setups[i]!;
    if (s.ready < 0.97) weak.push(`${m.kit.name}'s burst is ready only about ${pc(s.ready)} of the time.`);
    else if (s.needEr > 1.95) weak.push(`${m.kit.name} needs about ${Math.round(s.needEr * 20) * 5}% energy recharge.`);
    if (lose[i] !== null && lose[i]! < 6 && !m.kit.comfort?.length) weak.push(`${m.kit.name} adds little here, only ${Math.max(0, lose[i]!)}%.`);
  });
  // The reactions of Dendro with Pyro are where we were furthest from gcsim.
  if (team.some((m) => m.kit.id === "nahida") && team.some((m) => m.kit.element === "pyro")) weak.push("Less certain than most. This mix of Dendro and Pyro may be rated too high.");
  const order: string[] = [];
  r.fight.order.forEach((o, i) => {
    const name = team[o.who]!.kit.name, move = SAY[o.move] ?? o.move, before = r.fight.order[i - 1];
    if (before?.who === o.who) { const parts = order.at(-1)!.split(", "); if (parts.at(-1)!.replace(/^.*: /, "") !== move) order[order.length - 1] += `, ${move}`; } else order.push(`${name}: ${move}`);
  });
  return {
    m: team.map((x) => x.kit.id), s: Math.round(strength), l: lose, d: r.share.map((x) => Math.round(x * 100)), good, weak, order,
    b: team.map((x, i) => [x.build.role, data.weapons[x.build.weapon]!.name, sets[x.build.sets]!.name, [r.setups[i]!.sands, r.setups[i]!.goblet, r.setups[i]!.circlet].map((y) => (STAT[y] ? big(STAT[y]) : `${big(y)} damage`)).join(", ")]),
  };
});
const people = kits.map((k) => ({ id: k.id, name: k.name, el: k.element, rarity: k.rarity, unsure: k.unsure ?? [] })).sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name));
const core = stripTypeScriptTypes(readFileSync(new URL("../core/rank.ts", import.meta.url), "utf8")).replace(/^export /gm, "");
const html = readFileSync(new URL("../page/index.html", import.meta.url), "utf8").replace("/*CORE*/", () => core).replace("/*DATA*/", () => `const PEOPLE=${JSON.stringify(people)};\nconst TEAMS=${JSON.stringify(teams)};`);
const out = process.argv[2]!;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, html);
console.log(teams.length, "teams,", Math.round(html.length / 1024), "KB");
