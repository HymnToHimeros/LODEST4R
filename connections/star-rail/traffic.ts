import type { Connection } from "../../app/core/connection";
import { readRelicFile } from "./file";

/** What the listener beside the app understood of the game's own traffic. The listener is in listener/. */
const traffic: Connection = { id: "star-rail-traffic", everyMinutes: Infinity, helper: "trafficstarrail", readFile: readRelicFile };
export default traffic;
