import type { Connection } from "../../app/core/connection";
import { readZod } from "./read";

/** A file from another tool, picked by the person. */
const file: Connection = { id: "zod-file", everyMinutes: Infinity, readFile: readZod };
export default [file];
