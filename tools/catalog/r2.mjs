// Minimal Cloudflare R2 object client over the REST API, paced under the account rate limit.
import { setTimeout as sleep } from "node:timers/promises";

export function r2Client({ accountId, bucket, token, fetcher = fetch, pause = sleep, minIntervalMs = 275 }) {
  if (!/^[a-f0-9]{32}$/.test(accountId ?? "")) throw new Error("CLOUDFLARE_ACCOUNT_ID is missing or invalid");
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket ?? "")) throw new Error("R2 bucket name is missing or invalid");
  if (!token) throw new Error("CLOUDFLARE_API_TOKEN is missing");
  // R2 REST allows 1,200 requests per five minutes per account; pace every request.
  let nextRequestAt = 0, gate = Promise.resolve();
  async function pace() {
    const turn = gate.then(async () => {
      const delay = Math.max(0, nextRequestAt - Date.now());
      if (delay) await pause(delay);
      nextRequestAt = Math.max(nextRequestAt, Date.now()) + minIntervalMs;
    });
    gate = turn.catch(() => {});
    await turn;
  }
  async function request(key, { method = "GET", body, headers = {} } = {}) {
    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects/${key.split("/").map(encodeURIComponent).join("/")}`;
    for (let attempt = 1; attempt <= 8; attempt++) {
      await pace();
      let response, bytes;
      try {
        response = await fetcher(url, { method, body, headers: { Authorization: `Bearer ${token}`, ...headers }, signal: AbortSignal.timeout(30000), redirect: "error" });
        bytes = Buffer.from(await response.arrayBuffer());
      } catch {
        if (attempt === 8) throw new Error(`R2 ${method} failed for ${key} after ${attempt} attempts`);
      }
      if (response?.ok) return bytes;
      if (response) {
        if (response.status === 404 && method === "GET") return null;
        if (response.status !== 429 && response.status < 500) throw new Error(`R2 ${method} ${key}: HTTP ${response.status}`);
        if (attempt === 8) throw new Error(`R2 ${method} ${key}: HTTP ${response.status} after ${attempt} attempts`);
      }
      const retryAfter = Number(response?.headers.get("retry-after"));
      await pause(retryAfter > 0 ? retryAfter * 1000 : response?.status === 429 ? 60000 : Math.min(1000 * 2 ** (attempt - 1), 8000));
    }
  }
  return {
    get: (key) => request(key),
    put: (key, bytes, contentType, cacheControl) => request(key, { method: "PUT", body: bytes, headers: { "Content-Type": contentType, "Cache-Control": cacheControl } }),
  };
}

/** Run `work` over every item with bounded concurrency; drain in-flight work before failing. */
export async function concurrently(items, work, { concurrency = 8 } = {}) {
  let next = 0, failure;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (!failure && next < items.length) {
      const item = items[next++];
      try { await work(item); } catch (error) { failure ||= error; }
    }
  }));
  if (failure) throw failure;
}
