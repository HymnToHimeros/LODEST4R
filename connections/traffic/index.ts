import { changed, readPulls, readWho, type Connection, type Job, type LivePull, type LiveWho, type Reading } from "../../app/core/connection";
import { readGood } from "../good/read";

/** What the listener tells while the game runs. Whatever it hasn't heard yet is null. */
interface Live { who?: LiveWho | null; primogems?: number | null; resin?: number | null; intertwined?: number | null; acquaint?: number | null; wishes?: LivePull[] | null; wished?: number | null; trips?: number[] | null }

/** The game's own numbers for the banners. The one for beginners isn't kept. */
const BANNERS: Record<number, string> = { 301: "character", 400: "character", 302: "weapon", 500: "chronicled", 200: "standard" };

export function readLive(live: unknown, job: Job): Reading {
  const l = (live ?? {}) as Live, now = Date.now();
  const wallet = Object.fromEntries((["primogems", "intertwined", "acquaint"] as const).flatMap((k) => (changed(job, k, l[k]) ? [[k, l[k]!]] : [])));
  return {
    ...readWho(l.who ?? undefined), ...readPulls(l.wishes ?? undefined, BANNERS, job), wallet,
    ...(l.wished && { pulled: l.wished }),
    ...(changed(job, "resin", l.resin) && { stamina: [{ staminaId: "resin", value: l.resin!, at: now }] }),
    // They are worth collecting once the last one is back.
    ...(changed(job, "trips", l.trips) && l.trips!.length > 0 && { back: [{ itemId: "expeditions", at: Math.max(...l.trips!) * 1000 }] }),
  };
}

/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "traffic", everyMinutes: Infinity, helper: "traffic", readFile: readGood, readLive };
export default [traffic];
