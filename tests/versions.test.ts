import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Whoever has a game already only gets a changed game file if its version went up. This list remembers what each version looked like.
// Changed a game file? Raise its version, then run the tests with NEW_SUMS=1 and copy the line it prints.
const KNOWN: Record<string, string> = {
  "endfield": "1.9.2 a88a20cd3354",
  "genshin": "1.16.1 6c477c65376a",
  "silver-palace": "1.6.0 12af9d72b551",
  "star-rail": "1.12.1 28ea8922173b",
  "wuthering-waves": "1.10.2 4714dd74fb08",
  "zenless": "1.12.2 feaea2738ea4",
};
it.each(["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"])("%s has a new version whenever its game file changed", (id) => {
  const pack = JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as { version: string };
  const now = `${pack.version} ${createHash("sha1").update(JSON.stringify(pack)).digest("hex").slice(0, 12)}`;
  if (process.env.NEW_SUMS) console.log(`  "${id}": "${now}",`);
  expect(now).toBe(KNOWN[id]);
});
