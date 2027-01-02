// Hands data to the server that the app reads, for Claude. The ticket comes from "select public.ticket('claude')" and is good for an hour.
//   TICKET=… node hand-in.mjs list <game> <list> <items.json>         a short list, which the app always has. Replaces what Claude said about it before.
//   TICKET=… node hand-in.mjs list <game> <list> <items.json> add     only adds or changes these items
//   TICKET=… node hand-in.mjs file <lists/genshin-shops.json> <file>  a long list or other data, which the app fetches when somebody needs it
//   TICKET=… node hand-in.mjs lists <game> <folder>                   everything that server/tables/renew.ts has made for a game
//   TICKET=… node hand-in.mjs piece <game.json>                       a newer piece of a game. Apps take it by themselves if only the last number of its version went up
//   node hand-in.mjs newest <game> <game.json>                        puts the server's newest piece of a game into that file, if it is newer than what is there
//   node hand-in.mjs look <game> [list]                               what the app gets right now
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const AT = "https://hydvptmlrpbrufzwyxss.supabase.co";
// Not a secret: it only says which project is meant. The ticket is what opens anything.
const DOOR = "sb_publishable_vTFHqy5ZqabHfyTZaTDK7w_3w_2p3D7";
const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];

/** What a game calls its long lists, where that is something else. */
const WORDS = { "star-rail": { quests: "missions" }, zenless: { quests: "commissions" }, "wuthering-waves": { achievements: "trophies" }, endfield: { achievements: "medals" } };

const stop = (why) => { console.log(why); process.exit(1); };
const ask = async (name, body) => {
  const r = await fetch(`${AT}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: DOOR, ...(process.env.TICKET && { "x-ticket": process.env.TICKET }), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
  const text = await r.text();
  if (!r.ok) stop(`The server said ${r.status}: ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
};
const pieces = async (game) => (await ask("live", { game, only_list: "pieces" })).lists.pieces?.items ?? [];
const at = (game, line) => `games/${game}-${line.replace(".", "-")}.json`;
/** Above 0 if `a` is the newer version. */
const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split(".").map(Number)); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };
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
async function hand(game, name, items, whole) {
  const wrong = [];
  if (!GAMES.includes(game)) stop(`The game has to be one of ${GAMES.join(", ")}.`);
  if (!/^[a-z][a-z-]*$/.test(name ?? "")) stop("The list needs a name in small letters.");
  if (!Array.isArray(items) || !items.length) stop("There is nothing in it, so nothing was changed.");
  items.forEach((x, i) => { if (typeof x?.id !== "string" || !x.id || typeof x.name !== "string" || !x.name) wrong.push(i); });
  if (wrong.length) stop(`Everything needs an id and a name. Look at number ${wrong.slice(0, 20).join(", ")}, counted from 0.`);
  const ids = new Set(), twice = items.filter((x) => ids.size === ids.add(x.id).size).map((x) => x.id);
  if (twice.length) stop(`There twice: ${twice.slice(0, 20).join(", ")}`);
  console.log(JSON.stringify(await ask("hand_in", { game, list: name, items, whole })));
}
const [what, a, b, c, d] = process.argv.slice(2);

if (what === "list") await hand(a, b, read(c), d !== "add");
else if (what === "lists") {
  const mine = readdirSync(b).flatMap((f) => { const [, game, name] = /^([a-z-]+)\.([a-z-]+)\.json$/.exec(f) ?? []; return game === a ? [name] : []; });
  if (!mine.includes("gives")) stop(`There are no lists for ${a} in ${b}.`);
  for (const name of mine) if (name !== "gives") await put(`lists/${a}-${name}.json`, read(`${b}/${a}.${name}.json`));
  // What there is of them in short, so that the app can say "1,924 achievements" and offer them before it has fetched any.
  const words = { shops: "offers", ...WORDS[a] }, longer = ["achievements", "quests", "shops", "events"].filter((n) => mine.includes(n)).map((n) => { const all = read(`${b}/${a}.${n}.json`); return { id: n, name: words[n] ?? n, count: all.length, parts: new Set(all.map((x) => x.part ?? "")).size }; });
  if (longer.length) await hand(a, "longer", longer, true);
  // This one says which version they are from, so it comes last. If something fails before, the next run does it all again.
  // The server doesn't keep their order, so each says its place.
  await hand(a, "gives", read(`${b}/${a}.gives.json`).map((x, order) => ({ ...x, order })), true);
} else if (what === "file") await put(a, read(b));
else if (what === "piece") {
  const piece = read(a), [line] = /^\d+\.\d+(?=\.\d+$)/.exec(piece.version ?? "") ?? [];
  if (piece.schema !== 1 || !GAMES.includes(piece.id) || !line) stop("That isn't a game's own file, such as games/genshin/game.json.");
  const old = (await pieces(piece.id)).find((p) => p.id === line)?.name;
  if (old && newer(piece.version, old) <= 0) stop(`The server has ${old} already. Raise the last number of the version.`);
  await put(at(piece.id, line), piece);
  console.log(JSON.stringify(await ask("hand_in", { game: piece.id, list: "pieces", items: [{ id: line, name: piece.version }], whole: false })));
} else if (what === "newest") {
  if (!GAMES.includes(a) || !b) stop("Say which game, and which file to put it into.");
  const [top] = (await pieces(a)).sort((x, y) => newer(y.name, x.name)), here = read(b).version;
  if (!top || newer(top.name, here) <= 0) console.log(`${a}: ${here} is the newest already.`);
  else {
    // The open folder may hand out what it had for up to five minutes, unless the address is a new one.
    const r = await fetch(`${AT}/storage/v1/object/public/open/${at(a, top.id)}?as=${top.name}`, { signal: AbortSignal.timeout(40_000) }), text = await r.text();
    if (!r.ok || JSON.parse(text).version !== top.name) stop(`The server's ${top.name} can't be read right now. Try again in a few minutes.`);
    writeFileSync(b, `${JSON.stringify(JSON.parse(text), null, 2)}\n`);
    console.log(`${a}: ${top.name} from the server instead of ${here}.`);
  }
} else if (what === "look") {
  const { lists } = await ask("live", { game: a, ...(b && { only_list: b }) });
  for (const [name, l] of Object.entries(lists)) console.log(`${name}: ${l.items.length}${b ? `\n${JSON.stringify(l.items, null, 1)}` : ` · ${l.items.slice(0, 4).map((x) => x.name).join(" · ")}`}`);
} else stop("Say list, lists, file, piece, newest or look.");
