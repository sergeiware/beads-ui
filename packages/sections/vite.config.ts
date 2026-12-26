import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const coreSrc = fileURLToPath(new URL("../../plugins/beads-ui/core/src/", import.meta.url));

export default defineConfig({
  resolve: { alias: [{ find: /^@beads-ui\/core$/, replacement: `${coreSrc}index.ts` }] },
  build: {
    lib: {
      entry: fileURLToPath(new URL("src/index.ts", import.meta.url)),
      formats: ["es"],
      fileName: "index",
    },
    rolldownOptions: { external: [/^react($|\/)/, /^react-dom($|\/)/] },
    minify: false,
    sourcemap: false,
  },
});
