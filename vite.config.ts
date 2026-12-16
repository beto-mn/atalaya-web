import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Core listens on this address in local development (see the README).
const CORE_ORIGIN = "http://127.0.0.1:8000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The browser only talks to this origin; Vite forwards /api to core, so there is no CORS.
    proxy: {
      "/api": CORE_ORIGIN,
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
  },
});
