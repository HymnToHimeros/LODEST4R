import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  root: "design/map/preview",
  publicDir: false,
  plugins: [viteSingleFile()],
  build: { outDir: "../../../dist-map", emptyOutDir: true, target: "es2022", minify: false, assetsInlineLimit: 1e8 },
});
