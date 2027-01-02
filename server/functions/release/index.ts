// New versions of the program: signs them, and puts them where every LODEST4R looks.
//
// Signing is only done for the build on GitHub. GitHub gives each of its runs a paper that says whose run it is, and nobody else can write one.
// So there is no key on GitHub, in this repository or with anybody. It lies in the server's vault (server/database/008_updates.sql).
// Putting a version out takes a ticket, as every other thing that is handed in here does. A build may only put one into a corner of its own, to try it.
// server/tools/release.mjs does the asking.

declare const Deno: { env: { get(name: string): string | undefined }; serve(answer: (req: Request) => Promise<Response>): void };

const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] as string);

/** The repository by its number, so that another one that gets its name one day is nobody. */
const REPO = "1514022545", FLOW = "HymnToHimeros/LODEST4R/.github/workflows/build.yml@", GITHUB = "https://token.actions.githubusercontent.com", FOR = "lodest4r-release";
/** How many versions stay there. */
const KEEP = 3;

class No extends Error { constructor(readonly status: number, text: string) { super(text); } }
type Bag = Record<string, unknown>;
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function own<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T | null> {
  const r = await fetch(BASE + path, { method, headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "application/json", ...headers }, ...(body !== undefined && { body: JSON.stringify(body) }) });
  const text = await r.text();
  if (!r.ok) { console.error(path.split("?")[0], r.status); return null; }
  return (text ? JSON.parse(text) : null) as T | null;
}

const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const base64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const words = (t: string) => new TextEncoder().encode(t);
const join = (...all: Uint8Array[]): Uint8Array<ArrayBuffer> => { const out = new Uint8Array(new ArrayBuffer(all.reduce((n, a) => n + a.length, 0))); let at = 0; for (const a of all) { out.set(a, at); at += a.length; } return out; };
const hex = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(t.match(/../g) ?? [], (h) => parseInt(h, 16));

/** Which run of our build is asking, or nothing if it is none. */
async function build(paper: string): Promise<string | null> {
  const [head, body, seal] = paper.split(".");
  if (!head || !body || !seal) return null;
  try {
    const h = JSON.parse(new TextDecoder().decode(bytes(head))) as Bag, c = JSON.parse(new TextDecoder().decode(bytes(body))) as Bag, now = Date.now() / 1000;
    if (h.alg !== "RS256") return null;
    const { keys } = (await (await fetch(`${GITHUB}/.well-known/jwks`, { signal: AbortSignal.timeout(20_000) })).json()) as { keys: (JsonWebKey & { kid?: string })[] };
    const k = keys.find((x) => x.kid === h.kid);
    if (!k) return null;
    const key = await crypto.subtle.importKey("jwk", { kty: k.kty, n: k.n, e: k.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(seal), words(`${head}.${body}`)))) return null;
    const ours = c.iss === GITHUB && c.aud === FOR && c.repository_id === REPO && String(c.workflow_ref).startsWith(FLOW) && c.runner_environment === "github-hosted";
    return ours && Number(c.exp) > now && Number(c.nbf ?? 0) < now + 60 && /^\d{1,20}$/.test(String(c.run_id)) ? String(c.run_id) : null;
  } catch { return null; }
}

/** The key of the vault, and what everybody may know of it. Written the way minisign does, because that is what the program reads. */
async function signer() {
  const seed = await own<string>("POST", "/rest/v1/rpc/update_key", {});
  if (!seed || !/^[0-9a-f]{64}$/.test(seed)) throw new No(500, "The key isn't there.");
  const key = await crypto.subtle.importKey("pkcs8", join(hex("302e020100300506032b657004220420"), hex(seed)), "Ed25519", true, ["sign"]);
  const open = bytes(((await crypto.subtle.exportKey("jwk", key)) as JsonWebKey).x!), id = new Uint8Array(await crypto.subtle.digest("SHA-256", open)).slice(0, 8);
  const sign = async (b: Uint8Array<ArrayBuffer>) => new Uint8Array(await crypto.subtle.sign("Ed25519", key, b));
  return { open: btoa(`untrusted comment: minisign public key of LODEST4R\n${base64(join(words("Ed"), id, open))}\n`), id, sign };
}

