import { expect, type Locator, type Page } from "@playwright/test";
import { imagePath, postTitle } from "./library";

// Streaming navigation can temporarily leave hidden server markup in the DOM.
export function gallerySearch(page: Page) {
  return page.getByRole("combobox", { name: /^Search \(e\.g\./ });
}

export function galleryGrid(page: Page) {
  return page.getByTestId("masonry-grid").filter({ visible: true });
}

export async function openGallery(page: Page) {
  await page.goto("/gallery");
  // Server-rendered images can decode before React attaches the event handlers.
  await expect(galleryGrid(page)).toHaveAttribute("data-hydrated", "true");
}

export async function expectDecoded(image: Locator, expectedPath: string) {
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", expectedPath);
  const decoded = await image.evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return img.naturalWidth > 0 && img.naturalHeight > 0;
  });
  expect(decoded, expectedPath).toBe(true);
}

export async function expectGalleryResults(
  page: Page,
  posts: readonly number[],
) {
  const grid = galleryGrid(page);
  await expect(grid.locator("img")).toHaveCount(posts.length);
  for (const post of posts) {
    await expect(
      grid.getByAltText(postTitle(post), { exact: true }),
    ).toBeVisible();
  }
}

export async function expectGalleryNavigation(
  page: Page,
  query: string,
  posts: readonly number[],
) {
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === "/gallery" && url.searchParams.get("search") === query,
    { timeout: 15_000 },
  );
  // The router updates the URL before the gallery has finished streaming.
  await expect(gallerySearch(page)).toHaveValue(query, { timeout: 15_000 });
  await expectGalleryResults(page, posts);
}

export async function expectNextPage(page: Page, feed: "gallery" | "timeline") {
  const container =
    feed === "gallery" ? galleryGrid(page) : page.getByRole("article");
  const first = container.locator(`img[src="${imagePath(60)}"]`);

  async function openAndScroll() {
    await page.goto(`/${feed}`);
    await expect(first).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  }

  // Watch from navigation onward as the sentinel may trigger during layout.
  const [response] = await Promise.all([
    page.waitForResponse((res) => {
      const url = new URL(res.url());
      return (
        url.pathname === `/api/${feed}` && !!url.searchParams.get("cursor")
      );
    }),
    openAndScroll(),
  ]);
  expect(response.ok(), `${response.status()} ${response.url()}`).toBe(true);
  const data = await response.json();
  // The 60 posts sort newest first, with 50 gallery groups or 20 timeline posts per page.
  const expected = imagePath(feed === "gallery" ? 10 : 40);
  const received =
    feed === "gallery"
      ? data.items[0].item.filePath
      : data.posts[0].mediaItems[0].url;
  expect(received).toBe(expected);
  const appended = container.locator(`img[src="${expected}"]`);
  await appended.scrollIntoViewIfNeeded();
  await expectDecoded(appended, expected);
  await expect(first).toBeVisible();
}
