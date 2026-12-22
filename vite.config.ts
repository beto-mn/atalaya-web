import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Core listens on this address in local development (see the README).
const CORE_ORIGIN = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    // The browser only talks to this origin; Vite forwards /api to core, so there is no CORS.
    proxy: {
      "/api": CORE_ORIGIN,
    },
  },
  test: {
    environment: "jsdom",
    // Vitest turns every CSS import into an empty string unless it is listed here. The theme
    // test reads the stylesheets as text (`?raw`), so it needs the real content.
    css: { include: [/\.css\?raw$/] },
    setupFiles: ["./src/test-setup.ts"],
  },
});
