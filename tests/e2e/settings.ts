import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";

// Saving settings updates both files. Restore their exact pre-test state even
// when a test fails after saving or runs on its own before the first read.
export const settingsTest = test.extend({
  page: async ({ page }, use, testInfo) => {
    const dataDir = testInfo.config.metadata.dataDir;
    if (!dataDir || !path.isAbsolute(dataDir)) {
      throw new Error(
        "Settings tests require a managed Playwright data directory",
      );
    }
    const files = [
      path.join(dataDir, "settings.json"),
      path.join(dataDir, "scrapers", "gallery-dl", "gallery-dl.conf"),
    ].map((file) => ({
      file,
      original: existsSync(file) ? readFileSync(file) : null,
    }));

    try {
      await use(page);
    } finally {
      for (const { file, original } of files) {
        if (original === null) rmSync(file, { force: true });
        else writeFileSync(file, original);
      }
    }
  },
});
