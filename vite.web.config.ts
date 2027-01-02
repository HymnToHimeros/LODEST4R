import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";

const from = join(import.meta.dirname, "app/web");

/** Writes the little program that keeps the page on the phone, with the list of everything that belongs to it. */
const keepsItself: Plugin = {
  name: "keeps-itself",
  apply: "build",
  generateBundle: {
    order: "post",
    handler(_, made) {
      const own = ["app.webmanifest", "icon-192.png", "icon-512.png"], sum = createHash("sha256");
      for (const [name, f] of Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1))) sum.update(name).update(f.type === "chunk" ? f.code : f.source);
      for (const name of own) sum.update(readFileSync(join(from, "public", name)));
      // What works the teams out comes as finished files that the page itself doesn't run. It is many times as large as everything else, so a phone only fetches it once somebody wants a team.
      const later = Object.values(made).filter((f) => f.type === "asset" && f.fileName.endsWith(".js")).map((f) => f.fileName);
      // The page is asked for by its folder alone.
      const files = ["", ...Object.keys(made).filter((f) => f !== "index.html" && !later.includes(f)), ...own], text = readFileSync(join(from, "sw.js"), "utf8");
      const source = text.replace('const FILES = [], LATER = [], MARK = "";', `const FILES = ${JSON.stringify(files)}, LATER = ${JSON.stringify(later)}, MARK = ${JSON.stringify(sum.digest("hex").slice(0, 16))};`);
      if (source === text) throw new Error("app/web/sw.js changed, so vite.web.config.ts must follow it.");
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  },
};

/** The page a phone opens from the internet: plain files that lie on a website, in whatever folder. */
export default defineConfig({
  root: "app/web",
  base: "./",
  publicDir: "public",
  plugins: [keepsItself],
  server: { fs: { allow: ["../.."] } },
  worker: { format: "es" },
  build: { outDir: "../../dist-web", emptyOutDir: true, target: "es2022", assetsInlineLimit: 0 },
});
