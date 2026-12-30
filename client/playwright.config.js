/* global process */
import { defineConfig, devices } from "@playwright/test";

// Tests run against a production build with every /api call mocked and every
// other host blocked (see e2e/mockApi.js), so no backend or Google sign-in is
// needed. The build is much lighter to load than the unbundled dev server.
const PORT = 4174;
const BASE_URL = `http://localhost:${PORT}`;
const OUT_DIR = "node_modules/.e2e-dist"; // separate from the real dist/

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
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
    command: `npx vite build --outDir ${OUT_DIR} && npx vite preview --outDir ${OUT_DIR} --port ${PORT} --strictPort`,
    url: BASE_URL,
    env: { VITE_BASE_API_URL: BASE_URL, VITE_GOOGLE_API_KEY: "e2e-client-id" },
    // Always rebuild, so tests never run against an old build
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
