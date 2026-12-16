import { expect, test } from "@playwright/test";
import {
  expectDecoded,
  expectGalleryNavigation,
  expectNextPage,
} from "./e2e/assertions";
import { imagePath, postTitle } from "./e2e/library";
import { settingsTest } from "./e2e/settings";

test("timeline page loads", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/timeline");
  await expect(
    page.getByRole("combobox", { name: /Search timeline/ }),
  ).toBeVisible();
  await expect(page.getByRole("article").first()).toContainText(postTitle(60));
});

test("timeline search interaction", async ({ page }) => {
  await page.goto("/timeline");
  const search = page.getByRole("combobox", { name: /Search timeline/ });
  await search.fill("source:twitter tag:maple ");
  await expect(search).toHaveValue("source:twitter tag:maple ");
  const posts = page.getByRole("article");
  await expect(posts).toHaveCount(2);
  await expect(posts.locator(`img[src="${imagePath(60)}"]`)).toBeVisible();
  await expect(posts.locator(`img[src="${imagePath(57)}"]`)).toBeVisible();
});

test("timeline lightbox opens", async ({ page }) => {
  await page.goto("/timeline");
  const post = page.getByRole("article").filter({ hasText: postTitle(60) });
  const media = post.getByRole("button").filter({
    has: page.locator(`img[src="${imagePath(60)}"]`),
  });
  await expectDecoded(media.locator("img"), imagePath(60));

  // Exercise keyboard activation separately from the mouse navigation test.
  await media.press("Enter");
  const lightbox = page.getByLabel("Close lightbox", { exact: true });
  await expectDecoded(lightbox.locator("img"), imagePath(60));
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
});

test("timeline sorting interaction", async ({ page }) => {
  await page.goto("/timeline");
  const first = page.getByRole("article").first();
  await expect(first.locator('img[alt=""]')).toHaveAttribute(
    "src",
    imagePath(60),
  );
  const sortSelect = page.locator("select:visible");
  await sortSelect.selectOption("created");
  await expect(sortSelect).toHaveValue("created");
  await page.getByRole("button", { name: "Toggle sort direction" }).click();
  await expect(first.locator('img[alt=""]')).toHaveAttribute(
    "src",
    imagePath(1),
  );
});

test("timeline defaults to infinite scroll mode", async ({ page }) => {
  await page.goto("/timeline");
  await expect(page.getByRole("article").nth(19)).toBeVisible();
  await expect(page.locator('div[class*="sentinel"]:visible')).toBeVisible();
  await expect(page.getByRole("button", { name: "Load More" })).toBeHidden();
});

test("timeline infinite scroll loads more posts", async ({ page }) => {
  await expectNextPage(page, "timeline");
});

settingsTest(
  "timeline post condensing settings and toggle interaction",
  async ({ page }) => {
    await page.goto("/settings");
    const settings = page.locator("[data-hydrated='true']");
    await expect(settings).toBeVisible();
    await expect(settings.locator("#condensePostText")).toBeChecked();
    await settings.locator("#condensePostLines").fill("1");
    await settings.getByRole("button", { name: "Save Changes" }).click();
    await expect(
      page.getByText("Settings saved and updated successfully!"),
    ).toBeVisible({ timeout: 15000 });

    await page.goto("/timeline");
    const post = page.getByRole("article").filter({ hasText: postTitle(60) });
    const body = post.locator('div[class*="postContent"]');
    const showMore = post.getByRole("button", { name: "Show More" });
    await expect(showMore).toBeVisible();
    await expect(body).toHaveCSS("-webkit-line-clamp", "1");
    const collapsedHeight = await body.evaluate(
      (element) => element.clientHeight,
    );
    await showMore.click();
    const showLess = post.getByRole("button", { name: "Show Less" });
    await expect(showLess).toBeVisible();
    expect(
      await body.evaluate((element) => element.clientHeight),
    ).toBeGreaterThan(collapsedHeight);
    await showLess.click();
    await expect(showMore).toBeVisible();
    expect(await body.evaluate((element) => element.clientHeight)).toBe(
      collapsedHeight,
    );
  },
);

test("timeline user click navigates to gallery with user filter", async ({
  page,
}) => {
  await page.goto("/timeline");
  const post = page.getByRole("article").filter({ hasText: postTitle(60) });
  await post.getByRole("button").filter({ hasText: "Robin" }).click();
  await expectGalleryNavigation(page, "user:Robin ", [60, 58]);
});
