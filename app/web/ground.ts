import { SERVER } from "../core/live";
import type { Ground, Kept } from "../core/sync/keeper";
import { all, get, put } from "./shelf";

const KEPT = "kept", NOTE = "note/";

/** What the account needs on a phone. The key lies in the browser's own store in a form that not even this page can read out again. */
export const ground: Ground = {
  way: async (path, body, headers) => {
    const r = await fetch(`https://${SERVER}${path}`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(40_000) });
    return { status: r.status, text: await r.text() };
  },
  keep: (it) => put(KEPT, it),
  kept: async () => (await get<Kept>(KEPT)) ?? null,
  note: (of, text) => put(NOTE + of, text),
  notes: () => all<string>(NOTE),
};
