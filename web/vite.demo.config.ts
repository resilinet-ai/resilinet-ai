import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The click-through demo: demo.html (the UI on the demo API, src/demo.ts) into dist-demo/,
// published on the docs site under demo/ (CI job "Docs site"). Relative asset paths, so
// it works in any folder. The production build (vite.config.ts) never includes it.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    outDir: "dist-demo",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: "demo.html" },
  },
});
