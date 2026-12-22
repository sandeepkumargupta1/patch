import { defineConfig } from "@playwright/test";
const hosted = process.env.PATCH_TEST_HOSTED === "1";
const baseURL = hosted ? "http://localhost:3188" : "http://localhost:3000";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 45000,
  expect: { timeout: 5000 },
  workers: 2,
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL || "chrome",
    trace: "off",
    reducedMotion: "reduce",
  },
  webServer: {
    command: hosted ? "npm run start -- -p 3188" : "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 90000,
  },
});
