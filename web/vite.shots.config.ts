import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The screenshot build: shots.html (the UI on the demo API, src/demo.ts) into
// dist-shots/, for scripts/capture_ui.py. The production build (vite.config.ts) never
// includes it.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist-shots",
    emptyOutDir: true,
    target: "es2022",
    rollupOptions: { input: "shots.html" },
  },
});
