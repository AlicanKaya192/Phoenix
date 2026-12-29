import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The page of the phone's app. It shares the desktop's components, so it is built from here; the
// phone's shell (apps/mobile) takes the result.
export default defineConfig({
  plugins: [react()],
  base: "./",
  publicDir: false,
  build: {
    assetsInlineLimit: 0,
    outDir: "../mobile/dist",
    emptyOutDir: true,
    rolldownOptions: { input: "mobil.html" },
  },
});
