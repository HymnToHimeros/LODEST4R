import { defineConfig } from "vite";

// Puts the server's own code into one file, server/built/jobs.js. Run "npm run server" after every change in server/ or in what it uses.
// The function on the server is only a few lines (server/function.js) and loads that file from here.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: "server/built", emptyOutDir: true, target: "es2022", minify: false, modulePreload: false,
    lib: { entry: "server/jobs.ts", formats: ["es"], fileName: () => "jobs.js" },
  },
});
