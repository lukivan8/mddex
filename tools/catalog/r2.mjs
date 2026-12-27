// Minimal Cloudflare R2 object client over the REST API, paced under the account rate limit.
import { createHash } from "node:crypto";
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
  const objectsUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/r2/buckets/${bucket}/objects`;
  async function request(key, { method = "GET", body, headers = {}, url = `${objectsUrl}/${key.split("/").map(encodeURIComponent).join("/")}` } = {}) {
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
  /** Every object under a prefix as key -> { size, etag }, without downloading any. */
  async function list(prefix) {
    const found = new Map();
    let cursor;
    do {
      const query = new URLSearchParams({ prefix, per_page: "1000", ...(cursor ? { cursor } : {}) });
      const bytes = await request(prefix, { url: `${objectsUrl}?${query}` });
      const page = bytes && JSON.parse(bytes.toString("utf8"));
      if (!page?.success || !Array.isArray(page.result)) throw new Error(`R2 list ${prefix}: unexpected response`);
      for (const { key, size, etag } of page.result) found.set(key, { size, etag });
      const next = page.result_info?.is_truncated ? page.result_info.cursor : undefined;
      if (page.result_info?.is_truncated && (!next || next === cursor)) throw new Error(`R2 list ${prefix}: incomplete listing`);
      cursor = next;
    } while (cursor);
    return found;
  }
  return {
    list,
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

const digest = (algorithm, bytes) => createHash(algorithm).update(bytes).digest("hex");
const same = (remote, bytes) => remote !== null && remote.length === bytes.length && digest("sha256", remote) === digest("sha256", bytes);
// R2 sets the ETag of an object uploaded in one request to the MD5 of the bytes it stored.
const listedSame = (entry, bytes) => entry?.size === bytes.length && entry.etag === digest("md5", bytes);

/**
 * Upload a release, verify every object, then move `latest.json`. `objects` are { key, contentType, bytes }.
 * Objects are compared through bucket listings; one the listing does not confirm is downloaded and hashed.
 */
export async function publishObjects({ client, objects, prefixes, latestBytes, log = console.log }) {
  const immutable = "public, max-age=31536000, immutable";
  const outside = objects.find((object) => !prefixes.some((prefix) => object.key.startsWith(prefix)));
  if (outside) throw new Error(`Object is outside the listed prefixes: ${outside.key}`);
  const listAll = async () => new Map((await Promise.all(prefixes.map((prefix) => client.list(prefix)))).flatMap((found) => [...found]));

  if (same(await client.get("latest.json"), latestBytes)) log("The pointer already names this release; verifying every object.");
  const before = await listAll();
  let uploaded = 0, reused = 0;
  // Images are content-addressed and immutable: reuse matching bytes, never overwrite different ones.
  await concurrently(objects.filter((object) => object.contentType.startsWith("image/")), async (object) => {
    if (before.has(object.key)) {
      if (!listedSame(before.get(object.key), object.bytes) && !same(await client.get(object.key), object.bytes))
        throw new Error(`Existing image differs from its content hash: ${object.key}`);
      reused++;
      return;
    }
    await client.put(object.key, object.bytes, object.contentType, immutable);
    uploaded++;
  });
  log(`Images: ${uploaded} uploaded, ${reused} already present.`);
  await concurrently(objects.filter((object) => !object.contentType.startsWith("image/")), (object) => client.put(object.key, object.bytes, object.contentType, immutable));
  // Verify every object, reused ones too, before the pointer moves; a partial release is never made live.
  const after = await listAll();
  let downloaded = 0;
  await concurrently(objects, async (object) => {
    if (listedSame(after.get(object.key), object.bytes)) return;
    downloaded++;
    if (!same(await client.get(object.key), object.bytes)) throw new Error(`Readback mismatch: ${object.key}`);
  });
  log(`Verified ${objects.length} objects (${downloaded} by download); updating latest.json.`);
  await client.put("latest.json", latestBytes, "application/json", "public, max-age=60, must-revalidate");
  if (!same(await client.get("latest.json"), latestBytes)) throw new Error("Pointer readback mismatch");
}
