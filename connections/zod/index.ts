import type { Connection } from "../../app/core/connection";
import { readZod } from "./read";

/** A file from another tool, picked by the person. */
const file: Connection = { id: "zod-file", everyMinutes: Infinity, readFile: readZod };
/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "zenless-traffic", everyMinutes: Infinity, helper: "trafficzenless", readFile: readZod };
export default [file, traffic];
