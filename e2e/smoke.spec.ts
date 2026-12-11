import { expect, test } from "@playwright/test";

test.describe("RoadOST smoke", () => {
  test("landing → demo Start → preset stops demo → Stop → recap", async ({ page }) => {
    await page.addInitScript(() => {
      try {
        localStorage.setItem("roadost.onboarding.v1", "done");
      } catch {
        // Storage may be unavailable in some browsers.
      }
    });

    await page.goto("./");
    await expect(page.getByRole("heading", { name: /Your drive/i })).toBeVisible();
    await expect(page.getByText("Not a song generator.")).toBeVisible();
    await expect(page.getByText("GPL-3.0-or-later")).toBeVisible();

    await page.getByRole("button", { name: /Play a 90s demo/i }).click();
    await expect(page).toHaveURL(/view=studio/);
    await expect(page.getByRole("button", { name: /Start score/i })).toBeVisible();

    await page.getByRole("button", { name: /Start score/i }).click();
    await expect(page.locator("#status-line")).toContainText(/Demo running|Score running/i, {
      timeout: 15_000
    });
    await expect(page.getByRole("button", { name: /Stop score/i })).toBeVisible();
    await expect(page.locator("#timeline-play")).toHaveAttribute("data-playing", "true");

    await page.locator('.preset-btn[data-preset="sunny-neighborhood"]').click();
    await expect(page.locator("#status-line")).toContainText(/Sunny neighborhood loaded/i);
    await expect(page.locator("#timeline-play")).toHaveAttribute("data-playing", "false");
    await expect(page.locator("#timeline-play")).toHaveText(/Play timeline/i);

    const downloadPromise = page.waitForEvent("download", { timeout: 15_000 }).catch(() => null);
    await page.getByRole("button", { name: /Stop score/i }).click();
    await downloadPromise;

    await expect(page.locator("#status-line")).toContainText(/Score stopped/i, {
      timeout: 15_000
    });
    await expect(page.locator("#recap-root")).toBeVisible();
    await expect(page.getByText("Drive recap")).toBeVisible();
    await expect(page.getByText("Your road, scored.")).toBeVisible();
    await expect(page.locator("#recap-root").getByText("Duration")).toBeVisible();
    await expect(page.locator("#recap-root").getByText("Peak energy")).toBeVisible();
  });
});
