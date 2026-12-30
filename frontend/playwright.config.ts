import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8127";
const python = process.env.E2E_PYTHON ?? "python";
export default defineConfig({
  testDir: "./tests",
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `"${python}" -m uvicorn backend.app.main:create_app --factory --port 8127 --no-proxy-headers`,
        cwd: "..",
        env: { DATA_GOV_IN_API_KEY: "" },
        url: baseURL + "/api/health",
        timeout: 60_000,
      },
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
