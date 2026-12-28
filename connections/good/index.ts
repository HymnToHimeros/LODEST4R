import type { Connection } from "../../app/core/connection";
import { readGood } from "./read";

/** A file from another tool, picked by the person. */
const file: Connection = { id: "good-file", everyMinutes: Infinity, readFile: readGood };
export default [file];
