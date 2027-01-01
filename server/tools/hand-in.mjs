// Hands data to the server that the app reads, for Claude. The ticket comes from "select public.ticket('claude')" and is good for an hour.
//   TICKET=… node hand-in.mjs list <game> <list> <items.json>         a short list, which the app always has. Replaces what Claude said about it before.
//   TICKET=… node hand-in.mjs list <game> <list> <items.json> add     only adds or changes these items
//   TICKET=… node hand-in.mjs file <lists/genshin-shops.json> <file>  a long list or other data, which the app fetches when somebody needs it
//   TICKET=… node hand-in.mjs piece <game.json>                       a newer piece of a game. Apps take it by themselves if only the last number of its version went up
//   node hand-in.mjs look <game> [list]                               what the app gets right now
import { readFileSync } from "node:fs";

const AT = "https://hydvptmlrpbrufzwyxss.supabase.co";
// Not a secret: it only says which project is meant. The ticket is what opens anything.
const DOOR = "sb_publishable_vTFHqy5ZqabHfyTZaTDK7w_3w_2p3D7";
const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];

const stop = (why) => { console.log(why); process.exit(1); };
const ask = async (name, body) => {
  const r = await fetch(`${AT}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: DOOR, ...(process.env.TICKET && { "x-ticket": process.env.TICKET }), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
  const text = await r.text();
  if (!r.ok) stop(`The server said ${r.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
};
const read = (file) => { try { return JSON.parse(readFileSync(file, "utf8")); } catch (e) { return stop(`${file} can't be read: ${e.message}`); } };
async function put(file, data) {
  const text = JSON.stringify(data);
  let to = null;
  for (let n = 0; !to && n < 15; n++) { to = await ask("open_door", { file }); if (!to) await new Promise((go) => setTimeout(go, 1500)); }
  if (!to) stop("The server gave no address for it.");
  const r = await fetch(to, { method: "PUT", headers: { "content-type": "application/json", "cache-control": "max-age=300" }, body: text, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) stop(`The server said ${r.status}: ${(await r.text()).slice(0, 300)}`);
  console.log(`${Math.round(Buffer.byteLength(text) / 1000)} KB are at ${AT}/storage/v1/object/public/open/${file}`);
}
const [what, a, b, c, d] = process.argv.slice(2);

if (what === "list") {
  const items = read(c), wrong = [];
  if (!GAMES.includes(a)) stop(`The game has to be one of ${GAMES.join(", ")}.`);
  if (!/^[a-z][a-z-]*$/.test(b ?? "")) stop("The list needs a name in small letters.");
  if (!Array.isArray(items) || !items.length) stop("There is nothing in it, so nothing was changed.");
  items.forEach((x, i) => { if (typeof x?.id !== "string" || !x.id || typeof x.name !== "string" || !x.name) wrong.push(i); });
  if (wrong.length) stop(`Everything needs an id and a name. Look at number ${wrong.slice(0, 20).join(", ")}, counted from 0.`);
  const ids = new Set(), twice = items.filter((x) => ids.size === ids.add(x.id).size).map((x) => x.id);
  if (twice.length) stop(`There twice: ${twice.slice(0, 20).join(", ")}`);
  console.log(JSON.stringify(await ask("hand_in", { game: a, list: b, items, whole: d !== "add" })));
} else if (what === "file") await put(a, read(b));
else if (what === "piece") {
  const piece = read(a), [line] = /^\d+\.\d+(?=\.\d+$)/.exec(piece.version ?? "") ?? [];
  if (piece.schema !== 1 || !GAMES.includes(piece.id) || !line) stop("That isn't a game's own file, such as games/genshin/game.json.");
  const old = (await ask("live", { game: piece.id })).lists.pieces?.items.find((p) => p.id === line)?.name, last = (v) => Number(v.split(".")[2]);
  if (old && last(old) >= last(piece.version)) stop(`The server has ${old} already. Raise the last number of the version.`);
  await put(`games/${piece.id}-${line.replace(".", "-")}.json`, piece);
  console.log(JSON.stringify(await ask("hand_in", { game: piece.id, list: "pieces", items: [{ id: line, name: piece.version }], whole: false })));
} else if (what === "look") {
  const { lists } = await ask("live", { game: a, ...(b && { only_list: b }) });
  for (const [name, l] of Object.entries(lists)) console.log(`${name}: ${l.items.length}${b ? `\n${JSON.stringify(l.items, null, 1)}` : ` · ${l.items.slice(0, 4).map((x) => x.name).join(" · ")}`}`);
} else stop("Say list, file, piece or look.");
