// For Claude's scheduled task (server/tasks/leaks.md). Fetches the leaks nobody has looked at yet, puts their pictures on sheets, and hands in what was seen.
//   TICKET=… node leaks.mjs get <folder> [how many]
//   TICKET=… node leaks.mjs put <folder>     reads <folder>/seen.json
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const SERVER = "https://hydvptmlrpbrufzwyxss.supabase.co/rest/v1/rpc/";
// Not a secret: it only says which project is meant. The ticket is what opens anything.
const DOOR = "sb_publishable_vTFHqy5ZqabHfyTZaTDK7w_3w_2p3D7";
const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
export const KINDS = ["Character", "Weapon", "Gear", "Banner", "Rewards", "Event", "Challenge", "Enemy", "Story", "World", "Leak"];
/** Pictures of one series that are shown on the sheets, and how many fit on a sheet. */
const OF_ONE = 6, A_SHEET = 9;

const [what, folder = "/tmp/leaks", most = "60"] = process.argv.slice(2);
const ask = async (name, body) => {
  const r = await fetch(SERVER + name, { method: "POST", headers: { apikey: DOOR, "x-ticket": process.env.TICKET ?? "", "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000) });
  const text = await r.text();
  if (!r.ok) throw new Error(`The server said ${r.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
};
const stop = (why) => { console.log(why); process.exit(1); };

async function get() {
  const list = await ask("leaks_unread", { most: Number(most) });
  mkdirSync(folder, { recursive: true });
  if (!list.length) return console.log("There is nothing new to look at.");
  const tiles = [], lost = new Map();
  const jobs = list.flatMap((s, i) => (s.pictures ?? []).slice(0, OF_ONE).map((url, k) => ({ url, name: `${i + 1}-${k + 1}`, i })));
  const queue = [...jobs];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) {
      try {
        // Telegram answers one in five with an error, and gives it out when it is asked again.
        let r = await fetch(j.url, { signal: AbortSignal.timeout(20_000) });
        for (let again = 0; !r.ok && again < 4; again++) { await new Promise((go) => setTimeout(go, 400)); r = await fetch(j.url, { signal: AbortSignal.timeout(20_000) }); }
        if (!r.ok) throw new Error(String(r.status));
        writeFileSync(`${folder}/${j.name}.jpg`, Buffer.from(await r.arrayBuffer()));
        tiles.push(j);
      } catch { lost.set(j.i, (lost.get(j.i) ?? 0) + 1); }
    }
  }));
  tiles.sort((a, b) => jobs.indexOf(a) - jobs.indexOf(b));
  const sheets = new Map();
  for (let n = 0; n * A_SHEET < tiles.length; n++) {
    const these = tiles.slice(n * A_SHEET, (n + 1) * A_SHEET), sheet = `${folder}/sheet-${String(n + 1).padStart(2, "0")}.jpg`;
    try {
      execFileSync("montage", [...these.flatMap((t) => ["-label", `#${t.name}`, `${folder}/${t.name}.jpg`]), "-tile", "3x", "-geometry", "500x500+6+6", "-background", "#111", "-fill", "white", "-pointsize", "22", "-quality", "82", sheet], { stdio: ["ignore", "ignore", "ignore"] });
      for (const t of these) sheets.set(t.i, [...new Set([...(sheets.get(t.i) ?? []), n + 1])]);
    } catch { console.log(`Sheet ${n + 1} could not be made, so look at the single pictures of ${these.map((t) => t.name).join(", ")}.`); }
  }
  writeFileSync(`${folder}/list.json`, JSON.stringify(list.map((s) => s.post)));
  const of = new Map(list.map((s, i) => [s.post, i + 1]));
  console.log(`${list.length} to look at, newest first. Single pictures are in ${folder}/<number>-<picture>.jpg\n`);
  list.forEach((s, i) => {
    const g = s.guess ?? {}, b = s.before;
    console.log(`#${i + 1}  ${s.at}${s.of ? `, from ${s.of}` : ""}${g.game ? `, guessed: ${[g.game, g.version, g.kind].filter(Boolean).join(" ")}` : ""}`);
    if (s.words) console.log(`   words: ${s.words.replace(/\s+/g, " ").slice(0, 900)}`);
    const n = (s.pictures ?? []).length;
    console.log(`   ${n ? `${n} picture${n > 1 ? "s" : ""}${sheets.has(i) ? ` on sheet ${sheets.get(i).join(" and ")}` : ""}` : "no pictures"}${s.videos ? `, ${s.videos} video${s.videos > 1 ? "s" : ""}, whose first frame is a picture` : ""}${lost.has(i) ? `, ${lost.get(i)} could not be fetched` : ""}`);
    if (b) console.log(`   right before it: ${of.has(b.post) ? `#${of.get(b.post)}` : `${b.post} ${[b.game, b.version, b.name ?? b.words].filter(Boolean).join(" ").replace(/\s+/g, " ").slice(0, 140)}`}${b.of ? `, from ${b.of}` : ""}, ${b.at}`);
  });
}

async function put() {
  const posts = JSON.parse(readFileSync(`${folder}/list.json`, "utf8")), seen = JSON.parse(readFileSync(`${folder}/seen.json`, "utf8")), wrong = [];
  const items = seen.map((s) => {
    const post = posts[s.n - 1], bad = (why) => wrong.push(`#${s.n}: ${why}`);
    if (!post) return bad("there is no such number");
    if (s.with !== undefined) {
      const other = typeof s.with === "number" ? posts[s.with - 1] : s.with;
      return other && Number(other.split("/")[1]) < Number(post.split("/")[1]) ? { post, with: other } : bad("it can only join an earlier one, which has a higher number here, or is named like Seele_Leaks/123");
    }
    if (s.other) return { post };
    if (s.hide) return { post, hide: true };
    if (!GAMES.includes(s.game)) bad(`game has to be one of ${GAMES.join(", ")}`);
    if (!KINDS.includes(s.kind)) bad(`kind has to be one of ${KINDS.join(", ")}`);
    if (s.version !== undefined && !/^\d{1,2}\.[\dx]$/.test(s.version)) bad("version has to look like 7.4, or be left out");
    if (!s.name || s.name.length > 80) bad("name has to have 1 to 80 letters");
    if (typeof s.note !== "string" || s.note.length > 700) bad("note has to have at most 700 letters");
    if (/https?:|t\.me|@\w/.test(`${s.name} ${s.note}`)) bad("no addresses or accounts in the words");
    return { post, game: s.game, kind: s.kind, name: s.name, note: s.note, ...(s.version && { version: s.version }), ...(s.spoiler && { spoiler: true }) };
  });
  const twice = seen.filter((s, i) => seen.findIndex((x) => x.n === s.n) !== i);
  if (twice.length) wrong.push(`there twice: ${twice.map((s) => `#${s.n}`).join(", ")}`);
  if (wrong.length) stop(`Nothing was handed in. Please correct:\n${wrong.join("\n")}`);
  const said = await ask("leaks_seen", { items });
  const missing = posts.map((_, i) => i + 1).filter((n) => !seen.some((s) => s.n === n));
  console.log(`${said.read} handed in.${missing.length ? ` Not described: ${missing.map((n) => `#${n}`).join(", ")}.` : ""}`);
}

if (what === "get") await get(); else if (what === "put") await put(); else stop("Say get or put.");
