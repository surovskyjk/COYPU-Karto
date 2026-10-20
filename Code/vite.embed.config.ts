// Vite library build of the self-contained embed runtime inlined into exported HTML maps
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const codeRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(codeRoot, "dist/embed"),
    emptyOutDir: true,
    target: "es2020",
    sourcemap: false,
    minify: true,
    lib: {
      entry: resolve(codeRoot, "src/embed/embedMain.ts"),
      name: "coypuKartoEmbed",
      formats: ["iife"],
      fileName: () => "kartoEmbed.js",
    },
  },
});
