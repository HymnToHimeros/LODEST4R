// Reads Genshin's files from the disk. The page and the app bring them along another way.
import { existsSync, readFileSync } from "node:fs";
import { RULES, type Data } from "./index.ts";

const read = (f: string, none: unknown) => { const u = new URL(f, import.meta.url); return existsSync(u) ? JSON.parse(readFileSync(u, "utf8")) : none; };
export const load = (): Data => ({ people: read("characters.json", []), known: read("known.json", []), strengths: read("strengths.json", []), steps: read("steps.json", {}), learned: read("learned.json", undefined), better: read("better.json", {}), reasons: read("reasons.json", []), rules: RULES });
