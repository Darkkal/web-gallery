import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const playwright = require.resolve("@playwright/test/cli");
const discovery = args.some((arg) => ["--list", "--help", "-h"].includes(arg));

async function run(entry, argv, env) {
  const child = spawn(process.execPath, [entry, ...argv], {
    stdio: "inherit",
    env,
  });
  let interrupted;
  function cancel(signal) {
    interrupted = signal === "SIGINT" ? 130 : 143;
    // Playwright tears down its web servers on SIGINT, even when the
    // launcher itself received SIGTERM from a cancelled CI job.
    child.kill(entry === playwright ? "SIGINT" : signal);
  }
  const interrupt = () => cancel("SIGINT");
  const terminate = () => cancel("SIGTERM");
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", terminate);
  try {
    const [code, signal] = await once(child, "close");
    return interrupted ?? code ?? (signal === "SIGINT" ? 130 : 143);
  } finally {
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", terminate);
  }
}

// Hold both sockets until the OS has assigned distinct loopback ports.
// Playwright refuses to reuse either port if something else gets there first.
async function ports() {
  const sockets = [createServer(), createServer()];
  try {
    for (const socket of sockets) {
      socket.listen(0, "127.0.0.1");
      await once(socket, "listening");
    }
    return sockets.map((socket) => String(socket.address().port));
  } finally {
    for (const socket of sockets) socket.close();
  }
}

async function main() {
  if (discovery) return run(playwright, ["test", ...args], process.env);
  if (
    process.env.PLAYWRIGHT_BASE_URL ||
    process.env.PLAYWRIGHT_TAGS_FIXTURE_DB
  ) {
    throw new Error(
      "Unset PLAYWRIGHT_BASE_URL and PLAYWRIGHT_TAGS_FIXTURE_DB for isolated E2E tests. Use npx playwright test for explicit read-only server checks.",
    );
  }

  const root = await mkdtemp(resolve(tmpdir(), "web-gallery-e2e-"));
  try {
    const env = {
      ...process.env,
      DATA_DIR: join(root, "build-data"),
      MEDIA_DIR: join(root, "build-media"),
    };
    const build = await run(
      require.resolve("next/dist/bin/next"),
      ["build"],
      env,
    );
    if (build !== 0) return build;

    const [port, emptyPort] = await ports();
    return await run(playwright, ["test", ...args], {
      ...env,
      WEB_GALLERY_E2E_ROOT: root,
      WEB_GALLERY_E2E_PORT: port,
      WEB_GALLERY_EMPTY_PORT: emptyPort,
    });
  } finally {
    // Playwright shuts down its webServer processes after global teardown.
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

process.exitCode = await main();
