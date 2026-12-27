import { expect, test, type Page } from "@playwright/test";
import type { Mcd1Build } from "../src/features/mcd1/mcd1.schema";

const gear = (item: string) => ({
  melee: {
    item,
    enchantments: [null, null, null],
    gilded: { slug: "looting", tier: 3 as const },
  },
  ranged: null,
  armor: null,
});
const artifacts = ["harvester", null, null];
const artifactPower = [null, null, null];
const build: Mcd1Build = {
  id: "local",
  name: "Hawk farm",
  updatedAt: "2026-01-01T00:00:00.000Z",
  gear: gear("hawkbrand"),
  artifacts,
  artifactPower,
  variants: [
    { id: "boss", name: "Boss fights", gear: gear("claymore"), artifacts, artifactPower },
  ],
};
const posted = {
  id: "1ca81d62-4caf-4c40-9742-7e96679dfe50",
  name: build.name,
  build,
  tags: ["Solo"],
  description: [{ type: "paragraph", content: [[{ text: "Loot everything." }]] }],
  displayName: "Aurora",
  discord: "",
  createdAt: 1_790_000_000,
  updatedAt: 1_790_000_000,
};

/** Answers like the server, and fails the test when a page forgets which game it is for. */
async function serve(page: Page) {
  const saved: { method: string; body: { build: typeof build; name: string } }[] = [];
  const wrongGame: string[] = [];
  await page.route("**/api/community-builds**", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/auth/session"))
      return route.fulfill({
        json: { email: "creator@example.com", displayName: "Aurora", expiresAt: 4_000_000_000 },
      });
    if (request.method() !== "GET") {
      saved.push({ method: request.method(), body: request.postDataJSON() });
      return route.fulfill({ status: 201, json: { id: posted.id } });
    }
    if (url.searchParams.get("game") !== "1") wrongGame.push(request.url());
    if (url.pathname.endsWith("/tags")) return route.fulfill({ json: { tags: ["Solo"] } });
    if (url.pathname === "/api/community-builds")
      return route.fulfill({ json: { builds: [posted], hasMore: false } });
    return route.fulfill({ json: posted });
  });
  return { saved, wrongGame };
}

test("a community build is found, read, copied and edited", async ({ page }) => {
  const server = await serve(page);
  await page.goto("/mcd1/build");
  await page.getByRole("link", { name: "Community builds" }).click();
  await expect(page).toHaveURL(/\/mcd1\/community$/);
  await expect(page.getByRole("img", { name: "Melee: Hawkbrand" })).toBeVisible();
  await page.getByRole("link", { name: "Hawk farm" }).click();
  const equipment = page.getByLabel("Build equipment");
  await expect(equipment.getByRole("link", { name: "Gilded enchantment: Looting · Tier III" })).toHaveAttribute("href", /^\/mcd1\/catalog\/looting/);
  await expect(equipment.getByRole("link", { name: "Built in: Critical Hit · Tier I" })).toBeVisible();
  await page.getByRole("radio", { name: "Variant II: Boss fights" }).click();
  await expect(equipment.getByRole("link", { name: "Melee Claymore" })).toHaveAttribute("href", "/mcd1/catalog/claymore");

  await page.getByRole("button", { name: "Edit this build" }).click();
  await expect(page).toHaveURL(`/mcd1/community/${posted.id}/edit`);
  await page.getByRole("textbox", { name: "Build name" }).fill("Hawk farm 2");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL(`/mcd1/community/${posted.id}`);
  expect(server.saved).toMatchObject([
    { method: "PUT", body: { name: "Hawk farm 2", build: { variants: [{ name: "Boss fights" }] } } },
  ]);

  await page.getByRole("button", { name: "Open in builder" }).click();
  await expect(page).toHaveURL(/\/mcd1\/build$/);
  await expect(page.getByRole("textbox", { name: "Loadout name" })).toHaveValue("Hawk farm");
  await expect(page.getByRole("button", { name: "Choose Melee: Hawkbrand" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Variant II: Boss fights" })).toBeVisible();
  expect(server.wrongGame).toEqual([]);
});

test("posts a saved build with its variants, or starts a new one", async ({ page }) => {
  const server = await serve(page);
  await page.addInitScript(
    ([key, value]) => {
      if (!localStorage.getItem(key!)) localStorage.setItem(key!, value!);
    },
    ["mddex.mcd1.builds.v1", JSON.stringify({ activeId: build.id, builds: [build] })],
  );
  await page.goto("/mcd1/community/new");
  await expect(page.getByText("2 variants included")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Build name" })).toHaveValue("Hawk farm");
  await page.getByRole("textbox", { name: "Description" }).fill("Loot everything.");
  await expect(page.getByRole("textbox", { name: "Display name" })).toHaveValue("Aurora");

  await page.getByRole("button", { name: "Create a new build" }).click();
  await expect(page).toHaveURL(/\/mcd1\/build\?community=post$/);
  await page.getByRole("button", { name: "Equip Sword", exact: true }).click();
  await page.getByRole("textbox", { name: "Loadout name" }).fill("Fresh");
  await page.getByRole("link", { name: /Continue to posting/ }).click();
  // The unfinished post is still there, now with the new build.
  await expect(page.getByRole("textbox", { name: "Build name" })).toHaveValue("Fresh");
  await expect(page.getByRole("textbox", { name: "Description" })).toContainText("Loot everything.");
  await page.getByRole("button", { name: /^Hawk farm/ }).click();
  await page.getByRole("button", { name: "Publish build" }).click();
  await expect(page).toHaveURL(`/mcd1/community/${posted.id}`);
  expect(server.saved).toMatchObject([
    {
      method: "POST",
      body: {
        name: "Hawk farm",
        email: "creator@example.com",
        build: { gear: { melee: { item: "hawkbrand" } }, variants: [{ name: "Boss fights" }] },
      },
    },
  ]);
  expect(server.wrongGame).toEqual([]);
});

test("fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await serve(page);
  for (const path of ["", "/new", `/${posted.id}`]) {
    await page.goto(`/mcd1/community${path}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("a community build shows and keeps the effects Mystery Armor rolled", async ({ page }) => {
  await serve(page);
  const rolled = {
    ...posted,
    build: {
      ...build,
      variants: undefined,
      gear: {
        ...build.gear,
        armor: {
          item: "mystery-armor",
          enchantments: [{ slug: "chilling", tier: 3 }, null, null],
          gilded: null,
          rolls: ["damage-reduction", "roll-poison-trap", "slower"],
        },
      },
    },
  };
  await page.route(`**/api/community-builds/${posted.id}**`, (route) => route.fulfill({ json: rolled }));
  await page.goto(`/mcd1/community/${posted.id}`);
  const equipment = page.getByLabel("Build equipment");
  for (const text of ["35% damage reduction", "Traps and poisons nearby mobs when rolling", "-10% movement speed"])
    await expect(equipment.getByText(text)).toBeVisible();
  await page.getByRole("button", { name: "Open in builder" }).click();
  await expect(page.getByRole("button", { name: "Armor effect 1: 35% damage reduction" })).toBeVisible();
});
