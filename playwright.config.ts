import { defineConfig, devices } from "@playwright/test";

/**
 * The unit tests cover the date, recurrence and grade maths. What they cannot
 * cover is the wiring: whether a drag actually moves a card between columns,
 * and whether anything survives a reload. Both of those broke during
 * development without a single unit test noticing, which is what these are
 * here for.
 *
 * Runs against `next dev` rather than the static export, because the export
 * needs a separate static server and the wiring under test is identical.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // `next dev` refuses to start a second instance in the same directory,
    // so this reuses the one you already have running and only starts its own
    // in CI.
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
