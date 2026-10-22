// Playwright configuration of the end to end suite, using a locally installed Chromium or Edge
import { defineConfig } from "@playwright/test";
import { resolveBrowserExecutable } from "./src/host/browserLocator.ts";

const executablePath = resolveBrowserExecutable();

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120000,
  workers: 1,
  reporter: [["list"]],
  use: {
    headless: true,
    launchOptions: executablePath ? { executablePath } : {},
  },
});
