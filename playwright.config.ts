import { defineConfig, devices } from "@playwright/test";

/**
 * The unit tests cover the date, recurrence and grade maths. What they cannot
 * cover is the wiring: whether a drag actually moves a card between columns,
 * and whether anything survives a reload. Both of those broke during
 * development without a single unit test noticing, which is what these are
 * here for.
 *
 * Runs against the static export — the same `out/` directory Cloudflare
 * serves — so what is under test is the artifact that ships.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: "http://127.0.0.1:3210",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The exported site, served by a dependency-free static server. Not
    // `next dev`: it refuses a second instance in the same directory, so the
    // suite would inherit whatever server you already had running — including
    // its .env.local, which turns every test into a sign-in screen.
    command: "node e2e/serve.mjs",
    url: "http://127.0.0.1:3210",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
