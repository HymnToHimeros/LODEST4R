import type { accountServer } from "./account-server";

const BASE = "https://server.invalid";

/** Runs server/functions/maps here, with the made-up server behind it. `outside` is how it reaches everything else. */
export async function mapsFunction(server: Pick<ReturnType<typeof accountServer>, "sessions">, outside: (url: string, init?: RequestInit) => Promise<Response>): Promise<(req: Request) => Promise<Response>> {
  let answer!: (req: Request) => Promise<Response>;
  const tries = new Map<string, number>();
  Object.assign(globalThis, {
    Deno: { env: { get: (name: string) => ({ SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: "key" })[name] }, serve: (f: typeof answer) => { answer = f; } },
    fetch: async (url: string, init?: RequestInit) => {
      if (!String(url).startsWith(BASE)) return outside(String(url), init);
      const as = new Headers(init?.headers).get("authorization")!.replace(/^Bearer ?/, ""), me = server.sessions.get(as);
      if (String(url).endsWith("/auth/v1/user")) return Response.json(me ? { id: me.who } : { msg: "no" }, { status: me ? 200 : 403 });
      const { who, most } = JSON.parse(String(init!.body)) as { who: string; most: number };
      tries.set(who, (tries.get(who) ?? 0) + 1);
      return Response.json(tries.get(who)! <= most);
    },
  });
  await import("../server/functions/maps/index");
  return answer;
}
