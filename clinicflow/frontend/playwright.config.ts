import { defineConfig, devices } from "@playwright/test";

/** Runs against E2E_URL (the Docker container in CI), or a local production build. */
const url = process.env.E2E_URL;

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: url ?? "http://localhost:4173", trace: "retain-on-failure" },
  projects: [
    { name: "laptop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
  ],
  webServer: url ? undefined : { command: "npm run preview", url: "http://localhost:4173", reuseExistingServer: true },
});
