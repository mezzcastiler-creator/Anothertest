import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// base './': the built site works from any folder (a GitHub Pages project page, Netlify, a local preview).
// three.js (only the globe uses it) loads in its own chunk, when the globe comes near.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three")) return "three";
        },
      },
    },
  },
});
