import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: "src/web",
  build: {
    outDir: "../../dist/web",
  },
  server: {
    port: 3001,
    proxy: {
      "/api": "http://localhost:4001",
      "/assets": "http://localhost:4001",
      "/audio": "http://localhost:4001",
    },
  },
});
