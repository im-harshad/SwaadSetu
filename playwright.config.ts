import fs from "node:fs";
import { defineConfig } from "@playwright/test";

const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const hasSystemChrome = fs.existsSync(chromePath);

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60000,
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    ...(hasSystemChrome ? { launchOptions: { executablePath: chromePath } } : {}),
  },
});
