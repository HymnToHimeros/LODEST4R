import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Whoever has a game already only gets a changed game file if its version went up. This list remembers what each version looked like.
// Changed a game file? Raise its version, then run the tests with NEW_SUMS=1 and copy the line it prints.
const KNOWN: Record<string, string> = {
  "endfield": "1.6.0 3a5344a6787b",
  "genshin": "1.11.0 3ba829035341",
  "silver-palace": "1.4.0 1398cd9e642f",
  "star-rail": "1.7.0 35dda9755f93",
  "wuthering-waves": "1.6.0 dec406883c54",
  "zenless": "1.7.0 f2ed7c1e127f",
};
it.each(["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"])("%s has a new version whenever its game file changed", (id) => {
  const pack = JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as { version: string };
  const now = `${pack.version} ${createHash("sha1").update(JSON.stringify(pack)).digest("hex").slice(0, 12)}`;
  if (process.env.NEW_SUMS) console.log(`  "${id}": "${now}",`);
  expect(now).toBe(KNOWN[id]);
});
