import { expect, test } from "@playwright/test";
import { emptyBaseURL } from "./e2e/library";
import { openStatistics } from "./e2e/rankings";

test.use({ baseURL: emptyBaseURL });

test("an empty gallery explains how to add media", async ({ page }) => {
  await page.goto("/gallery");
  await expect(
    page
      .getByRole("paragraph")
      .filter({ hasText: "No media found. Add sources" }),
  ).toBeVisible();
  await expect(
    page.getByTestId("masonry-grid").getByRole("button"),
  ).toHaveCount(0);
});

test("an empty timeline shows no posts", async ({ page }) => {
  await page.goto("/timeline");
  await expect(
    page.getByRole("paragraph").filter({ hasText: /^No posts found\.$/ }),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("all three rankings reflect the empty library", async ({ page }) => {
  for (const { region, response } of await openStatistics(page)) {
    expect(await response.json(), response.url()).toEqual([]);
    await expect(
      region.getByText("No rankings found for this section."),
    ).toBeVisible();
    await expect(region.getByRole("article")).toHaveCount(0);
  }
});
