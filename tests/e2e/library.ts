import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const runDir = process.env.WEB_GALLERY_E2E_ROOT;
if (
  runDir &&
  (path.dirname(runDir) !== path.resolve(tmpdir()) ||
    !/^web-gallery-e2e-\w{6}$/.test(path.basename(runDir)))
) {
  throw new Error("Invalid Playwright temporary directory");
}

export const externalURL =
  !runDir && !process.env.CI ? process.env.PLAYWRIGHT_BASE_URL : undefined;
export const baseURL = runDir
  ? `http://127.0.0.1:${Number(process.env.WEB_GALLERY_E2E_PORT)}`
  : externalURL;
export const emptyBaseURL = runDir
  ? `http://127.0.0.1:${Number(process.env.WEB_GALLERY_EMPTY_PORT)}`
  : undefined;

export const librarySize = 60;
export const imagePath = (n: number) => `/downloads/sample-${n}.png`;
export const postTitle = (n: number) => `Sample ${n}`;

export function newestPostId(): number {
  if (!runDir) throw new Error("Run fixture tests with npm run test:e2e");
  return JSON.parse(readFileSync(path.join(runDir, "library.json"), "utf8"))
    .newestPostId;
}
