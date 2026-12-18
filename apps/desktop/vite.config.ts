import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // Tauri serves the built files from its own protocol, so paths stay relative.
  base: "./",
  server: {
    host: "127.0.0.1",
    // The repository root holds the cassettes that tests import.
    fs: { allow: ["../.."] },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-kurulum.ts"],
    // Tests read stylesheets as text; without this they would see empty files.
    css: true,
  },
});
