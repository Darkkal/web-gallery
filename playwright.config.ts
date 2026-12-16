import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import {
  baseURL,
  emptyBaseURL,
  externalURL,
  runDir,
} from "./tests/e2e/library";

const SERIAL_TESTS = [
  "**/playlists.spec.ts",
  "**/settings.spec.ts",
  "**/timeline.spec.ts",
  "**/tags-manage.serial.spec.ts",
];

const browsers = [
  { name: "chromium", use: devices["Desktop Chrome"] },
  { name: "firefox", use: devices["Desktop Firefox"] },
  { name: "Mobile Chrome", use: devices["Pixel 5"] },
];

const parallel = browsers.map(({ name, use }) => ({
  name: `${name}-parallel`,
  use,
  testIgnore: externalURL
    ? [...SERIAL_TESTS, "**/empty-library.spec.ts"]
    : SERIAL_TESTS,
}));

// Keep mutations on the same library sequential across browser projects.
const serial = browsers.map(({ name, use }, i) => ({
  name: `${name}-serial`,
  use,
  testMatch: SERIAL_TESTS,
  dependencies:
    i === 0
      ? parallel.map((project) => project.name)
      : [`${browsers[i - 1].name}-serial`],
  fullyParallel: false,
  workers: 1,
}));

function server(root: string, name: string, url: string) {
  return {
    name,
    command: "npm start -- --hostname 127.0.0.1",
    env: {
      PORT: new URL(url).port,
      DATA_DIR: path.join(root, name, "data"),
      MEDIA_DIR: path.join(root, name, "media"),
    },
    url: `${url}/api/gallery`,
    reuseExistingServer: false,
    timeout: 120_000,
  };
}

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  globalSetup: "./tests/e2e/global-setup.ts",
  metadata: {
    dataDir: runDir && path.join(runDir, "populated", "data"),
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 5,
  reporter:
    process.env.CI && !process.argv.includes("--list")
      ? [
          ["./tests/e2e/require-tests.ts"],
          ["github"],
          ["html", { open: "never" }],
        ]
      : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: externalURL ? parallel : [...parallel, ...serial],
  webServer:
    runDir && baseURL && emptyBaseURL
      ? [
          server(runDir, "populated", baseURL),
          server(runDir, "empty", emptyBaseURL),
        ]
      : [],
});
