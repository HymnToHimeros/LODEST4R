import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { Store, type Host, type Newer } from "../app/core/host";
import { named, Updates } from "../app/ui/update";

const HOUR = 3_600_000;
function setUp(update: Partial<NonNullable<Host["update"]>> = {}) {
  let text: string | null = null, asked = 0;
  const host = {
    load: async () => ({ text, previous: null }), save: async (t: string) => { text = t; return true; }, onOtherSave: () => {},
    update: { look: async () => { asked++; return { version: "1.0.2", notes: "One\nTwo" } as Newer | null; }, go: async () => {}, was: async () => null, ...update },
  } as unknown as Host;
  const store = new Store(host);
  return { store, host, updates: new Updates(store, host), asked: () => asked, saved: () => text };
}

describe("a newer version of the program", () => {
  it("is called 1.0 for everybody, whatever it counts up to inside", () => {
    expect(["1.0.0", "1.0.1", "1.0.12", "1.1.0"].map(named)).toEqual(["1.0", "1.0", "1.0", "1.1"]);
  });

  it("is looked for at the start and every six hours, and never while a game is open or the server is switched off", async () => {
    const { store, updates, asked } = setUp();
    await updates.tick(true, 0 + HOUR);
    expect(asked()).toBe(0);
    await updates.tick(false, HOUR);
    await updates.tick(false, 6 * HOUR);
    expect([asked(), updates.found?.version]).toEqual([1, "1.0.2"]);
    await updates.tick(true, 8 * HOUR);
    expect(asked()).toBe(1);
    await updates.tick(false, 8 * HOUR);
    expect(asked()).toBe(2);
    await store.do({ do: "settings", change: { server: false } });
    await updates.tick(false, 30 * HOUR);
    expect(asked()).toBe(2);
    // The button asks all the same.
    await updates.look(31 * HOUR);
    expect(asked()).toBe(3);
  });

  it("says nothing by itself when the server doesn't answer, and says it to whoever pressed the button", async () => {
    const { updates } = setUp({ look: async () => { throw new Error("The LODEST4R server didn't answer."); } });
    await updates.tick(false, HOUR);
    expect([updates.trouble, updates.found]).toEqual(["", null]);
    await updates.look();
    expect(updates.trouble).toContain("didn't answer");
  });

  it("saves what was just typed before it begins, and can be tried again when it fails", async () => {
    let before: string | null = null, tries = 0;
    const s = setUp({ go: async (share) => { tries++; share(40); before = s.saved(); throw new Error("Genshin Impact is open."); } });
    await s.updates.look();
    void s.store.do({ do: "settings", change: { opening: false } });
    await s.updates.go();
    expect(JSON.parse(before!).settings.opening).toBe(false);
    expect([s.updates.share, s.updates.trouble, s.updates.found?.version]).toEqual([null, "Genshin Impact is open.", "1.0.2"]);
    // What was found may be out of date by now, so it is looked for anew.
    await s.updates.go();
    expect([tries, s.asked()]).toEqual([2, 2]);
    // A game that was in the way is closed, so nothing is said about it any more.
    await s.updates.tick(false);
    expect(s.updates.trouble).toBe("");
  });

  it("tells how the last update went", async () => {
    for (const [worked, words] of [[true, "up to date"], [false, "didn't go through"]] as const) {
      const { store, updates } = setUp({ was: async () => ({ from: "1.0.1", worked }) });
      await updates.begin();
      expect(store.notice).toContain(words);
    }
  });

  it("carries the same number everywhere", () => {
    const read = (f: string) => readFileSync(f, "utf8"), v = JSON.parse(read("package.json")).version as string;
    expect(JSON.parse(read("app/shell/tauri.conf.json")).version).toBe(v);
    expect(/^version = "(.+)"$/m.exec(read("app/shell/Cargo.toml"))![1]).toBe(v);
    expect(/name = "lodest4r"\nversion = "(.+)"/.exec(read("app/shell/Cargo.lock").replaceAll("\r", ""))![1]).toBe(v);
  });
});

