import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: resolve(__dirname),
  resolve: {
    alias: {
      "@hydrogen": resolve(__dirname, "../../dist/react"),
    },
  },
  server: {
    port: 4400,
    proxy: {
      "/api": "http://localhost:4401",
    },
  },
});
