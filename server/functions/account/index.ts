// Accounts of LODEST4R: making one, letting a phone in, getting back in with the recovery code, a new password, and erasing everything.
//
// Neither the name nor the password ever arrives here. `who` is worked out from the name and `pass` from the password, on the person's own device.
// Everything else a device does goes straight to the database, through the doors in server/database/100_accounts.sql and what comes after it.

declare const Deno: { env: { get(name: string): string | undefined }; serve(answer: (req: Request) => Promise<Response>): void };

const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] as string);
/** An ending that can never belong to anybody, so no mail can go anywhere. */
const mail = (who: string) => `${who}@name.lodest4r.invalid`;

class No extends Error { constructor(readonly status: number, text: string) { super(text); } }
type Bag = Record<string, unknown>;

const OPEN = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST", "access-control-max-age": "86400" };
const say = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...OPEN, "cache-control": "no-store" } });

async function ask(path: string, { method = "POST", body, as = KEY, agent }: { method?: string; body?: unknown; as?: string; agent?: string } = {}) {
  const r = await fetch(BASE + path, { method, headers: { apikey: KEY, authorization: `Bearer ${as}`, "content-type": "application/json", ...(agent && { "user-agent": agent }) }, ...(body !== undefined && { body: JSON.stringify(body) }) });
  const text = await r.text();
  return { ok: r.ok, status: r.status, data: (text ? JSON.parse(text) : null) as Bag | null };
}
/** One of the doors that only the server itself may open. */
async function door<T>(name: string, more: Bag = {}): Promise<T> {
  const r = await ask(`/rest/v1/rpc/${name}`, { body: more });
  if (!r.ok) throw new No(r.status === 507 ? 507 : 500, r.status === 507 ? "The server has no room for new accounts right now." : "Something went wrong on the server. Try again.");
  return r.data as T;
}

const sum = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** Counts tries by where they come from. The address itself is never written down, and its sum changes every day. */
async function notTooOften(req: Request, what: string, most: number, minutes: number) {
  const from = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  if (!(await door<boolean>("account_try", { what, who: await sum(`${KEY} ${new Date().toISOString().slice(0, 10)} ${from}`), most, minutes }))) throw new No(429, "That was tried too often. Wait a while and try again.");
}

const pass = ({ access_token, refresh_token, expires_in }: Bag) => ({ token: access_token, again: refresh_token, until: Date.now() + Number(expires_in) * 1000 });
/** Signs somebody in with what was worked out from their password. Nothing if it is the wrong one. */
async function signIn(email: string, password: string, agent?: string) {
  const r = await ask("/auth/v1/token?grant_type=password", { body: { email, password }, agent });
  if (r.status === 429) throw new No(429, "That was tried too often. Wait a while and try again.");
  return r.ok ? r.data! : null;
}

const read = (sent: string): Bag | null => { try { return JSON.parse(sent) as Bag; } catch { return null; } };
const text = (b: Bag, name: string, shape: RegExp) => {
  const v = b[name];
  if (typeof v !== "string" || !shape.test(v)) throw new No(400, "That couldn't be read.");
  return v;
};
const WHO = /^[0-9a-f]{40}$/, WORD = /^[A-Za-z0-9_-]{43}$/, BOX = /^[A-Za-z0-9+/=_-]{40,800}$/;
/** The keys as they are kept: locked with the password, and locked with the recovery code. */
const locksOf = (b: Bag) => {
  const l = b.locks as Bag;
  if (typeof l !== "object" || !l) throw new No(400, "That couldn't be read.");
  return { pass: text(l, "pass", BOX), code: text(l, "code", BOX) };
};

/** Puts a new password in place. For a moment both locks are there, so whatever breaks off, one of the two passwords still opens everything. */
async function change(id: string, locks: { pass: string; code: string }, password: string) {
  const had = await door<Bag>("account_locks_of", { id });
  await door("account_relock", { id, locks: { ...locks, was: had.pass } });
  // The database lets nobody else set a password, not even a device that is signed in.
  await door("account_permit", { id });
  const r = await ask(`/auth/v1/admin/users/${id}`, { method: "PUT", body: { password } });
  if (!r.ok) throw new No(500, "The new password couldn't be saved. The old one still works.");
  await door("account_relock", { id, locks });
}

