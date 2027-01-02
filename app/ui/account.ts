import { useEffect, useReducer } from "preact/hooks";
import type { Host, Store } from "../core/host";
import { Keeper } from "../core/sync/keeper";
import { available } from "./catalog";

// What the windows need of the person's LODEST4R account. The account itself is in app/core/sync.

/** The page a phone opens, wherever it is (app/web). What stands behind the # never leaves the phone.
 *  Empty while there is no such page: then nothing in the program offers it, and a phone is shown LODEST4R over the Wi-Fi alone. */
export const PAGE: string = "";

export interface Device { id: string; here: boolean; what: string; since: string; seen: string }
/** A game login the server may use, and what came of it the last time. */
export interface Left { slot: string; site: string; what: string[]; given: string; said: string | null; ok: boolean | null; trouble: string | null }
export interface Look { made: string; devices: Device[]; logins: Left[]; /** The days one can go back to, newest first. */ days: string[]; size: number }

const MINUTE = 60_000;
/** Somebody looks at it, or it stands behind a game. */
const every = () => (document.hidden ? 5 * MINUTE : MINUTE);
/** Games that come with LODEST4R aren't sent along. Every device takes them from here. */
export const shelf = (id: string) => available.find((p) => p.id === id);
export const keeperFor = (store: Store, { account }: Pick<Host, "account">) => account && new Keeper(store, account, shelf, every);

/** Keeps this device and the account in step for as long as the window is there, and draws again whenever that stands differently. */
export function useKeeper(keeper?: Keeper) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!keeper) return;
    const off = keeper.subscribe(() => redraw(undefined as never));
    void keeper.open().then(() => keeper.tick(), () => {});
    const t = setInterval(() => void keeper.tick(), 3000);
    // Whoever comes back wants to see what another device did meanwhile.
    const back = () => {
      // A phone stops everything soon after somebody puts it away, so what was typed goes at once.
      if (document.hidden ? keeper.changed() : Date.now() - keeper.last > 3000) void keeper.turn();
    };
    addEventListener("focus", back);
    addEventListener("online", back);
    document.addEventListener("visibilitychange", back);
    return () => { off(); clearInterval(t); removeEventListener("focus", back); removeEventListener("online", back); document.removeEventListener("visibilitychange", back); };
  }, [keeper]);
}

/** What a device says about itself, in words. */
export function deviceName(agent: string): string {
  if (agent.startsWith("LODEST4R (Windows)")) return "Windows computer";
  if (/iPhone/.test(agent)) return "iPhone";
  if (/iPad/.test(agent)) return "iPad";
  if (/Android/.test(agent)) return /Mobile/.test(agent) ? "Android phone" : "Android tablet";
  // A tablet of Apple's calls itself a Mac.
  if (/Macintosh/.test(agent)) return "iPad or Mac";
  return /Windows/.test(agent) ? "Browser on Windows" : "Another device";
}