const read = (b: Bag, name: string, shape: RegExp) => { const v = b[name]; if (typeof v !== "string" || !shape.test(v)) throw new No(400, `"${name}" is missing or not in order.`); return v; };
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, FILE = /^LODEST4R_\d{1,4}\.\d{1,4}\.\d{1,4}(-[a-z]{1,20})?\.exe$/;
const newer = (a: string, b: string) => { const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]]; return (x[0]! - y[0]! || x[1]! - y[1]! || x[2]! - y[2]!) > 0; };

const list = async (folder: string) => (await own<{ name: string }[]>("POST", "/storage/v1/object/list/updates", { prefix: folder, limit: 1000 })) ?? [];
const away = (files: string[]) => (files.length ? own("DELETE", "/storage/v1/object/updates", { prefixes: files }) : null);

Deno.serve(async (req) => {
  try {
    if (req.method === "GET") return say({ key: (await signer()).open });
    if (req.method !== "POST") return say({}, 404);
    const sent = await req.text(), b = (sent.length < 20_000 && sent ? JSON.parse(sent) : {}) as Bag;
    const ticket = req.headers.get("x-ticket"), paper = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    const run = ticket ? null : await build(paper);
    if (ticket ? (await own("POST", "/rest/v1/rpc/holder", {}, { "x-ticket": ticket })) !== "claude" : !run) return say({ error: "You can't do that here." }, 403);
    /** A build only ever gets to its own corner. */
    const place = run ? `trial/${run}` : "live";

    if (b.do === "sign") {
      if (!run) return say({ error: "Only the build on GitHub gets something signed." }, 403);
      const version = read(b, "version", VERSION), file = read(b, "file", FILE), sum = hex(read(b, "blake2b", /^[0-9a-f]{128}$/)), { id, sign } = await signer();
      const seal = await sign(sum), note = `timestamp:${Math.floor(Date.now() / 1000)}\tfile:${file}\tversion:${version}\tbuild:${run}`;
      const whole = await sign(join(seal, words(note)));
      return say({ signature: btoa(`untrusted comment: signature of LODEST4R\n${base64(join(words("ED"), id, seal))}\ntrusted comment: ${note}\n${base64(whole)}\n`) });
    }
    if (b.do === "door") {
      const to = await own<{ url: string }>("POST", `/storage/v1/object/upload/sign/updates/${place}/${read(b, "file", FILE)}`, {}, { "x-upsert": "true" });
      if (!to) throw new No(500, "There is no way in right now.");
      return say({ address: `${BASE}/storage/v1${to.url}` });
    }
    if (b.do === "announce") {
      const version = read(b, "version", VERSION), file = read(b, "file", FILE), signature = read(b, "signature", /^[A-Za-z0-9+/=]{100,2000}$/), notes = read(b, "notes", /^[^\0]{0,2000}$/);
      if (!atob(signature).includes(`\tversion:${version}\t`)) throw new No(400, "That signature is for another version.");
      const there = await list(place);
      if (!there.some((f) => f.name === file)) throw new No(400, "The file isn't there yet.");
      if (!run && there.some((f) => f.name === "latest.json")) {
        const now = await own<{ version: string }>("GET", `/storage/v1/object/updates/${place}/latest.json`);
        if (!now || !newer(version, now.version)) throw new No(409, `${now?.version ?? "An unknown version"} is out already. A new one needs a higher number.`);
      }
      const url = `${BASE}/storage/v1/object/public/updates/${place}/${file}`;
      if (!(await own("POST", `/storage/v1/object/updates/${place}/latest.json`, { version, notes, pub_date: new Date().toISOString(), platforms: { "windows-x86_64": { url, signature } } }, { "x-upsert": "true", "cache-control": "max-age=60" }))) throw new No(500, "It couldn't be written down.");
      if (!run) {
        const old = there.map((f) => f.name).filter((n) => FILE.test(n)).sort((x, y) => (newer(x.slice(9, -4), y.slice(9, -4)) ? -1 : 1)).slice(KEEP);
        await away(old.map((n) => `live/${n}`));
      }
      return say({ out: version, at: `${BASE}/storage/v1/object/public/updates/${place}/latest.json` });
    }
    if (b.do === "sweep" && run) {
      await away((await list(place)).map((f) => `${place}/${f.name}`));
      return say({ swept: true });
    }
    return say({ error: "There is no such thing to do." }, 400);
  } catch (e) {
    if (e instanceof No) return say({ error: e.message }, e.status);
    console.error(e instanceof Error ? e.name : "trouble");
    return say({ error: "Something went wrong on the server." }, 500);
  }
});

// Each function stands alone: its names are its own.
export {};
