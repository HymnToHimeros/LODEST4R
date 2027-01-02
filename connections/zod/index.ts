import { changed, type Connection, type Job, type Reading } from "../../app/core/connection";
import { readZod } from "./read";

/** A file from another tool, picked by the person. */
const file: Connection = { id: "zod-file", everyMinutes: Infinity, readFile: readZod };

const WALLET: Record<string, string> = { polychromes: "polychromes", encrypted: "encrypted-tapes", master: "master-tapes", boopons: "boopons" };
/** Only the savings. What was searched, and where, can't be told apart in this game's traffic. */
export function readLive(live: unknown, job: Job): Reading {
  const l = (live ?? {}) as Record<string, number | null>;
  return { wallet: Object.fromEntries(Object.entries(WALLET).flatMap(([k, id]) => (changed(job, k, l[k]) ? [[id, l[k]!]] : []))) };
}

/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "zenless-traffic", everyMinutes: Infinity, helper: "trafficzenless", readFile: readZod, readLive };
export default [file, traffic];
