import { expect, test } from "@playwright/test";
import {
  expectGalleryResults,
  gallerySearch,
  openGallery,
} from "./e2e/assertions";

test.describe("Search Autocomplete E2E", () => {
  test.beforeEach(async ({ page }) => {
    await openGallery(page);
    await expect(page.getByTestId("loading-skeleton")).toBeHidden();
  });

  test("should show column suggestions when typing search prefix", async ({
    page,
  }) => {
    const searchInput = gallerySearch(page);
    await expect(searchInput).toBeVisible();

    // Type the start of a column prefix
    await searchInput.focus();
    await searchInput.pressSequentially("ta", { delay: 50 });
    await expect(searchInput).toHaveValue("ta");

    // Dropdown should be visible
    const dropdown = page.locator("#search-autocomplete-listbox");
    await expect(dropdown).toBeVisible();

    // Check suggestions list matching "ta"
    const firstOption = page.locator("#suggestion-item-0");
    await expect(firstOption).toBeVisible();
    await expect(firstOption).toContainText("tag:");

    // Press Tab to complete the column prefix
    await page.keyboard.press("Tab");

    // The input should now contain "tag:"
    await expect(searchInput).toHaveValue("tag:");
  });

  test("should support keyboard navigation (Arrow keys and Enter)", async ({
    page,
  }) => {
    const searchInput = gallerySearch(page);
    await searchInput.focus();
    await searchInput.pressSequentially("t", { delay: 50 });
    await expect(searchInput).toHaveValue("t");

    const dropdown = page.locator("#search-autocomplete-listbox");
    await expect(dropdown).toBeVisible();

    const firstOption = page.locator("#suggestion-item-0");
    const secondOption = page.locator("#suggestion-item-1");

    await expect(firstOption).toHaveAttribute("aria-selected", "true");
    await expect(secondOption).toHaveAttribute("aria-selected", "false");

    // Navigate to the next suggestion
    await page.keyboard.press("ArrowDown");
    await expect(firstOption).toHaveAttribute("aria-selected", "false");
    await expect(secondOption).toHaveAttribute("aria-selected", "true");

    // Select it
    await page.keyboard.press("Enter");
    const val = await searchInput.inputValue();
    expect(val.toLowerCase()).toContain("title:");
  });

  test("should show static completions for source and extractor filters", async ({
    page,
  }) => {
    const searchInput = gallerySearch(page);

    await searchInput.focus();
    await searchInput.pressSequentially("extractor:", { delay: 50 });
    await expect(searchInput).toHaveValue("extractor:");

    const dropdown = page.locator("#search-autocomplete-listbox");
    await expect(dropdown).toBeVisible();

    // Playwright automatically retries this assertion until the asynchronous static suggestions load!
    await expect(dropdown).toContainText("twitter");
    await expect(dropdown).toContainText("pixiv");

    const suggestionCount = await page
      .locator('[class*="suggestionItem"]')
      .count();
    expect(suggestionCount).toBeGreaterThanOrEqual(2);
  });

  test("should close dropdown on Escape press", async ({ page }) => {
    const searchInput = gallerySearch(page);
    await searchInput.focus();
    await searchInput.pressSequentially("ta", { delay: 50 });
    await expect(searchInput).toHaveValue("ta");

    const dropdown = page.locator("#search-autocomplete-listbox");
    await expect(dropdown).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dropdown).not.toBeVisible();
  });

  test("should show context-aware suggestions (co-occurring tags)", async ({
    page,
  }) => {
    const searchInput = gallerySearch(page);
    const [response] = await Promise.all([
      page.waitForResponse((res) => {
        const { pathname, searchParams } = new URL(res.url());
        return (
          pathname === "/api/autocomplete" &&
          searchParams.get("column") === "tag" &&
          searchParams.get("q") === "orc" &&
          searchParams.get("context") === "tag:maple"
        );
      }),
      searchInput.fill("tag:maple tag:orc"),
    ]);
    expect(response.ok(), response.url()).toBe(true);

    // The more popular "orchid" never occurs with "maple".
    const suggestions = page.getByRole("listbox", {
      name: "Search suggestions",
    });
    await expect(suggestions.getByRole("option")).toHaveCount(1);
    await expect(
      suggestions.getByRole("option", { name: /orchard/, selected: true }),
    ).toBeVisible();
    await expect(suggestions).not.toContainText("orchid");

    await searchInput.press("Enter");
    await expect(searchInput).toHaveValue("tag:maple tag:orchard ");
    await expectGalleryResults(page, [60]);
  });
});
