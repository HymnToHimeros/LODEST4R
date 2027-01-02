// Reads a game's files from the disk, for the tools and the tests. The app brings them along another way.
import { existsSync, readFileSync } from "node:fs";

/** A game that is only being built may lack most of them. */
const NONE: Record<string, unknown> = { people: [], known: [], strengths: [], reasons: [], learned: undefined };
export const disk = (beside: string, files: Record<string, string>): Record<string, unknown> => Object.fromEntries(Object.entries(files).map(([what, file]) => {
  const at = new URL(file, beside); if (!existsSync(at)) return [what, file.endsWith(".txt") ? "" : what in NONE ? NONE[what] : {}];
  const text = readFileSync(at, "utf8"); return [what, file.endsWith(".txt") ? text : JSON.parse(text)];
}));
