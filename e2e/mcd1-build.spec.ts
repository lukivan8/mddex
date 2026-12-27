import { expect, test } from "@playwright/test";

test("fills a whole item without leaving the picker", async ({ page }) => {
  await page.goto("/mcd1/build");
  const search = page.getByRole("searchbox");
  await search.fill("hawkb");
  await search.press("Enter");
  // From here on only the keyboard: every pick opens the next empty slot.
  for (const [title, query] of [
    ["Choose Enchantment 1 for Hawkbrand", "sharp"],
    ["Choose Enchantment 2 for Hawkbrand", "sharp"],
    ["Choose Enchantment 3 for Hawkbrand", "void str"],
    ["Choose Gilded Enchantment for Hawkbrand", "loot"],
  ]) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(search).toBeFocused();
    await page.keyboard.type(query);
    await page.keyboard.press("Enter");
  }
  const loadout = page.getByRole("region", { name: "Active loadout" });
  for (const name of [
    "Melee enchantment 1: Sharpness III",
    "Melee enchantment 2: Sharpness III",
    "Melee enchantment 3: Void Strike III",
    "Melee gilded enchantment: Looting III",
  ])
    await expect(loadout.getByRole("button", { name, exact: true })).toBeVisible();
  // Nothing is left to fill, so the picker stays; going back is one click.
  await page.getByRole("button", { name: "Go to enchantment 2: Sharpness III" }).click();
  await page.getByRole("button", { name: "Select Sharpness tier I", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Choose Enchantment 2 for Hawkbrand" })).toBeVisible();
  await expect(loadout.getByRole("button", { name: "Melee enchantment 2: Sharpness I", exact: true })).toBeVisible();
  // One click on the cross that shows on hover empties a slot, and only that slot.
  await loadout.getByRole("button", { name: "Melee enchantment 3: Void Strike III", exact: true }).hover();
  const cross = loadout.getByRole("button", { name: "Remove Melee enchantment 3: Void Strike III" });
  await expect(cross).toHaveCSS("opacity", "1");
  await cross.click();
  await expect(loadout.getByRole("button", { name: "Melee enchantment 3: empty" })).toBeVisible();
  await expect(loadout.getByRole("button", { name: "Melee gilded enchantment: Looting III", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Ranged", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Choose Ranged" })).toBeVisible();
  // What a weapon type does by itself has no icon, so it is written out.
  await search.fill("firebolt");
  await expect(page.getByRole("heading", { name: "Exploding Crossbow Explodes on impact" })).toBeVisible();
  // A type is found by its name, the basic weapon first.
  await search.fill("longbow");
  const longbows = page.getByRole("region", { name: "Longbow" }).getByRole("button", { name: /^Equip / });
  await expect(longbows).toHaveCount(3);
  await expect(longbows.first()).toHaveAccessibleName("Equip Longbow");
  await page.getByRole("checkbox", { name: "Unique" }).check();
  await expect(longbows).toHaveCount(2);
  await page.getByRole("checkbox", { name: "Soul" }).check();
  await expect(page.getByText("No matching items.")).toBeVisible();
});

test("keeps, warns about and shares a build", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/mcd1/build");
  await page.getByRole("button", { name: "Equip Sword", exact: true }).click();
  await page.getByRole("button", { name: "Select Critical Hit tier II", exact: true }).click();
  await page.getByRole("textbox", { name: "Loadout name" }).fill("Crit sword");
  await page.getByRole("button", { name: "Choose Melee: Sword" }).click();
  await page.getByRole("button", { name: "Equip Hawkbrand" }).click();
  await expect(page.getByText("Critical Hit on Hawkbrand: already built in")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Melee enchantment 1: Critical Hit II", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByRole("button", { name: "New loadout" }).click();
  await expect(page.getByRole("button", { name: "Choose Melee", exact: true })).toBeVisible();
  expect(link).toMatch(/\/mcd1\/build\?b=[\w-]{20,60}$/);
  await page.goto(link);
  await expect(page.getByText("Shared build", { exact: true })).toBeVisible();
  await expect(page).toHaveTitle("Crit sword · Minecraft Dungeons 1 | MDDEX");
  // Chats read these from the page as the server sends it.
  const html = await (await page.request.get(link)).text();
  expect(html).toContain('content="Hawkbrand: Critical Hit"');
  await expect(page.getByRole("textbox", { name: "Loadout name" })).toHaveValue("Crit sword");
  await page.getByRole("button", { name: "Save locally" }).click();
  await expect(page).toHaveURL(/\/mcd1\/build$/);
  await page.getByRole("button", { name: "Saved loadouts" }).click();
  await expect(page.getByRole("button", { name: /^Duplicate / })).toHaveCount(3);
});

test("shows power only when it is set", async ({ page }) => {
  await page.goto("/mcd1/build");
  await page.getByRole("button", { name: "Equip Sword", exact: true }).click();
  const loadout = page.getByRole("region", { name: "Active loadout" });
  await page.getByRole("radio", { name: "Summary", exact: true }).click();
  const summary = page.getByRole("region", { name: "Build summary" });
  await expect(summary.getByRole("region", { name: "Sword" })).toBeVisible();
  await expect(summary.getByText("damage per hit")).toHaveCount(0);
  await loadout.getByText("Set item power").click();
  const melee = page.getByRole("spinbutton", { name: "Melee power" });
  await expect(page.getByRole("spinbutton", { name: "Ranged power" })).toBeDisabled();
  await melee.fill("100");
  await expect(summary.getByText(/^Power 100 · ≈ 8\d\d–1\.\d+K damage per hit$/)).toBeVisible();
  await melee.fill("999");
  await melee.blur();
  await expect(melee).toHaveValue("263");
  await page.reload();
  await expect(loadout.getByLabel("Power 263")).toBeVisible();
  await loadout.getByText("Set item power").click();
  await melee.fill("");
  await melee.blur();
  await expect(loadout.getByLabel("Power 263")).toHaveCount(0);
});

test("moves between slots on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/mcd1/build");
  await page.getByRole("button", { name: "Choose Armor" }).click();
  await page.getByRole("button", { name: "Equip Wolf Armor", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("heading", { name: "Choose Enchantment 1 for Wolf Armor" })).toBeVisible();
  await sheet.getByRole("button", { name: "Equip Acrobat" }).click();
  await expect(sheet.getByRole("heading", { name: "Choose Enchantment 2 for Wolf Armor" })).toBeVisible();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Armor enchantment 1: Acrobat III", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
