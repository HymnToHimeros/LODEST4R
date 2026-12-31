import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Whoever has a game already only gets a changed game file if its version went up. This list remembers what each version looked like.
// Changed a game file? Raise its version, then run the tests with NEW_SUMS=1 and copy the line it prints.
const KNOWN: Record<string, string> = {
  "endfield": "1.7.0 4d9e7e999b99",
  "genshin": "1.14.0 99ec5dcf4246",
  "silver-palace": "1.4.0 1398cd9e642f",
  "star-rail": "1.10.0 1bbe402db837",
  "wuthering-waves": "1.8.1 a458a483b42e",
  "zenless": "1.10.0 a52832ff51a8",
};
it.each(["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"])("%s has a new version whenever its game file changed", (id) => {
  const pack = JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as { version: string };
  const now = `${pack.version} ${createHash("sha1").update(JSON.stringify(pack)).digest("hex").slice(0, 12)}`;
  if (process.env.NEW_SUMS) console.log(`  "${id}": "${now}",`);
  expect(now).toBe(KNOWN[id]);
});
