import { expect, type Page } from "@playwright/test";

const rankings = {
  topTags: "Top Tags",
  topUsers: "Top Users",
  topExtractors: "Top Extractors",
};

export async function openStatistics(page: Page) {
  // Each ranking loads independently. A failed request also renders the empty message.
  const pending = Object.entries(rankings).map(async ([section, name]) => {
    const response = await page.waitForResponse((res) => {
      const url = new URL(res.url());
      return (
        url.pathname === "/api/statistics" &&
        url.searchParams.get("section") === section
      );
    });
    expect(response.ok(), `${section} returned HTTP ${response.status()}`).toBe(
      true,
    );
    return { region: page.getByRole("region", { name }), response };
  });
  const [results] = await Promise.all([
    Promise.all(pending),
    page.goto("/statistics"),
  ]);
  return results;
}
