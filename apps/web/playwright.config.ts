import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

process.env.E2E_LOG ??= join(tmpdir(), "procrastination-e2e.log");

export default defineConfig({
  testDir: "e2e",
  // One database, and each file builds on what the one before it did.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "phone", use: devices["Pixel 7"], testMatch: "public.spec.ts" },
  ],
  webServer: [
    { command: "e2e/api.sh", url: "http://localhost:8010/up", timeout: 600_000, stdout: "pipe" },
    {
      command: "npm run build && npx vite preview --port 4173 --strictPort",
      url: "http://localhost:4173",
      env: { API_URL: "http://localhost:8010" },
    },
  ],
});
