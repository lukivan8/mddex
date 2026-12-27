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

  await page.getByRole("button", { name: "Share build" }).click();
  const dialog = page.getByRole("dialog", { name: "Share build" });
  await expect(dialog.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await expect(dialog.getByRole("img", { name: "Build image preview" })).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Save image" }).click();
  expect((await download).suggestedFilename()).toBe("mddex-crit-sword.png");
  await page.keyboard.press("Escape");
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
  // Passing through a field without a change does not count as an edit.
  const stored = () => page.evaluate(() => localStorage.getItem("mddex.mcd1.builds.v1"));
  const before = await stored();
  await melee.focus();
  await melee.blur();
  expect(await stored()).toBe(before);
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

test("keeps variants apart, on this device and in the link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/mcd1/build");
  const name = page.getByRole("textbox", { name: "Loadout name" });
  await name.fill("Farming");
  await page.getByRole("button", { name: "Equip Sword", exact: true }).click();
  await page.getByRole("button", { name: "Add variant" }).click();
  await expect(name).toHaveValue("");
  await expect(name).toHaveAttribute("placeholder", "Variant II name");
  // It starts as a copy of the loadout on screen.
  await expect(page.getByRole("button", { name: "Choose Melee: Sword" })).toBeVisible();
  await name.fill("Boss fights");
  await page.getByRole("button", { name: "Equip Hawkbrand" }).click();
  await page.getByRole("radio", { name: "Variant I: Farming" }).click();
  await expect(page.getByRole("button", { name: "Choose Melee: Sword" })).toBeVisible();
  await page.getByRole("button", { name: "Share build" }).click();
  await expect(page.getByRole("button", { name: "Link copied" })).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await page.goto(link);
  await page.getByRole("radio", { name: "Variant II: Boss fights" }).click();
  await expect(page.getByRole("button", { name: "Choose Melee: Hawkbrand" })).toBeVisible();
  await page.getByRole("button", { name: "Back to my builds" }).click();
  await page.reload();
  await page.getByRole("radio", { name: "Variant II: Boss fights" }).click();
  await expect(name).toHaveValue("Boss fights");
  await page.getByRole("button", { name: "Delete variant" }).click();
  await page.getByRole("dialog", { name: "Delete variant?" }).getByRole("button", { name: "Delete variant" }).click();
  await expect(name).toHaveValue("Farming");
  await expect(page.getByRole("radio", { name: /Variant II/ })).toHaveCount(0);
});

test("draws a full build as a square image", async ({ page }) => {
  const worn = (item: string) => ({
    item,
    enchantments: [null, null, null],
    gilded: { slug: "prospector", tier: 3 },
  });
  const saved = {
    id: "full",
    name: "Full",
    updatedAt: "2026-01-01T00:00:00.000Z",
    gear: {
      melee: { ...worn("hawkbrand"), enchantments: ["sharpness", "leeching", "looting"].map((slug) => ({ slug, tier: 3 })) },
      ranged: worn("harp-crossbow"),
      armor: { ...worn("wolf-armor"), enchantments: ["cool-down", "deflect", "protection"].map((slug) => ({ slug, tier: 3 })) },
    },
    artifacts: ["harvester", "gong-of-weakening", "iron-hide-amulet"],
    artifactPower: [null, null, null],
  };
  await page.addInitScript(
    (value) => localStorage.setItem("mddex.mcd1.builds.v1", value),
    JSON.stringify({ activeId: "full", builds: [saved] }),
  );
  await page.goto("/mcd1/build");
  const size = async () => {
    await page.getByRole("button", { name: "Share build" }).click();
    const image = page.getByRole("img", { name: "Build image preview" });
    await expect(image).toHaveJSProperty("complete", true);
    return image.evaluate((node: HTMLImageElement) => [node.naturalWidth, node.naturalHeight]);
  };
  expect(await size()).toEqual([1080, 1080]);
  await page.keyboard.press("Escape");
  // Too little for a square: the image ends with the last card.
  await page.getByRole("button", { name: "Clear Armor" }).click();
  const [width, height] = await size();
  expect(width).toBe(1080);
  expect(height).toBeLessThan(1000);
});

test("sets the random effects of Mystery Armor", async ({ page }) => {
  await page.goto("/mcd1/build");
  await page.getByRole("button", { name: "Choose Armor" }).click();
  const search = page.getByRole("searchbox");
  await search.fill("mystery");
  await search.press("Enter");
  // Both effects come before the enchantments; the drawback is only there when asked for.
  for (const [title, query] of [
    ["Choose Effect 1 for Mystery Armor", "damage reduction"],
    ["Choose Effect 2 for Mystery Armor", "negate"],
  ]) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await search.fill(query);
    await search.press("Enter");
  }
  await expect(page.getByRole("heading", { name: "Choose Enchantment 1 for Mystery Armor" })).toBeVisible();
  const loadout = page.getByRole("region", { name: "Active loadout" });
  await loadout.getByRole("button", { name: "Armor drawback: empty" }).click();
  await expect(page.getByText("3 compatible drawbacks")).toBeVisible();
  await page.getByRole("button", { name: "Choose -10% movement speed" }).click();
  for (const name of [
    "Armor effect 1: 35% damage reduction",
    "Armor effect 2: 30% chance to negate hits",
    "Armor drawback: -10% movement speed",
  ])
    await expect(loadout.getByRole("button", { name })).toBeVisible();
  // The buttons of all eight slots stay inside the picker.
  const flowFits = () =>
    page
      .getByRole("group", { name: "Slots of this item" })
      .evaluate((node) => node.scrollWidth <= node.clientWidth);
  expect(await flowFits()).toBe(true);
  await page.reload();
  await page.getByRole("radio", { name: "Summary" }).click();
  const summary = page.getByRole("region", { name: "Build summary" });
  await expect(summary.getByText("55%")).toBeVisible();
  await expect(summary.getByRole("region", { name: "Mystery Armor" })).toContainText("-10% movement speed");
  await page.setViewportSize({ width: 390, height: 844 });
  await loadout.getByRole("button", { name: "Armor effect 1: 35% damage reduction" }).click();
  await expect(page.getByRole("heading", { name: "Choose Effect 1 for Mystery Armor" })).toBeVisible();
  expect(await flowFits()).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
