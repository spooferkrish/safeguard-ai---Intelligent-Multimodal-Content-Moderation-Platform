import { defineConfig } from "@playwright/test";
import { testTLS } from "./e2e/environment";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/auth-setup.ts",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  use: {
    ...testTLS,
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3001",
    storageState: "playwright/.auth/member.json",
    channel: "msedge",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
});