describe("the server's side of it", () => {
  const BASE = "https://server.invalid", RUN = "777";
  let answer!: (req: Request) => Promise<Response>, github!: CryptoKeyPair;
  const files = new Map<string, unknown>();
  const b64 = (v: unknown) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
  const paper = async (change: object = {}, by = github.privateKey) => {
    const now = Math.floor(Date.now() / 1000);
    const text = `${b64({ alg: "RS256", kid: "one" })}.${b64({ iss: "https://token.actions.githubusercontent.com", aud: "lodest4r-release", repository_id: "1514022545", workflow_ref: "HymnToHimeros/LODEST4R/.github/workflows/build.yml@refs/heads/x", runner_environment: "github-hosted", run_id: RUN, exp: now + 300, nbf: now - 5, ...change })}`;
    return `${text}.${Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", by, new TextEncoder().encode(text))).toString("base64url")}`;
  };
  const ask = async (body: object, headers: Record<string, string>) => { const r = await answer(new Request(`${BASE}/functions/v1/release`, { method: "POST", headers, body: JSON.stringify(body) })); return { ...(await r.json()) as Record<string, string>, status: r.status } as { status: number; [k: string]: unknown } & { signature?: string; address?: string; error?: string }; };
  const build = async (body: object, change = {}) => ask(body, { authorization: `Bearer ${await paper(change)}` }), ticket = { "x-ticket": "good" };

  beforeAll(async () => {
    const kind = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
    github = await crypto.subtle.generateKey(kind, true, ["sign", "verify"]);
    const open = await crypto.subtle.exportKey("jwk", github.publicKey), was = globalThis.fetch;
    Object.assign(globalThis, {
      Deno: { env: { get: (n: string) => ({ SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: "key" })[n] }, serve: (f: typeof answer) => { answer = f; } },
      fetch: async (url: string, init?: RequestInit) => {
        if (!String(url).startsWith(BASE)) return String(url).endsWith("/.well-known/jwks") ? Response.json({ keys: [{ ...open, kid: "one" }] }) : was(url, init);
        const path = String(url).slice(BASE.length), body = init?.body ? JSON.parse(String(init.body)) : undefined, at = "/storage/v1/object/updates/";
        if (path.endsWith("/update_key")) return Response.json("11".repeat(32));
        if (path.endsWith("/holder")) return new Headers(init?.headers).get("x-ticket") === "good" ? Response.json("claude") : Response.json({}, { status: 403 });
        if (path.startsWith("/storage/v1/object/list/")) return Response.json([...files.keys()].filter((f) => f.startsWith(`${body.prefix}/`)).map((f) => ({ name: f.slice(body.prefix.length + 1) })));
        if (path.startsWith("/storage/v1/object/upload/sign/updates/")) return Response.json({ url: `/object/upload/sign/updates/${path.slice(39)}?token=t` });
        if (init?.method === "DELETE") { for (const f of body.prefixes) files.delete(f); return Response.json([]); }
        if (init?.method === "POST") { files.set(path.slice(at.length), body); return Response.json({}); }
        return Response.json(files.get(path.slice(at.length)));
      },
    });
    await import("../server/functions/release/index");
  });

  it("signs only what our own build made, in the way the program checks it", async () => {
    const program = Buffer.from("a program"), blake2b = createHash("blake2b512").update(program).digest("hex"), what = { do: "sign", version: "1.0.2", file: "LODEST4R_1.0.2.exe", blake2b };
    for (const change of [{ repository_id: "1" }, { aud: "other" }, { iss: "https://else.invalid" }, { exp: 5 }, { workflow_ref: "HymnToHimeros/LODEST4R/.github/workflows/other.yml@x" }, { runner_environment: "self-hosted" }]) expect((await build(what, change)).status).toBe(403);
    const other = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
    expect((await ask(what, { authorization: `Bearer ${await paper({}, other.privateKey)}` })).status).toBe(403);
    expect((await ask(what, ticket)).status).toBe(403);
    expect((await ask(what, {})).status).toBe(403);

    const { signature } = await build(what), [, seal, note, whole] = Buffer.from(signature!, "base64").toString().split("\n");
    const pub = Buffer.from(((await (await answer(new Request(BASE))).json()) as { key: string }).key, "base64").toString().split("\n")[1]!, raw = Buffer.from(pub, "base64"), s = Buffer.from(seal!, "base64");
    const key = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: raw.subarray(10).toString("base64url") }, format: "jwk" });
    expect([raw.subarray(0, 2).toString(), s.subarray(0, 2).toString(), s.subarray(2, 10).equals(raw.subarray(2, 10))]).toEqual(["Ed", "ED", true]);
    expect(verify(null, Buffer.from(blake2b, "hex"), key, s.subarray(10))).toBe(true);
    const words = note!.replace("trusted comment: ", "");
    expect(words).toContain("\tversion:1.0.2\t");
    expect(verify(null, Buffer.concat([s.subarray(10), Buffer.from(words)]), key, Buffer.from(whole!, "base64"))).toBe(true);
  });

  it("lets a build only into its own corner, and puts out only what is newer", async () => {
    files.clear();
    const sign = async (version: string) => (await build({ do: "sign", version, file: `LODEST4R_${version}.exe`, blake2b: "ab".repeat(64) })).signature!;
    const out = async (version: string, signature: string) => ask({ do: "announce", version, file: `LODEST4R_${version}.exe`, signature, notes: "New" }, ticket);
    expect((await build({ do: "door", file: "LODEST4R_1.0.2.exe" })).address).toContain(`/updates/trial/${RUN}/LODEST4R_1.0.2.exe`);
    expect((await ask({ do: "door", file: "../x.exe" }, ticket)).status).toBe(400);
    expect((await ask({ do: "door", file: "LODEST4R_1.0.2.exe" }, { "x-ticket": "bad" })).status).toBe(403);
    expect((await out("1.0.2", await sign("1.0.2"))).error).toContain("isn't there yet");
    for (const v of ["1.0.1", "1.0.2", "1.0.9", "1.0.10"]) {
      files.set(`live/LODEST4R_${v}.exe`, 1);
      expect((await out(v, await sign(v))).status).toBe(200);
    }
    expect([...files.keys()].sort()).toEqual(["live/LODEST4R_1.0.10.exe", "live/LODEST4R_1.0.2.exe", "live/LODEST4R_1.0.9.exe", "live/latest.json"]);
    expect((files.get("live/latest.json") as { version: string }).version).toBe("1.0.10");
    expect((await out("1.0.9", await sign("1.0.9"))).status).toBe(409);
    files.set("live/LODEST4R_1.0.11.exe", 1);
    expect((await out("1.0.11", await sign("1.0.10"))).error).toContain("another version");
    // Cleaning up after a trial leaves everything else alone.
    files.set(`trial/${RUN}/latest.json`, {});
    await build({ do: "sweep" });
    expect([...files.keys()].some((f) => f.startsWith("trial"))).toBe(false);
    expect(files.has("live/latest.json")).toBe(true);
    expect((await ask({ do: "sweep" }, ticket)).status).toBe(400);
  });
});
