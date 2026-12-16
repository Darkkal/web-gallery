import { expect, type Page, test } from "@playwright/test";
import {
  expectDecoded,
  expectGalleryResults,
  expectNextPage,
  galleryGrid,
  gallerySearch,
  openGallery,
} from "./e2e/assertions";
import { imagePath, postTitle } from "./e2e/library";

async function openLightbox(page: Page) {
  await openGallery(page);
  const tile = galleryGrid(page).getByRole("button", {
    name: postTitle(60),
    exact: true,
  });
  await expectDecoded(tile.locator("img"), imagePath(60));
  // Hover scales the tile. Let click's stability check run after pointer entry.
  await tile.hover();
  await tile.click();
  const lightbox = page.getByRole("button", { name: "Close lightbox" });
  await expectDecoded(lightbox.locator("img"), imagePath(60));
  return lightbox;
}

test("gallery page loads", async ({ page }) => {
  await openGallery(page);
  await expect(page.getByTestId("loading-skeleton")).toBeHidden();
  await expect(page).toHaveURL(/.*\/gallery/);
  await expect(gallerySearch(page)).toBeVisible();
});

test("gallery filtering", async ({ page }) => {
  await openGallery(page);
  await expect(page.locator("select").first()).toBeVisible();
  const searchInput = gallerySearch(page);
  await searchInput.fill("tag:maple ");
  await expectGalleryResults(page, [60, 57]);
});

test("gallery grid and lightbox", async ({ page }) => {
  const lightbox = await openLightbox(page);
  await expect(page.getByRole("button", { name: "#maple" })).toBeVisible();
  await page.getByRole("button", { name: "#orchard" }).click();
  await expect(lightbox).toBeHidden();
  await expect(gallerySearch(page)).toHaveValue("tag:orchard ");
  await expectGalleryResults(page, [60]);
});

test("lightbox navigation zones span full-height and handle navigation", async ({
  page,
}) => {
  const lightbox = await openLightbox(page);
  const next = lightbox.getByRole("button", { name: "Next item" });
  await expect(next).toBeVisible();
  const height = await lightbox.evaluate((node) => node.clientHeight);
  expect(
    await next.evaluate((node) => node.clientHeight),
  ).toBeGreaterThanOrEqual(height - 2);

  await next.click();
  await expectDecoded(lightbox.locator("img"), imagePath(59));
  await lightbox.getByRole("button", { name: "Previous item" }).click();
  await expectDecoded(lightbox.locator("img"), imagePath(60));
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
});

test("lightbox show/hide controls toggles, H key shortcut, and two-step Escape", async ({
  page,
}) => {
  const lightbox = await openLightbox(page);
  const toggle = lightbox.getByRole("button", { name: "Toggle controls" });
  const controls = lightbox.locator("div[data-visible]");
  const details = page.getByRole("heading", { name: "Details", exact: true });

  await expect(controls).toHaveAttribute("data-visible", "true");
  await expect(details).toBeInViewport();
  await toggle.click();
  await expect(controls).toHaveAttribute("data-visible", "false");
  await expect(details).toBeInViewport();
  await expect(toggle).toBeVisible();

  await page.keyboard.press("h");
  await expect(controls).toHaveAttribute("data-visible", "true");
  await page.keyboard.press("H");
  await expect(controls).toHaveAttribute("data-visible", "false");

  await page.keyboard.press("Escape");
  await expect(controls).toHaveAttribute("data-visible", "true");
  await expect(lightbox).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(lightbox).toBeHidden();
});

test("lightbox fit mode cycling and zoom controls", async ({ page }) => {
  const lightbox = await openLightbox(page);
  const fit = lightbox.getByRole("button", { name: "Cycle fit mode" });
  await expect(fit).toHaveAttribute("title", "Fit mode: fitBoth");
  for (const mode of ["fitWidth", "fitHeight", "fitBoth"]) {
    await fit.click();
    await expect(fit).toHaveAttribute("title", `Fit mode: ${mode}`);
  }

  const reset = lightbox.getByRole("button", { name: "Reset Zoom" });
  await expect(reset).toHaveText("100%");
  await lightbox.getByRole("button", { name: "Zoom In" }).click();
  await expect(reset).toHaveText("125%");
  await reset.click();
  await expect(reset).toHaveText("100%");
  await lightbox.getByRole("button", { name: "Zoom Out" }).click();
  await expect(reset).toHaveText("75%");
});

test.describe("touch controls", () => {
  test.use({ hasTouch: true });

  test("lightbox touch pinch-to-zoom gesture", async ({ page }) => {
    const lightbox = await openLightbox(page);
    const image = lightbox.locator("img");
    const zoom = lightbox.getByRole("button", { name: "Reset Zoom" });
    await expect(zoom).toHaveText("100%");

    const box = await image.boundingBox();
    if (!box) throw new Error("Missing lightbox image bounds");
    const touches = (distance: number) =>
      [-1, 1].map((direction, identifier) => ({
        identifier,
        clientX: box.x + box.width / 2 + direction * distance,
        clientY: box.y + box.height / 2,
      }));
    await image.dispatchEvent("touchstart", { touches: touches(10) });
    await image.dispatchEvent("touchmove", { touches: touches(20) });
    await expect(zoom).toHaveText("200%");
    await image.dispatchEvent("touchend", {
      touches: [],
      changedTouches: touches(20),
    });
    await expect(zoom).toHaveText("200%");
  });
});

test("gallery defaults to infinite scroll mode", async ({ page }) => {
  await openGallery(page);
  await expect(galleryGrid(page).getByAltText(postTitle(60))).toBeVisible();
  await expect(page.locator('div[class*="sentinel"]:visible')).toBeVisible();
  await expect(page.getByRole("button", { name: "Load More" })).toBeHidden();
});

test("gallery infinite scroll loads more items", async ({ page }) => {
  await expectNextPage(page, "gallery");
});

test("gallery column controls change column counts", async ({ page }) => {
  await openGallery(page);
  await expect(page.getByTestId("loading-skeleton")).toBeHidden();

  const label = page.locator("span", { hasText: /Columns:/ }).first();
  const decreaseBtn = page.getByRole("button", { name: "Decrease Columns" });
  const increaseBtn = page.getByRole("button", { name: "Increase Columns" });
  await expect(label).toHaveText("Columns: 4");

  await decreaseBtn.click();
  await expect(label).toHaveText("Columns: 3");

  await decreaseBtn.click();
  await decreaseBtn.click();
  await expect(label).toHaveText("Columns: 1");
  await expect(decreaseBtn).toBeDisabled();

  await increaseBtn.click();
  await increaseBtn.click();
  await expect(label).toHaveText("Columns: 3");
  await expect(decreaseBtn).toBeEnabled();
});

test("lightbox user click populates user filter search", async ({ page }) => {
  const lightbox = await openLightbox(page);
  await page.getByRole("button", { name: "Robin", exact: true }).click();
  await expect(lightbox).toBeHidden();
  await expect(gallerySearch(page)).toHaveValue("user:Robin ");
  await expectGalleryResults(page, [60, 58]);
});
