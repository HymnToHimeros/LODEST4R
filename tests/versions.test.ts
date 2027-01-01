import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// Whoever has a game already only gets a changed game file if its version went up. This list remembers what each version looked like.
// Changed a game file? Raise its version, then run the tests with NEW_SUMS=1 and copy the line it prints.
const KNOWN: Record<string, string> = {
  "endfield": "1.9.0 4466d405236d",
  "genshin": "1.16.0 c16666cc3992",
  "silver-palace": "1.6.0 12af9d72b551",
  "star-rail": "1.12.0 11e353e831a1",
  "wuthering-waves": "1.10.0 46502ea5c7dd",
  "zenless": "1.12.0 a3d5203d0fe6",
};
it.each(["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"])("%s has a new version whenever its game file changed", (id) => {
  const pack = JSON.parse(readFileSync(join(__dirname, `../games/${id}/game.json`), "utf8")) as { version: string };
  const now = `${pack.version} ${createHash("sha1").update(JSON.stringify(pack)).digest("hex").slice(0, 12)}`;
  if (process.env.NEW_SUMS) console.log(`  "${id}": "${now}",`);
  expect(now).toBe(KNOWN[id]);
});
