import { expect, test } from "@playwright/test";

test.describe("documentation", () => {
  test("browses the docs overview and individual guides", async ({ page }) => {
    await page.goto("/docs");
    await expect(page.getByRole("heading", { level: 1, name: "RepoPulse docs" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Quick start/ }).first()).toBeVisible();

    await page
      .getByRole("link", { name: /Quick start/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/docs\/quick-start$/);
    await expect(page.getByRole("heading", { level: 1, name: "Quick start" })).toBeVisible();
    await expect(page.locator(".docs-prose")).toContainText("Open the generator");
    await expect(page.locator(".docs-prose pre").first()).toBeVisible();

    // Sidebar navigation updates the active document.
    await page
      .getByRole("navigation", { name: "Documentation" })
      .getByRole("link", { name: "Themes & customization" })
      .click();
    await expect(page).toHaveURL(/\/docs\/themes$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Themes & customization" }),
    ).toBeVisible();
    await expect(page.locator(".docs-prose table").first()).toContainText("github-dark");
    await expect(page.locator(".docs-prose")).toContainText("prefers-reduced-motion");

    await page.goto("/docs/github-app");
    await expect(page.getByRole("heading", { level: 1, name: "GitHub App setup" })).toBeVisible();
    await expect(page.locator(".docs-prose")).toContainText("Administration");
    await expect(page.locator(".docs-prose")).toContainText("Read-only");

    await page.goto("/docs/self-hosting");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Self-hosting");
    await expect(page.locator(".docs-prose")).toContainText("docker compose up -d db");
  });

  test("returns a friendly 404 for unknown docs and pages", async ({ page }) => {
    const response = await page.goto("/docs/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("drifted out of view");
  });

  test("sign-in page explains missing configuration without leaking secrets", async ({ page }) => {
    await page.goto("/signin");
    const body = page.locator("main");
    await expect(body).toContainText(/Sign in to RepoPulse|Connected mode needs configuration/);
    const text = await body.innerText();
    expect(text).not.toMatch(/postgresql:\/\//);
    expect(text).not.toMatch(/ghp_|github_pat_/);
  });
});
