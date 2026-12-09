import { defineConfig, devices } from "@playwright/test";

// Smoke tests run against the Vite dev server with every /api call mocked
// (see e2e/mockApi.js), so no backend or Google sign-in is needed.
export default defineConfig({
  testDir: "./e2e",
  // First run after a cold Vite start compiles every page on demand
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:5174",
    trace: "retain-on-failure",
    // Uses installed Edge; set PW_CHANNEL=chromium after `npx playwright install chromium`
    channel: process.env.PW_CHANNEL || "msedge",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "tablet", use: { ...devices["Desktop Chrome"], viewport: { width: 834, height: 1112 } } },
    { name: "phone", use: { ...devices["Pixel 7"], defaultBrowserType: "chromium", viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "npx vite --port 5174 --strictPort",
    url: "http://localhost:5174",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
