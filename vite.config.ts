import { defineConfig } from "vite";

export default defineConfig({
  root: "app",
  publicDir: false,
  server: { port: 5173, strictPort: true, fs: { allow: [".."] } },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: ["app/index.html", "app/overlay.html", "app/testgame.html"] },
  },
});
