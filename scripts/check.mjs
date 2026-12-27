// Runs the independent checks at the same time and prints each one's output when it ends.
// They only read the checkout; a check added here must not write a file another one reads.
import { spawn } from "node:child_process";

const checks = ["typecheck", "lint", "test", "catalog:check"];

const results = await Promise.all(checks.map((name) => new Promise((resolve) => {
  const started = Date.now();
  let output = "";
  const child = spawn("npm", ["run", "--silent", name], { shell: process.platform === "win32" });
  child.stdout.on("data", (chunk) => { output += chunk; });
  child.stderr.on("data", (chunk) => { output += chunk; });
  child.on("error", (error) => { output += error.message; });
  // A check killed by a signal has a null code and counts as failed.
  child.on("close", (code) => {
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`\n== ${name}: ${code === 0 ? "passed" : "FAILED"} (${seconds}s)\n${output.trim()}`);
    resolve({ name, ok: code === 0 });
  });
})));

const failed = results.filter((result) => !result.ok).map((result) => result.name);
console.log(failed.length ? `\nFailed: ${failed.join(", ")}. Run one alone with: npm run ${failed[0]}` : "\nAll checks passed.");
process.exitCode = failed.length ? 1 : 0;
