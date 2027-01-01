// The way back to the PC for the page on the phone. Everywhere else there is none, and the screens talk to Windows directly.

const KEY = "lodest4r-key";
const here = "document" in globalThis && document.documentElement.hasAttribute("data-phone");

/** The key from the code. It stays in the address too, so a page put on the home screen still has it. */
function findKey() {
  const given = location.hash.slice(1);
  try {
    if (/^[0-9a-f]{32}$/.test(given)) { localStorage.setItem(KEY, given); return given; }
    return localStorage.getItem(KEY) ?? "";
  } catch { return given; }
}

export class Refused extends Error {}

const key = here ? findKey() : "";
async function ask(path: string, more: RequestInit = {}): Promise<Response> {
  let r: Response;
  try { r = await fetch(path, { ...more, headers: { "x-key": key } }); } catch { throw new Error("Your PC isn't answering."); }
  if (r.ok) return r;
  const said = await r.json().then((j: { error?: string }) => j.error, () => undefined) ?? `Your PC answered with error ${r.status}.`;
  throw r.status === 401 ? new Refused(said) : new Error(said);
}
const query = (of: Record<string, string | number | boolean>) => new URLSearchParams(Object.entries(of).map(([k, v]): [string, string] => [k, String(v)])).toString();

export interface News { made: number; turn: number; /** The title of the game in front. */ front: string | null; /** Everything, or null if nothing changed since `made`. */ state: unknown }

export const far = here ? {
  key,
  /** Waits until there is something newer. */
  news: async (made: number, turn: number, signal: AbortSignal): Promise<News> => (await ask(`/state?${query({ made, turn })}`, { signal })).json(),
  /** Gives back the number of the first state in which it shows. */
  act: async (actions: unknown[]): Promise<number> => ((await (await ask("/do", { method: "POST", body: JSON.stringify(actions) })).json()) as { made: number }).made,
  picture: async (url: string, width: number, height: number) => (await ask(`/picture?${query({ url, width, height })}`)).arrayBuffer(),
  kept: async (name: string, url: string, days: number, form = false) => (await ask(`/kept?${query({ name, url, days, form })}`)).arrayBuffer(),
} : undefined;
