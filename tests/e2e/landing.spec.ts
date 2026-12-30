import { expect, test } from "@playwright/test";

test.describe("landing page and generator", () => {
  test("renders the hero, generator preview, gallery and theme sections", async ({ page }) => {
    await page.goto("/");
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toContainText("Know who's");
    await expect(heading).toContainText("discovering your code.");

    // Live SVG generator preview loads from the real API.
    const preview = page.locator('#generator img[alt^="Live preview"]');
    await preview.scrollIntoViewIfNeeded();
    await expect(preview).toBeVisible();
    await expect
      .poll(
        async () =>
          preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        { timeout: 25_000 },
      )
      .toBe(true);
    await expect(page.locator("#generator")).not.toContainText("Rendering live SVG from the API");

    // Gallery lists all 20 components; themes list all 15.
    await expect(page.locator("#components article")).toHaveCount(20);
    await expect(page.locator("#themes a[href^='/generator?theme=']")).toHaveCount(15);

    // Footer states the open-source license.
    await expect(page.locator("footer")).toContainText("MIT License");
  });

  test("updates the live preview and embed code when settings change", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/");

    const usernameInput = page.getByLabel("GitHub username").first();
    await usernameInput.scrollIntoViewIfNeeded();
    await usernameInput.fill("octocat");

    const preview = page.locator('#generator img[alt^="Live preview"]');
    await expect(preview).toHaveAttribute("src", /\/api\/stats\?username=octocat/, {
      timeout: 8_000,
    });

    const markdownBlock = page
      .locator("#generator code")
      .filter({ hasText: "/api/stats?username=octocat" })
      .first();
    await expect(markdownBlock).toBeVisible();
    await expect(markdownBlock).toContainText("![RepoPulse](");

    // Change theme through the accessible select.
    await page.getByRole("combobox", { name: "Theme", exact: true }).click();
    await page.getByRole("option", { name: "Dracula" }).click();
    await expect(preview).toHaveAttribute("src", /theme=dracula/, { timeout: 8_000 });
    await expect(markdownBlock).toContainText("theme=dracula");

    // Switch to another component.
    await page.getByRole("combobox", { name: "Component", exact: true }).click();
    await page.getByRole("option", { name: "Stars & forks", exact: true }).click();
    await expect(preview).toHaveAttribute("src", /\/api\/stars\?username=octocat/, {
      timeout: 8_000,
    });

    // Copy the Markdown embed code.
    await page.getByRole("button", { name: "Copy Markdown", exact: true }).click();
    await expect(page.getByRole("button", { name: "Copied!", exact: true })).toBeVisible();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard).toContain("/api/stars?username=octocat");
    expect(clipboard).toContain("theme=dracula");

    // Direct SVG tab exposes the raw URL.
    await page.getByRole("tab", { name: "Direct SVG" }).click();
    await expect(
      page
        .locator("#generator code")
        .filter({ hasText: /\/api\/stars\?username=octocat/ })
        .first(),
    ).toBeVisible();
  });

  test("shows a helpful state for a connected component in guest mode", async ({ page }) => {
    await page.goto("/");
    const component = page.getByRole("combobox", { name: "Component", exact: true });
    await component.scrollIntoViewIfNeeded();
    await component.click();
    await page.getByRole("option", { name: "Traffic line graph", exact: true }).click();

    const preview = page.locator('#generator img[alt^="Live preview"]');
    await expect(preview).toHaveAttribute("src", /\/api\/graph\?/, { timeout: 8_000 });
    await expect
      .poll(
        async () =>
          preview.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        { timeout: 20_000 },
      )
      .toBe(true);
    await expect(page.locator("#generator")).toContainText(
      "Connected components only show real traffic",
    );
  });

  test("mobile navigation and layout work without horizontal overflow", async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Know who's");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Docs" }),
    ).toBeVisible();
    await context.close();
  });
});
