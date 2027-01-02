// What has changed since these files were made: takes in newer team data from our server, and says who is new in the games and who has come out.
// Usage: node logic/tools/news.ts [folder for the server's files, otherwise a temporary one]
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GAMES, type Shelf } from "../games.ts";
import { open } from "./accounts.ts";
import type { Person } from "../core/teams.ts";

const SHELF = "https://hydvptmlrpbrufzwyxss.supabase.co/storage/v1/object/public/open/logic", LISTS = "https://static.nanoka.cc", logic = join(import.meta.dirname, "..");
const KEY: Record<string, string> = { genshin: "gi", "star-rail": "hsr", zenless: "zzz", "wuthering-waves": "ww" };
/** The heroes, who have many forms here and one or two there, and who isn't made for teams. */
const SKIP = new Set(["manekin", "manekina", "aether", "lumine", "traveler", "rover", "trailblazer", "wise", "belle"]);
const words = (name: string) => name.replace(/<[^>]+>/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/([a-z])(\d)/g, "$1 $2").match(/[a-z0-9]+/g) ?? [];
/** Who stands in which list under which name: first those whose names have the same words, then those where one name is a part of the other ("Jane" and "Jane Doe"). */
function pairs(theirs: string[], ours: string[]): Map<string, string> {
  const free = new Map(ours.map((n) => [n, new Set(words(n))])), got = new Map<string, string>(), same = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x)), part = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x)) || [...b].every((x) => a.has(x));
  for (const fits of [same, part]) for (const n of theirs) if (!got.has(n)) for (const [o, w] of free) if (fits(new Set(words(n)), w)) { got.set(n, o); free.delete(o); break; }
  return got;
}
const ask = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${url} said ${r.status}`); return r.text(); };
/** Everybody in the list, and those who have abilities here and can be in a team. */
const listed = (game: string) => JSON.parse(readFileSync(join(logic, game, "characters.json"), "utf8")) as Person[], people = async (game: string) => (await open(game)).data.people;

// First whatever an earlier run has handed to the server.
const made = JSON.parse(readFileSync(join(logic, "made.json"), "utf8")) as Record<string, { made: string }>, shelf = JSON.parse(await ask(`${SHELF}/index.json`)) as Partial<Shelf>, to = process.argv[2] ?? mkdtempSync(join(tmpdir(), "logic-")); mkdirSync(to, { recursive: true });
const newer = GAMES.filter((g) => shelf[g] && shelf[g].made > (made[g]?.made ?? "")); for (const g of newer) writeFileSync(join(to, `${g}.json`), await ask(`${SHELF}/${g}.json`));
console.log(newer.length ? `The server has newer files of ${newer.join(", ")}.` : "These files are as new as the server's.");
if (newer.length) { const r = spawnSync("node", [join(import.meta.dirname, "pack.ts"), "unpack", to], { encoding: "utf8" }); console.log((r.stdout + r.stderr).trim()); if (r.status) process.exit(1); }

const versions = JSON.parse(await ask(`${LISTS}/manifest.json`)) as Record<string, { live: string; latest: string; /** Who is new in the newest version or has other abilities in it. */ new?: { character?: number[] } }>;
for (const game of GAMES) {
  const ours = await people(game), early = ours.filter((p) => p.unreleased), k = KEY[game], rest = listed(game).filter((p) => !ours.some((o) => o.id === p.id)), waits = rest.filter((p) => p.waits), bare = rest.filter((p) => !p.waits).map((p) => p.name);
  console.log(`\n== ${game}: ${ours.length} characters${early.length ? `. Not out yet, as far as these files know: ${early.map((p) => `${p.name}${p.out ? ` (${p.out})` : ""}`).join(", ")}` : ""}`);
  for (const p of waits) console.log(`Nothing to do for ${p.name}: ${p.waits}`);
  if (bare.length) console.log(`In the list, and without abilities here yet: ${bare.join(", ")}`);
  if (!k) { console.log(`Nobody publishes lists for this game. Look on the web who is new. These are in: ${ours.map((p) => p.name).join(", ")}`); continue; }
  const v = versions[k]!, rows = async (x: string) => JSON.parse(await ask(`${LISTS}/${k}/${x}/character.json`)) as Record<string, Record<string, unknown>>, live = await rows(v.live), all = v.latest === v.live ? live : await rows(v.latest), known = pairs(Object.values(all).map((x) => String(x.en ?? "")), [...ours, ...waits].map((p) => p.name));
  for (const [id, x] of Object.entries(all)) {
    const name = String(x.en ?? ""), nameless = !name || /[{}]|^\.+$/.test(name), about = [x.rank, x.element, x.damageType, x.baseType, x.weapon ?? x.type].filter((y) => y !== undefined && y !== "" && typeof y !== "object").join(" ");
    if (nameless ? !live[id] && !waits.some((p) => SKIP.has(p.name.split(" ")[0]!.toLowerCase())) : !known.has(name) && !SKIP.has(name.toLowerCase())) console.log(`new: ${nameless ? "the game's main character" : name}, number ${id} (${about}), ${live[id] ? "already out" : `only in the test version ${v.latest}`}`);
  }
  const among = (list: typeof live, p: Person) => Object.values(list).some((x) => known.get(String(x.en ?? "")) === p.name);
  for (const p of early) { const from = among(live, p) ? v.live : v.latest; if (p.seen && p.seen !== from) console.log(`read from ${p.seen}, now in ${from}: ${p.name}. See what has changed: node logic/tools/kit.ts ${game} "${p.name}" since ${p.seen}`); }
  const today = new Date().toISOString().slice(0, 10), played = new Set((await open(game)).data.known.flatMap((t) => t.team)); for (const p of ours) if (p.out && p.out <= today && !played.has(p.id)) console.log(`out since ${p.out}, and no guide's team is known yet: ${p.name}. Look for some.`);
  // Older characters get other abilities now and then. Ours stay as they are until that version runs.
  const moved = new Set((v.new?.character ?? []).filter((id) => live[id] && all[id]).map((id) => known.get(String(all[id]!.en ?? "")))), list = (x: Person[]) => x.map((p) => p.name).join(", ");
  const coming = ours.filter((p) => !p.unreleased && !p.until && v.latest !== v.live && moved.has(p.name)), due = ours.filter((p) => p.until && p.until !== v.live);
  if (coming.length) console.log(`abilities change with the next version: ${list(coming)}. Nothing to correct yet, only write down "until": "${v.live}" for them.`);
  for (const p of due) console.log(`abilities have changed with ${v.live}: ${p.name}. Correct them now and take "until" away: node logic/tools/kit.ts ${game} "${p.name}" since ${p.until}`);
  for (const p of early) if (!p.out && among(live, p)) console.log(`in the running version: ${p.name}. Look up the day they come out. If it has come, take "unreleased" away, otherwise write it down as "out".`);
}
