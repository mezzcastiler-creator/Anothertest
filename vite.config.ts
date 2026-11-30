import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// base './': the built site works from any folder (a GitHub Pages project page, Netlify, a local preview).
// three.js and GSAP load in their own chunk, after the copy has painted (see App.tsx).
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
          if (id.includes("node_modules/gsap")) return "gsap";
        },
      },
    },
  },
});
