import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
server: {
    allowedHosts: [
      '8e0cb1aa6c57.ngrok-free.app', // ← 允許 ngrok 的 Host
    ]
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
