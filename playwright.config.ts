import { defineConfig, devices } from "@playwright/test";
// The dev server by default; `npm run test:e2e:build` tests the production build in dist/.
const server =
  process.env.E2E_SERVER === "preview"
    ? "npx vite preview"
    : "VITE_ANALYTICS_DEBUG=true npx vite dev";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  use: {
    baseURL: "http://localhost:3100",
    ...devices["Desktop Chrome"],
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run db:migrate:local && ${server} --port 3100 --strictPort`,
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
  },
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }]]
    : "list",
});
