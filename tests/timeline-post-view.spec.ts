import { expect, test } from "@playwright/test";
import { expectDecoded } from "./e2e/assertions";
import { imagePath, newestPostId, postTitle } from "./e2e/library";

test("timeline post container click opens the full post view", async ({
  page,
}) => {
  await page.goto("/timeline");
  const card = page.getByRole("article").filter({ hasText: postTitle(60) });
  // The overflow toggle appears after hydration. Click in the card's 1rem
  // padding, away from the post body, media, links and buttons.
  await expect(card.getByRole("button", { name: "Show More" })).toBeVisible();
  await card.click({ position: { x: 8, y: 8 } });

  await expect(page).toHaveURL(`/post/${newestPostId()}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    postTitle(60),
  );
  await expect(page.getByText("#maple", { exact: true })).toBeVisible();
});

test("clicking post media still opens the lightbox instead of navigating", async ({
  page,
}) => {
  await page.goto("/timeline");
  const image = page
    .getByRole("article")
    .locator(`img[src="${imagePath(60)}"]`);
  await expectDecoded(image, imagePath(60));
  await image.click();

  const lightbox = page.getByLabel("Close lightbox", { exact: true });
  await expectDecoded(lightbox.locator("img"), imagePath(60));
  await expect(page).toHaveURL("/timeline");
});
