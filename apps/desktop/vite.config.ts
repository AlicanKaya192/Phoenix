import react from "@vitejs/plugin-react";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

// The shell's devUrl (src-tauri/tauri.conf.json) names the same port. When it
// is taken, choose another with PHOENIX_DEV_PORT and pass the matching devUrl
// to `tauri dev --config`; never stop whatever holds the port.
const VARSAYILAN_PORT = 1420;

function gelistirmePortu(deger: string | undefined): number {
  if (deger === undefined) {
    return VARSAYILAN_PORT;
  }
  const port = Number(deger);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PHOENIX_DEV_PORT bir port numarası olmalı: ${deger}`);
  }
  return port;
}

export default defineConfig({
  plugins: [react()],
  // Tauri serves the built files from its own protocol, so paths stay relative.
  base: "./",
  // The window's content policy refuses `data:` fonts and pictures, so even the smallest stays a file.
  build: { assetsInlineLimit: 0 },
  server: {
    host: "127.0.0.1",
    // Only the process environment is read (no .env files), so the mode does not matter.
    port: gelistirmePortu(loadEnv("", false, "PHOENIX_").PHOENIX_DEV_PORT),
    // The window loads exactly this port; silently moving to another would break it.
    strictPort: true,
    // The repository root holds the cassettes that tests import.
    fs: { allow: ["../.."] },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test-kurulum.ts"],
    // Tests read stylesheets as text; without this they would see empty files.
    css: true,
    // Other work on the same computer slows a click down to seconds.
    testTimeout: 20_000,
  },
});
