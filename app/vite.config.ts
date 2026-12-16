import { defineConfig } from "vite";

export default defineConfig({
  define: { global: "globalThis" },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { input: { main: "index.html", practice: "practice.html", market: "market.html" } },
  },
});
