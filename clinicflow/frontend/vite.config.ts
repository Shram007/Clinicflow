import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  server: {
    port: 8081,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  test: { include: ["src/**/*.test.ts"] },
});
