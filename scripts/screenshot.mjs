// Capture desktop and mobile screenshots of the running local app (`npm run dev`).
// Saves PNGs in a temporary folder (never inside the repo) and prints their paths
// plus any runtime errors found on the page.
//   npm run screenshot -- /collection /catalog/melee-weapons/pickaxe
//   APP_URL=http://localhost:3001 npm run screenshot -- /build
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const baseUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const rawPaths = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const paths = rawPaths.length ? rawPaths : ["/"];
const mobileOnly = process.argv.includes("--mobile");
const desktopOnly = process.argv.includes("--desktop");
const viewports = [
  ...(!mobileOnly ? [{ label: "desktop", width: 1280, height: 800 }] : []),
  ...(!desktopOnly ? [{ label: "mobile", width: 390, height: 844 }] : []),
];

const outDir = mkdtempSync(join(tmpdir(), "mddex-shots-"));
const slugify = (path) =>
  path.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-") || "home";

let browser;
let hadErrors = false;
try {
  browser = await chromium.launch();
  for (const path of paths) {
    const url = path.startsWith("http") ? path : `${baseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
      const errors = [];
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console.error: ${message.text()}`);
      });
      try {
        await page.goto(url, { waitUntil: "networkidle", timeout: 20_000 });
      } catch (error) {
        if (String(error?.message || "").includes("ERR_CONNECTION_REFUSED")) {
          console.error(`Could not connect to ${baseUrl}. Start the app first with \`npm run dev\`.`);
          process.exitCode = 1;
          await page.close();
          break;
        }
        throw error;
      }
      const file = join(outDir, `${slugify(path)}-${vp.label}.png`);
      await page.screenshot({ path: file, fullPage: true });
      const overflow = await page.evaluate(
        () => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth,
      );
      console.log(`${file}${overflow ? "  [horizontal overflow]" : ""}`);
      if (errors.length) {
        hadErrors = true;
        for (const error of errors) console.error(`  ! ${error}`);
      }
      await page.close();
    }
    if (process.exitCode) break;
  }
} finally {
  if (browser) await browser.close();
}

if (hadErrors) process.exitCode = 1;
