import { defineConfig } from "@playwright/test";
// Needs `npm run build` first: the tests run against the production build, with a fresh demo database.
export default defineConfig({
  testDir: "e2e",
  // The locked public demo refuses the changes that the main tests make, so each kind runs on its own.
  testMatch: process.env.DEMO_LOCK === "1" ? "public-demo.spec.ts" : "journey.spec.ts",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { actionTimeout: 8_000, navigationTimeout: 15_000, baseURL: "http://localhost:3210", locale: "ar-SA", timezoneId: "Asia/Riyadh", trace: "retain-on-failure", launchOptions: { executablePath: process.env.CHROME_PATH || undefined } },
  webServer: { command: "node -e \"require('fs').rmSync('.e2e',{recursive:true,force:true})\" && node scripts/start.mjs", url: "http://localhost:3210/api/health", timeout: 90_000, reuseExistingServer: !!process.env.E2E_REUSE, env: { PORT: "3210", DATA_DIR: ".e2e", DEMO_MODE: "1", DEMO_PASSWORD: "e2e-demo-password", DEMO_LOCK: process.env.DEMO_LOCK ?? "" } },
});
