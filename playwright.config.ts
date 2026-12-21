import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 45000,
  expect: { timeout: 5000 },
  workers: 2,
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.PW_CHANNEL || "chrome",
    trace: "off",
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 90000,
  },
});
