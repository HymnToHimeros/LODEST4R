// Reads Wuthering Waves's files from the disk. The page and the app bring them along another way.
import { existsSync, readFileSync } from "node:fs";
import { data, type Everything } from "./index.ts";

const text = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const read = (f: string, none: unknown) => (existsSync(new URL(f, import.meta.url)) ? JSON.parse(text(f)) : none);
export const files = (): Everything => ({
  kits: text("kits.txt"), gear: text("gear.txt"), base: read("base.json", {}), moves: read("moves.json", {}), seconds: read("seconds.json", {}), names: read("gear-names.json", {}), people: read("characters.json", []), known: read("known.json", []),
  strengths: read("strengths.json", []), learned: read("learned.json", undefined), better: read("better.json", {}), reasons: read("reasons.json", []), builds: read("builds.json", {}),
});
export const load = () => data(files());
