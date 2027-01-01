// Passes two public maps on to a phone. Their websites answer everybody without a login, but a browser only lets their own pages read the answer. A program on a PC has no such limit.
//
// Only somebody with a LODEST4R account is served, only these addresses are ever asked, and nothing about the person goes along.
// How often somebody asked is counted for a day, under a sum that is another one tomorrow. What they asked for is never written down.

declare const Deno: { env: { get(name: string): string | undefined }; serve(answer: (req: Request) => Promise<Response>): void };

const BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? (Object.values(JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"))[0] as string);

const MAY = ["https://sg-public-api.hoyolab.com/common/map_user/ys_obc/", "https://sg-act-public-api-static.hoyolab.com/common/srmap/sr_map/v1/map/"];
/** What the app reads of a pin. The rest, such as who drew it and when, is most of a list of 90,000. */
const PIN = ["id", "label_id", "x_pos", "y_pos", "area_id", "related_jump_id"];
/** More than anybody looks at in a day. */
const MOST = 600;

const OPEN = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type", "access-control-allow-methods": "POST", "access-control-max-age": "86400" };
const no = (status: number, error: string) => Response.json({ error }, { status, headers: OPEN });
const own = (path: string, as: string, body?: unknown) => fetch(BASE + path, { method: body ? "POST" : "GET", headers: { apikey: KEY, authorization: `Bearer ${as}`, "content-type": "application/json" }, ...(body !== undefined && { body: JSON.stringify(body) }) });

const sum = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The address in its plain form, or nothing if it isn't one of the maps. */
function allowed(text: unknown): string | null {
  try {
    const u = new URL(String(text));
    return !u.username && !u.port && MAY.some((m) => u.href.startsWith(m)) ? u.href : null;
  } catch { return null; }
}
const near = (v: unknown) => (typeof v === "number" ? Math.round(v * 100) / 100 : v);
function smaller(text: string): string {
  const it = JSON.parse(text) as { retcode?: number; message?: string; data?: { point_list?: Record<string, unknown>[] } | null };
  const all = it.data?.point_list;
  if (!all) return text;
  return JSON.stringify({ retcode: it.retcode, message: it.message, data: { point_list: all.map((p) => Object.fromEntries(PIN.filter((k) => p[k] !== undefined).map((k) => [k, near(p[k])]))) } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: OPEN });
  try {
    const sent = req.method === "POST" ? await req.text() : "", url = allowed(sent.length < 2000 && sent ? (JSON.parse(sent) as { url?: unknown }).url : "");
    if (!url) return no(404, "That isn't passed on.");
    const who = await own("/auth/v1/user", req.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""), me = who.ok ? ((await who.json()) as { id?: string }).id : undefined;
    if (!me) return no(401, "This device is signed out.");
    const counted = await own("/rest/v1/rpc/account_try", KEY, { what: "maps", who: await sum(`${KEY} ${new Date().toISOString().slice(0, 10)} ${me}`), most: MOST, minutes: 1440 });
    if (!counted.ok || !(await counted.json())) return no(429, "That was asked too often today.");
    const r = await fetch(url, { headers: { "user-agent": "LODEST4R" }, redirect: "error", signal: AbortSignal.timeout(40_000) });
    if (!r.ok) return no(502, `The website answered with error ${r.status}.`);
    return new Response(smaller(await r.text()), { headers: { ...OPEN, "content-type": "application/json", "cache-control": "no-store" } });
  } catch (e) {
    console.error(e instanceof Error ? e.name : "trouble");
    return no(502, "The website couldn't be reached.");
  }
});

// Each function stands alone: its names are its own.
export {};
