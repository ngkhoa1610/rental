import { defineConfig } from "@playwright/test";

/** Started by scripts/e2e-test.mjs, which makes the site and the data for one run. */
const origin = process.env.E2E_ORIGIN;
// The tests create accounts and orders, so they only ever run on this computer.
for (const address of [origin, process.env.E2E_DATABASE_URL])
  if (!address || new URL(address).hostname !== "127.0.0.1")
    throw new Error("Use npm run test:e2e.");

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "artifacts/e2e/failures",
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  // A test that only passes the second time is reported as unstable, not as passed.
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json"]],
  use: {
    baseURL: origin,
    // The run makes its own certificate for this computer.
    ignoreHTTPSErrors: true,
    actionTimeout: 15_000,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    launchOptions: {
      // The pages can reach nothing outside this computer either.
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    },
  },
  projects: [
    {
      name: "Máy tính",
      grepInvert: /@phone/,
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: "Điện thoại",
      grepInvert: /@desktop/,
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
