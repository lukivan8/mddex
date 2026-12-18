// Local development: build the catalog from catalog/, serve it, and start the app
// against it. Edits under catalog/ are rebuilt automatically; reload the page to see them.
// Extra arguments go to Vite, e.g. `npm run dev -- --port 3001`.
import { spawn } from "node:child_process";
import { createReadStream, existsSync, statSync, watch } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { buildCatalog, outputRoot, report } from "../tools/catalog/build.mjs";
import { catalogRoot, repoRoot } from "../tools/catalog/lib.mjs";

const port = Number(process.env.CATALOG_PORT || 3050);
const types = { ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml", ".avif": "image/avif" };

const first = buildCatalog();
report(first);
if (!first.ok) {
  console.error("\nFix the problems above, then run `npm run dev` again.");
  process.exit(1);
}

const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  const file = join(outputRoot, path);
  const headers = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
  if (!file.startsWith(outputRoot) || !existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404, headers).end("Not found");
    return;
  }
  response.writeHead(200, { ...headers, "Content-Type": types[extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(response);
});
server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${port} is in use. Stop the other \`npm run dev\`, or set CATALOG_PORT.` : error.message);
  process.exit(1);
});
server.listen(port, "127.0.0.1", () => console.log(`Local catalog: http://localhost:${port}/latest.json`));

let timer;
watch(catalogRoot, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const result = buildCatalog();
    report(result);
    console.log(result.ok ? "Reload the page to see the catalog change." : "The app keeps showing the last good catalog until this is fixed.");
  }, 300);
});

const vite = spawn(process.execPath, [join(repoRoot, "node_modules/vite/bin/vite.js"), "dev", ...process.argv.slice(2)], {
  cwd: repoRoot, stdio: "inherit",
  env: { ...process.env, VITE_CONTENT_BASE_URL: `http://localhost:${port}/` },
});
const stop = () => { server.close(); vite.kill(); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
vite.on("exit", (code) => { server.close(); process.exit(code ?? 0); });
