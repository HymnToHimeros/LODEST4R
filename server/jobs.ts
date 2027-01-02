import { checkIn } from "./check-in";
import { gather } from "./gather";
import { leaks } from "./leaks/job";
import type { Ask } from "./source";
import { Store, type Env } from "./store";

// Everything the server does by itself. The clock in the database starts a job by its name, and proves with a key that it is the clock.

export interface Work { store: Store; ask: Ask; now: number; /** When to stop taking on more. */ until: number; more: Record<string, unknown> }
type Job = (w: Work) => Promise<Record<string, unknown>>;

const MOST = 20_000_000;
const ask: Ask = async (url, { method = "GET", headers = {}, body } = {}) => {
  if (!url.startsWith("https://")) throw new Error("Only encrypted addresses are read.");
  const r = await fetch(url, { method, headers: { "user-agent": "Mozilla/5.0 (compatible; reader/1.0)", "accept-language": "en", ...headers }, ...(body !== undefined && { body }), signal: AbortSignal.timeout(25_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`${new URL(url).host} answered ${r.status}.`); }
  if (Number(r.headers.get("content-length") ?? 0) > MOST) { await r.body?.cancel(); throw new Error(`${new URL(url).host} sent far too much.`); }
  return r.text();
};

/** Hands out addresses for writing large files into the open folder. They are written down in the database, and only the server and Claude can read them there. */
const doors: Job = async ({ store, now, more }) => {
  const files = (Array.isArray(more.files) ? more.files : []).filter((f): f is string => typeof f === "string" && /^[a-z0-9-]+(\/[a-z0-9-]+)*\.(json|txt|webp|png|jpg)$/.test(f)).slice(0, 50);
  for (const file of files) await store.write("doors", { file, address: await store.door(file), until: new Date(now + 2 * 3_600_000).toISOString() }, "on_conflict=file");
  return { files: files.length };
};

export const JOBS: Record<string, Job> = { gather, leaks, doors, "check-in": checkIn };

const answer = (status: number, said: unknown) => new Response(JSON.stringify(said), { status, headers: { "content-type": "application/json" } });

export const jobs = (env: Env) => async (req: Request): Promise<Response> => {
  const key = req.headers.get("x-job-key") ?? "";
  if (req.method !== "POST" || !/^[0-9a-f]{64}$/.test(key)) return answer(404, {});
  const store = Store.from(env);
  if (!(await store.call<boolean>("is_clock", { key }))) return answer(404, {});
  const more = (await req.json().catch(() => ({}))) as Record<string, unknown>, job = String(more.job), now = Date.now();
  const run = JOBS[job];
  if (!run) return answer(400, { trouble: "There is no such job." });
  let ok = true, said: string | null = null, numbers: Record<string, unknown> = {};
  try { numbers = await run({ store, ask, now, until: now + 100_000, more }); if (typeof numbers.trouble === "string") said = numbers.trouble; }
  catch (e) { ok = false; said = String(e instanceof Error ? e.message : e).slice(0, 500); }
  await store.write("runs", { job, began: new Date(now).toISOString(), ended: new Date().toISOString(), ok, said, numbers }).catch(() => undefined);
  return answer(ok ? 200 : 500, { ok, said, numbers });
};
