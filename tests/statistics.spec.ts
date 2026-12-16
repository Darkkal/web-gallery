import { expect, test } from "@playwright/test";
import { expectGalleryNavigation } from "./e2e/assertions";
import { openStatistics } from "./e2e/rankings";

test("a ranking card and its associated author open different gallery results", async ({
  page,
}) => {
  for (const { link, query, posts } of [
    { link: "#maple", query: "tag:maple ", posts: [60, 57] },
    { link: "Robin", query: "user:Robin ", posts: [60, 58] },
  ]) {
    await openStatistics(page);
    const card = page
      .getByRole("region", { name: "Top Tags" })
      .getByRole("article", { name: "maple", exact: true });
    const target = card.getByRole("link", { name: link });
    await expect(target).toHaveAttribute("href", /%20$/);
    await target.scrollIntoViewIfNeeded();
    await expect(target).toBeInViewport();
    await target.click();
    await expectGalleryNavigation(page, query, posts);
  }
});
