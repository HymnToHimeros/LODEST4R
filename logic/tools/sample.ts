// Made-up answers for the sample page of the design: the real thing, worked out for a made-up account, cut short and without pictures.
//   node logic/tools/sample.ts
import { readFileSync, writeFileSync } from "node:fs";
import { advise, type Lift, type Told } from "../core/advise.ts";
import { thanksOf, trustOf } from "../core/says.ts";
import { GAMES } from "../games.ts";
import { account, open, reseed } from "./accounts.ts";

const out: Record<string, { teams: unknown[]; wished: unknown[] }> = {}, at = (path: string) => new URL(`../../${path}`, import.meta.url), cap = (x?: string) => x && x[0]!.toUpperCase() + x.slice(1);
for (const game of GAMES) {
  reseed(23);
  const g = await open(game), tones: Record<string, string> = JSON.parse(readFileSync(at(`games/${game}/game.json`), "utf8")).collection?.tones ?? {};
  let t!: Told; for (const x of advise(g.data, g.table, { ...account(game, g, game === "silver-palace" ? 11 : 16, 0.72), leaks: true })) t = x;
  const mate = (id: string) => { const x = t.mates[id]!, group = cap(x.element); return { id, name: x.name, rarity: x.rarity, ...(group ? { group, ...(tones[group] ? { tone: tones[group] } : {}) } : {}), ...(x.leaked ? { leaked: true } : {}) }; };
  const lifts = (l: Lift[]) => l.slice(0, 3).map((x) => ({ ...x, who: mate(x.who) })), site = (url: string) => ({ name: new URL(url).hostname.replace("www.", ""), url });
  const fighters = [...t.fighters].sort((x, y) => (y.best?.now ?? 0) - (x.best?.now ?? 0)).slice(0, 7), keep = new Set([...t.teams.slice(0, 4).map((x) => x.id), ...(t.pair ?? []), ...(t.pairOnce ?? []), t.byOnce[0], ...fighters.map((f) => f.best?.id)]);
  out[game] = {
    ...{ knows: t.knows, byOnce: t.byOnce.filter((x) => keep.has(x)), pair: t.pair, pairOnce: t.pairOnce, others: t.others.slice(0, 8).map(mate), mode: g.says.mode, trust: trustOf(g.data, g.says), thanks: thanksOf(g.data, g.says) },
    teams: t.teams.filter((x) => keep.has(x.id)).map(({ from, seats, ...x }) => ({ ...x, seats: seats.map((s) => ({ ...mate(s.id), ...s })), lifts: lifts(x.lifts), known: from.slice(0, 2).map(site) })),
    wished: t.wished.slice(0, 4).map((w) => ({ who: mate(w.id), from: w.from, to: w.to, more: w.more, with: w.with.map(mate), note: w.note })),
    fighters: fighters.map(({ best, ...f }) => ({ ...mate(f.id), ...f, ...(best ? { best: { ...best, with: best.with.map(mate) } } : {}), lifts: lifts(f.lifts), builds: f.builds.slice(0, 2).map((b) => ({ ...b, with: b.with.map(mate) })), swaps: f.swaps.slice(0, 2).map((s) => ({ ...s, list: s.list.slice(0, 3) })) })),
  } as (typeof out)[string];
}
writeFileSync(at("design/samples/teams.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.teams.length} teams, ${v.wished.length} wishes, ${Math.round(JSON.stringify(v).length / 1024)} KB`).join("\n"));
