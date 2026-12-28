import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const api = process.env.API_URL ?? "http://localhost:8000";

export default defineConfig({
  // The content policy in the Caddyfile refuses inlined fonts.
  build: { assetsInlineLimit: 0 },
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Production does the same with Caddy, so cookies always stay on one site.
  server: { proxy: { "/api": api, "/auth": api } },
  preview: { proxy: { "/api": api, "/auth": api } },
});
