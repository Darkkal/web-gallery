import assert from "node:assert/strict";
import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "@/lib/db/schema";
import {
  seedMediaItem,
  seedPost,
  seedSource,
  seedTag,
  seedTwitterUser,
} from "../unit/helpers/seed";
import {
  baseURL,
  emptyBaseURL,
  externalURL,
  imagePath,
  librarySize,
  postTitle,
  runDir,
} from "./library";

const png = path.join(__dirname, "fixtures", "sample.png");

async function seed(root: string) {
  const dbPath = path.join(root, "populated", "data", "sqlite.db");
  const media = path.join(root, "populated", "media");
  // The application has already applied migrations. Never create a replacement DB.
  assert((await stat(dbPath)).isFile(), "Missing Playwright database");
  const client = createClient({ url: pathToFileURL(dbPath).href });
  try {
    const db = drizzle(client, { schema });
    for (const table of [
      schema.posts,
      schema.mediaItems,
      schema.sources,
      schema.tags,
      schema.twitterUsers,
    ]) {
      assert.equal(
        await db.$count(table),
        0,
        "Refusing to seed a nonempty library",
      );
    }
    const source = await seedSource(db, {
      name: "Sample library",
      url: "https://example.invalid/library",
      createdAt: new Date("2025-01-01T00:00:00Z"),
    });
    const avatarDir = path.join(media, "avatars", "twitter");
    await mkdir(avatarDir, { recursive: true });
    for (const name of ["Robin", "Avery"]) {
      const id = name.toLowerCase();
      await seedTwitterUser(db, id, { name, nick: id, profileImage: null });
      await copyFile(png, path.join(avatarDir, `${id}.png`));
    }
    const maple = await seedTag(db, "maple");
    const meadow = await seedTag(db, "meadow");
    const orchard = await seedTag(db, "orchard");
    const orchid = await seedTag(db, "orchid");
    const tags: Record<number, { id: number }[]> = {
      60: [maple, orchard],
      58: [meadow],
      57: [maple, meadow],
    };

    for (let n = 1; n <= librarySize; n++) {
      const createdAt = new Date(Date.UTC(2025, 0, 1, 0, n));
      const title = postTitle(n);
      const post = await seedPost(db, source.id, {
        jsonSourceId: `sample-${n}`,
        userId: n === 60 || n === 58 ? "robin" : "avery",
        title,
        content:
          n === 60
            ? `${title} ${"The orchard is full of maple trees. ".repeat(10)}`
            : title,
        date: createdAt.toISOString(),
        createdAt,
        url: `https://example.invalid/posts/${n}`,
        metadataPath: null,
      });
      await db.insert(schema.postTags).values(
        (tags[n] ?? [orchid]).map((tag) => ({
          postId: post.id,
          tagId: tag.id,
        })),
      );
      await copyFile(png, path.join(media, imagePath(n)));
      await seedMediaItem(db, post.id, {
        filePath: imagePath(n),
        width: 480,
        height: 320,
        capturedAt: createdAt,
        createdAt,
      });
      if (n === librarySize) {
        await writeFile(
          path.join(root, "library.json"),
          JSON.stringify({ newestPostId: post.id }),
        );
      }
    }
  } finally {
    client.close();
  }
}

async function verifyCounts(url: string, expected: number) {
  // First summary read creates a cached snapshot. Do it after seeding, before workers.
  const response = await fetch(`${url}/api/statistics?section=summary`);
  assert(response.ok, `Statistics returned HTTP ${response.status} on ${url}`);
  const summary = await response.json();
  assert.equal(summary.totalPosts, expected, `Unexpected post count on ${url}`);
  assert.equal(
    summary.totalMediaItems,
    expected,
    `Unexpected media count on ${url}`,
  );
}

export default async function globalSetup() {
  if (externalURL) return;
  assert(
    runDir && baseURL && emptyBaseURL,
    "Use npm run test:e2e to start isolated servers",
  );
  await seed(runDir);
  await verifyCounts(baseURL, librarySize);
  await verifyCounts(emptyBaseURL, 0);
  const response = await fetch(new URL(imagePath(librarySize), baseURL));
  assert(
    response.ok && response.headers.get("content-type") === "image/png",
    "Missing sample image",
  );
  await response.arrayBuffer();
}
