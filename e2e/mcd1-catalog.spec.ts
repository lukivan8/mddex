import { expect, test } from "@playwright/test";

test("the logo switches between the games and stays on the same page", async ({ page }) => {
  await page.goto("/mcd1/catalog");
  const logo = page.getByRole("button", { name: /Choose game/ });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  // Only the icons of the current game, so the browser has nothing to choose between.
  const icons = page.locator('link[rel="icon"]');
  await expect(icons).toHaveCount(1);
  await expect(icons).toHaveAttribute("href", "/favicon-mcd1.png");
  await expect(nav.getByRole("link")).toHaveText(["Build", "Catalog"]);
  await expect(page.getByRole("link", { name: "Community builds" })).toHaveAttribute("href", "/mcd1/community");
  // The page is drawn on the server first; the menu answers once it is live.
  await expect(async () => {
    await logo.click();
    await expect(page.getByRole("link", { name: "Dungeons 2" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Dungeons 2" })).toBeHidden();
  await expect(logo).toBeFocused();
  await logo.click();
  await page.getByRole("link", { name: "Dungeons 2" }).click();
  await expect(page).toHaveURL(/\/collection$/);
  await expect(nav.getByRole("link")).toHaveText(["Build", "Catalog", "Mobs", "Resources"]);
  await expect(icons).toHaveCount(2);
  await expect(page.locator('link[rel*="icon"][href*="mcd1"]')).toHaveCount(0);
  await logo.click();
  await page.getByRole("link", { name: "Dungeons 1" }).click();
  await expect(page).toHaveURL(/\/mcd1\/catalog$/);
  await expect(icons).toHaveCount(1);
  await expect(icons).toHaveAttribute("href", "/favicon-mcd1.png");
  await nav.getByRole("link", { name: "Build" }).click();
  await expect(page.getByRole("heading", { name: "Minecraft Dungeons 1 build maker" })).toBeVisible();
});

test("finds an item, opens its page and adds it to the build", async ({ page }) => {
  await page.goto("/mcd1/catalog/leeching");
  await expect(page).toHaveTitle("Leeching · Minecraft Dungeons 1 | MDDEX");
  await expect(page.getByText("Kills heal 9% of the mob's max health")).toBeVisible();
  await page.getByRole("main").getByRole("link", { name: "Heartstealer" }).click();
  await expect(page).toHaveURL(/\/mcd1\/catalog\/heartstealer$/);
  await page.getByRole("button", { name: "Add to build" }).click();
  await expect(page).toHaveURL(/\/mcd1\/build$/);
  await expect(page.getByRole("button", { name: "Choose Melee: Heartstealer" })).toBeVisible();

  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Catalog" }).click();
  await page.getByRole("button", { name: /Melee Weapons/ }).click();
  await page.getByRole("searchbox").fill("longbow");
  await expect(page.getByText("No items found")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("searchbox").fill("claymore");
  await page.getByRole("checkbox", { name: "Unique" }).check();
  await expect(page.getByRole("article").first()).toHaveAccessibleName("Broadsword");
  await page.getByRole("article", { name: "Broadsword" }).getByRole("link").click();
  // It says what would be replaced before replacing it.
  await expect(page.getByRole("button", { name: "Replace Heartstealer" })).toBeVisible();
  // The way back leads to the same list, even after looking at a related item.
  await page.getByRole("main").getByRole("link", { name: "Frost Slayer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Frost Slayer" })).toBeVisible();
  await page.getByRole("link", { name: "Back to catalog" }).click();
  await expect(page.getByRole("searchbox")).toHaveValue("claymore");
  await expect(page.getByRole("checkbox", { name: "Unique" })).toBeChecked();
});

test("an item page shows hits, sources and its own link preview", async ({ page, request }) => {
  await page.goto("/mcd1/catalog/broadsword");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://mddex.net/og-image-mcd1.png");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://mddex.net/mcd1/catalog/broadsword");
  await expect(page.getByRole("heading", { name: "Obsidian Pinnacle" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Runes O, S, S" })).toBeVisible();
  const firstHit = page.getByRole("table", { name: "Attack values" }).getByRole("row", { name: /Hit 1/ });
  const before = await firstHit.textContent();
  // The button turns on once the page is live, and so does the power field.
  await expect(page.getByRole("button", { name: "Add to build" })).toBeEnabled();
  await page.getByRole("spinbutton", { name: "Power" }).fill("200");
  await expect(page).toHaveURL(/power=200/);
  await expect(firstHit).not.toHaveText(before!);
  expect((await request.get("/og-image-mcd1.png")).headers()["content-type"]).toContain("image/png");
  expect((await request.get("/mcd1/catalog/no-such-item")).status()).toBe(404);
});

test("fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/mcd1/catalog");
  await expect(page.getByRole("article").first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/mcd1/catalog/rapier");
  await expect(page.getByRole("table", { name: "Attack values" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole("button", { name: /Choose game/ })).toBeVisible();
  // Drawn on the server first; the menu answers once the page is live.
  await expect(async () => {
    await page.getByRole("button", { name: "Open navigation menu" }).click({ timeout: 500 });
    await expect(page.getByRole("button", { name: "Close navigation menu" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link")).toHaveText(["Build", "Catalog", "Community builds"]);
});
