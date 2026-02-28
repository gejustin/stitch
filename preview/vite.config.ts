import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    preserveSymlinks: false,
    alias: {
      // Resolve deps from preview's node_modules when following symlinks into dist/
      "class-variance-authority": path.resolve(
        __dirname,
        "node_modules/class-variance-authority",
      ),
      clsx: path.resolve(__dirname, "node_modules/clsx"),
      "tailwind-merge": path.resolve(__dirname, "node_modules/tailwind-merge"),
    },
  },
});
