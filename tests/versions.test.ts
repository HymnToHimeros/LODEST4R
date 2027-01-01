import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Whoever has a game already only gets a changed game file if its version went up. This list remembers what each version looked like.
// Changed a game file? Raise its version, then run the tests with NEW_SUMS=1 and copy the line it prints.
const KNOWN: Record<string, string> = {
  "endfield": "1.8.0 6ba89f02bc02",
  "genshin": "1.15.0 7987d788db41",
  "silver-palace": "1.5.0 9d00cb95d96a",
  "star-rail": "1.11.0 8b905a99407f",
  "wuthering-waves": "1.9.0 a02b31250e76",
  "zenless": "1.11.0 374f0c1491e5",
};
it.each(["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"])("%s has a new version whenever its game file changed", (id) => {
  const pack = JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as { version: string };
  const now = `${pack.version} ${createHash("sha1").update(JSON.stringify(pack)).digest("hex").slice(0, 12)}`;
  if (process.env.NEW_SUMS) console.log(`  "${id}": "${now}",`);
  expect(now).toBe(KNOWN[id]);
});
