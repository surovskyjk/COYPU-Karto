// Vite build of the studio and the print page, served by the local host from dist/web
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const codeRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: resolve(codeRoot, "src"),
  base: "/",
  publicDir: false,
  build: {
    outDir: resolve(codeRoot, "dist/web"),
    emptyOutDir: false,
    target: "es2022",
    sourcemap: false,
    rollupOptions: {
      input: {
        studio: resolve(codeRoot, "src/studio/index.html"),
        print: resolve(codeRoot, "src/print/index.html"),
      },
    },
  },
});
