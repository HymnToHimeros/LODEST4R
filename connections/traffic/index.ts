import type { Connection } from "../../app/core/connection";
import { readGood } from "../good/read";

/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "traffic", everyMinutes: Infinity, helper: "traffic", readFile: readGood };
export default [traffic];