/** Who is asking, for everything that can't be taken back. A pass isn't enough for it: it has to come from a password typed just now. */
async function me(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const r = await ask("/auth/v1/user", { method: "GET", as: token });
  if (!r.ok || !r.data?.id) throw new No(401, "This device is signed out.");
  const { amr } = JSON.parse(atob(token.split(".")[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { amr?: { method: string; timestamp: number }[] };
  if (!amr?.some((a) => a.method === "password" && Date.now() / 1000 - a.timestamp < 300)) throw new No(403, "Type your password again.");
  return r.data.id as string;
}

const DOES: Record<string, (b: Bag, req: Request, agent: string) => Promise<unknown>> = {
  async make(b, req, agent) {
    const email = mail(text(b, "who", WHO)), password = text(b, "pass", WORD), locks = locksOf(b), proof = await sum(text(b, "proof", WORD));
    await notTooOften(req, "make", 5, 1440);
    const made = await ask("/auth/v1/admin/users", { body: { email, password, email_confirm: true, user_metadata: { ticket: await door<string>("account_ticket") } } });
    if (made.status === 422) throw new No(409, "This name is taken. Pick another one.");
    if (!made.ok) throw new No(500, "The account couldn't be made. Try again.");
    const id = made.data!.id as string;
    try {
      await door("account_new", { id, locks, proof });
      return { session: pass((await signIn(email, password, agent))!) };
    } catch (e) {
      // Half an account would keep the name for good.
      await ask(`/auth/v1/admin/users/${id}`, { method: "DELETE" });
      throw e;
    }
  },

  /** One more device, with the code another one shows. */
  async join(b, req, agent) {
    await notTooOften(req, "join", 30, 10);
    const [it] = await door<{ email: string; box: string }[]>("invite_use", { id: text(b, "id", WORD) });
    if (!it) throw new No(404, "This code was used already, or it ran out. Make a new one.");
    const link = await ask("/auth/v1/admin/generate_link", { body: { type: "magiclink", email: it.email } });
    const got = link.ok ? await ask("/auth/v1/verify", { body: { type: "magiclink", token_hash: link.data!.hashed_token }, agent }) : link;
    if (!got.ok || !got.data?.access_token) throw new No(500, "That didn't work. Make a new code and try again.");
    return { session: pass(got.data), box: it.box };
  },

  /** The keys behind the recovery code, for somebody who has it. */
  async look(b, req) {
    await notTooOften(req, "code", 20, 60);
    const [it] = await door<{ locks: Bag }[]>("account_by_proof", { email: mail(text(b, "who", WHO)), proof: await sum(text(b, "proof", WORD)) });
    if (!it) throw new No(404, "This name and this code don't belong together.");
    return { code: it.locks.code };
  },

  /** A new password for somebody with the recovery code. Every device that was signed in is out after it. */
  async recover(b, req, agent) {
    const email = mail(text(b, "who", WHO)), password = text(b, "pass", WORD), locks = locksOf(b);
    await notTooOften(req, "code", 20, 60);
    const [it] = await door<{ id: string }[]>("account_by_proof", { email, proof: await sum(text(b, "proof", WORD)) });
    if (!it) throw new No(404, "This name and this code don't belong together.");
    await change(it.id, locks, password);
    await door("account_devices_end", { id: it.id });
    const got = await signIn(email, password, agent);
    if (!got) throw new No(500, "The new password is in place. Sign in with it.");
    return { session: pass(got) };
  },

  /** Every device is out after it, this one too: the sign-in service lets nobody stay. It signs in again with the new password. */
  async repass(b, req) {
    const id = await me(req);
    await change(id, locksOf(b), text(b, "pass", WORD));
    await door("account_devices_end", { id });
    return {};
  },

  /** A new recovery code. The old one is worth nothing after it. */
  async recode(b, req) {
    const id = await me(req);
    await door("account_relock", { id, locks: locksOf(b), proof: await sum(text(b, "proof", WORD)) });
    return {};
  },

  /** Everything of this person, for good. It looks afterwards whether anything is left. */
  async erase(_, req) {
    const id = await me(req);
    await ask(`/auth/v1/admin/users/${id}`, { method: "DELETE" });
    if (await door<number>("account_left", { id })) throw new No(500, "Not everything could be erased. Try again.");
    return { left: 0 };
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: OPEN });
  try {
    const sent = req.method === "POST" ? await req.text() : "";
    const body = read(sent.length < 20_000 ? sent : "");
    const does = typeof body?.do === "string" && Object.hasOwn(DOES, body.do) ? DOES[body.do] : undefined;
    if (!body || !does) throw new No(400, "That couldn't be read.");
    return say(await does(body, req, (req.headers.get("user-agent") ?? "").slice(0, 300)));
  } catch (e) {
    if (e instanceof No) return say({ error: e.message }, e.status);
    // Never more than this: what went wrong could name somebody.
    console.error(e instanceof Error ? e.name : "trouble");
    return say({ error: "Something went wrong on the server. Try again." }, 500);
  }
});

// Each function stands alone: its names are its own.
export {};
