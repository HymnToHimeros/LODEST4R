// Puts out a new version of LODEST4R. Every LODEST4R from 1.0.1 on finds it by itself and offers it to whoever uses it.
//
// For Claude, with the files of a green build (LODEST4R-installer and LODEST4R-seal) and a ticket, which comes from "select public.ticket('claude')" and is good for an hour:
//   TICKET=… node release.mjs out <installer.exe> <seal> <notes.txt>   notes: what is new, in plain words, one thing on each line
//   node release.mjs look                                            what is out right now
// For the build on GitHub alone, which proves itself with the paper GitHub gives it:
//   node release.mjs seal <installer.exe> <seal>                     has the server sign it, and writes the seal into that file
//   node release.mjs trial <installer.exe> <seal> [spoilt]           puts it into the build's own corner, to be tried. `spoilt` changes something in it first
//   node release.mjs sweep                                           empties that corner
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const AT = "https://hydvptmlrpbrufzwyxss.supabase.co", OUT = `${AT}/storage/v1/object/public/updates`;
const stop = (why) => { console.error(why); process.exit(1); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Who is asking: a ticket, or the paper GitHub writes for this very run. */
async function who() {
  if (process.env.TICKET) return { "x-ticket": process.env.TICKET };
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: token } = process.env;
  if (!url || !token) stop("There is neither a ticket nor a paper from GitHub.");
  const r = await fetch(`${url}&audience=lodest4r-release`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) stop(`GitHub gave no paper: ${r.status}`);
  return { authorization: `Bearer ${(await r.json()).value}` };
}
async function ask(body) {
  const r = await fetch(`${AT}/functions/v1/release`, { method: "POST", headers: { ...(await who()), "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const said = await r.json().catch(() => ({}));
  if (!r.ok) stop(`The server said ${r.status}: ${said.error ?? ""}`);
  return said;
}
/** The installer's name begins with the program's name and its number: LODEST4R_1.0.2_x64-setup.exe */
const versionOf = (file) => /^LODEST4R_(\d+\.\d+\.\d+)_/.exec(basename(file))?.[1] ?? stop(`${basename(file)} isn't named like an installer of LODEST4R.`);
const sum = (bytes) => createHash("blake2b512").update(bytes).digest();

/** The same checks the program makes. Gives back why not, or nothing. */
function wrong(bytes, seal, version) {
  const conf = JSON.parse(readFileSync(join(import.meta.dirname, "../../app/shell/tauri.conf.json"), "utf8"));
  const raw = Buffer.from(Buffer.from(conf.plugins.updater.pubkey, "base64").toString().split("\n")[1], "base64");
  const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: raw.subarray(10).toString("base64url") }, format: "jwk" });
  const [, one, note, two] = Buffer.from(seal, "base64").toString().split("\n"), s = Buffer.from(one, "base64"), words = note.replace("trusted comment: ", "");
  if (!verify(null, sum(bytes), key, s.subarray(10))) return "The seal doesn't belong to this file, or not to the key in the program.";
  if (!verify(null, Buffer.concat([s.subarray(10), Buffer.from(words)]), key, Buffer.from(two, "base64"))) return "Somebody changed what the seal says.";
  return words.split("\t").includes(`version:${version}`) ? "" : "The seal is for another version.";
}

async function put(file, bytes, seal, version, notes) {
  const { address } = await ask({ do: "door", file });
  const r = await fetch(address, { method: "PUT", headers: { "content-type": "application/octet-stream", "cache-control": "max-age=31536000" }, body: bytes, signal: AbortSignal.timeout(300_000) });
  if (!r.ok) stop(`The file wasn't taken: ${r.status} ${(await r.text()).slice(0, 300)}`);
  // Announced only once it can really be fetched, and is the same.
  return async (place) => {
    const back = await fetch(`${OUT}/${place}/${file}?at=${Date.now()}`, { signal: AbortSignal.timeout(300_000) });
    if (!back.ok || !Buffer.from(await back.arrayBuffer()).equals(bytes)) stop("What the server hands out isn't what was put there. Nothing was announced.");
    return ask({ do: "announce", version, file, signature: seal, notes });
  };
}

const [what, installer, seal, more] = process.argv.slice(2);
if (what === "look") {
  const r = await fetch(`${OUT}/live/latest.json?at=${Date.now()}`, { signal: AbortSignal.timeout(30_000) });
  console.log(r.ok ? JSON.stringify(await r.json(), null, 2) : "Nothing is out yet.");
} else if (what === "sweep") console.log(await ask({ do: "sweep" }));
else if (!["seal", "trial", "out"].includes(what) || !installer || !seal) stop("Say seal, trial, out, look or sweep, with the files they need.");
else {
  const version = versionOf(installer), bytes = readFileSync(installer);
  if (what === "seal") {
    const { signature } = await ask({ do: "sign", version, file: `LODEST4R_${version}.exe`, blake2b: sum(bytes).toString("hex") });
    const no = wrong(bytes, signature, version);
    if (no) stop(no);
    writeFileSync(seal, signature);
    console.log(`${version} is sealed.`);
  } else {
    const signature = readFileSync(seal, "utf8").trim(), no = wrong(bytes, signature, version);
    if (no) stop(no);
    if (what === "trial") {
      const spoilt = more === "spoilt", it = Buffer.from(bytes);
      if (spoilt) it[it.length >> 1] ^= 1;
      const announce = await put(`LODEST4R_${version}${spoilt ? "-spoilt" : ""}.exe`, it, signature, version, "A trial of the update\nNothing else is new");
      console.log(await announce(`trial/${process.env.GITHUB_RUN_ID}`));
      await wait(1000);
    } else {
      if (!process.env.TICKET) stop("Putting a version out takes a ticket.");
      const notes = readFileSync(more ?? stop("Say what is new, in a file."), "utf8").trim();
      if (!notes) stop("Say what is new.");
      const announce = await put(`LODEST4R_${version}.exe`, bytes, signature, version, notes);
      console.log(await announce("live"));
    }
  }
}
