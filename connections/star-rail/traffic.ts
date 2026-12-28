import { changed, readPulls, readWho, type Connection, type Job, type LivePull, type LiveWho, type Reading } from "../../app/core/connection";
import { readRelicFile } from "./file";

/** What the listener tells while the game runs. Whatever it hasn't heard yet is null. */
interface Live { who?: LiveWho | null; jade?: number | null; special?: number | null; pass?: number | null; power?: number | null; reserve?: number | null; training?: number | null; warps?: LivePull[] | null }

/** The game's own numbers for the banners. The one for beginners isn't kept. */
const BANNERS: Record<number, string> = { 1: "stellar", 2: "character", 3: "light-cone", 5: "fate-character", 6: "fate-light-cone" };
const WALLET = { jade: "jade", "special-pass": "special", pass: "pass" } as const;

export function readLive(live: unknown, job: Job): Reading {
  const l = (live ?? {}) as Live, now = Date.now();
  const wallet = Object.fromEntries(Object.entries(WALLET).flatMap(([id, k]) => (changed(job, k, l[k]) ? [[id, l[k]!]] : [])));
  const stamina = (["power", "reserve"] as const).flatMap((k) => (changed(job, k, l[k]) ? [{ staminaId: k, value: l[k]!, at: now }] : []));
  return {
    ...readWho(l.who ?? undefined), ...readPulls(l.warps ?? undefined, BANNERS, job), wallet, stamina,
    ...(changed(job, "training", l.training) && { done: [{ itemId: "training", count: Math.floor(l.training! / 100) }] }),
  };
}

/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "star-rail-traffic", everyMinutes: Infinity, helper: "trafficstarrail", readFile: readRelicFile, readLive };
export default traffic;
