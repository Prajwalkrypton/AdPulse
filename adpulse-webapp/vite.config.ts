import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [
    tanstackStart({
      server: {
        preset: "vercel",
      },
    }),
    react(),
    tailwindcss(),
    tsconfigPaths(),
  ],
  optimizeDeps: {
    // Ensure heavy r3f/drei deps are optimized up-front to avoid stale dev cache issues
    include: ["three", "@react-three/fiber", "@react-three/drei"],
  },
  server: {
    port: 5173,
    host: "0.0.0.0",
    proxy: {
      // All /api calls from the browser are proxied to FastAPI.
      // Browser sees same-origin → no CORS preflight ever fires.
      "/api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
