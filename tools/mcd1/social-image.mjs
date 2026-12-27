// Draws public/og-image-mcd1.png, the picture chats show under links to the Dungeons 1 pages,
// and the tab and home screen icons of those pages.
// Same layout as public/og-image.png. Needs the app running (its font) and Playwright Chromium.
//   npm run dev, then node tools/mcd1/social-image.mjs
/* global document */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const root = join(import.meta.dirname, "../..");
const golem = readFileSync(join(root, "public/mddex-logo-mcd1.svg"), "utf8");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto("http://localhost:3000/mcd1/catalog");
await page.waitForLoadState("networkidle");
await page.evaluate((svg) => {
  const picture = document.createElement("div");
  picture.innerHTML = `<div style="position:fixed;inset:0;z-index:99;background:#050c0f;color:#e9eeee;font-family:'IBM Plex Mono',monospace;font-weight:500">
    <span class="art" style="left:62px;top:56px;width:46px">${svg}</span>
    <span style="position:absolute;left:128px;top:62px;font-size:33px;line-height:44px;font-weight:400">MDDEX</span>
    <div style="position:absolute;left:68px;top:206px;font-size:85px;line-height:90px">Minecraft<br>Dungeons 1</div>
    <div style="position:absolute;left:68px;top:404px;font-size:60px;line-height:80px;color:#7fe3ff">Build maker.</div>
    <span class="art" style="right:96px;top:135px;width:360px">${svg}</span></div>
    <style>.art{position:absolute}.art svg{display:block;width:100%;height:auto}</style>`;
  document.documentElement.append(picture);
}, golem);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.screenshot({ path: join(root, "public/og-image-mcd1.png") });
for (const [name, size, art, background] of [
  ["favicon-mcd1-48x48.png", 48, 48, "transparent"],
  ["apple-touch-icon-mcd1.png", 180, 132, "#050c0f"],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${background}"><div style="width:${art}px;height:${art}px">${golem}</div>`);
  await page.screenshot({ path: join(root, "public", name), omitBackground: true });
}
await browser.close();
