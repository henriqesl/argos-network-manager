import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";

import { defineConfig, devices } from "@playwright/test";


const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const backendDirectory = path.resolve(currentDirectory, "../backend");
process.env.ARGOS_E2E_PASSWORD ||= randomBytes(24).toString("base64url");
const pythonExecutable = process.env.ARGOS_E2E_PYTHON || (
  process.platform === "win32"
    ? path.join(backendDirectory, ".venv/Scripts/python.exe")
    : "python"
);


export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:4174",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-chromium",
      use: {
        ...devices["Pixel 5"],
      },
    },
  ],
  webServer: [
    {
      command: `"${pythonExecutable}" tests/e2e_server.py`,
      cwd: backendDirectory,
      url: "http://127.0.0.1:8011/health",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
      cwd: currentDirectory,
      env: {
        ...process.env,
        ARGOS_API_PROXY_TARGET: "http://127.0.0.1:8011",
        VITE_API_URL: "/api",
      },
      url: "http://127.0.0.1:4174",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
