import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { publishObjects, r2Client } from "./r2.mjs";

const image = (name) => ({ key: `images/${name}.png`, contentType: "image/png", bytes: Buffer.from(`image ${name}`) });
const objects = [image("a"), image("b"), image("c"), { key: "releases/v1/manifest.json", contentType: "application/json", bytes: Buffer.from("{}") }];
const latestBytes = Buffer.from("latest");

/** An in-memory R2 behind the same HTTP API, listing two objects per page. */
function bucket(initial = [], { storeAs = (key, bytes) => bytes, etag = (bytes) => createHash("md5").update(bytes).digest("hex") } = {}) {
  const stored = new Map(initial.map(({ key, bytes }) => [key, bytes]));
  const calls = [];
  const fetcher = async (input, { method, body }) => {
    const url = new URL(input);
    const key = decodeURIComponent(url.pathname.split("/objects")[1].slice(1));
    calls.push(`${key ? method : "LIST"} ${key || url.searchParams.get("prefix")}`);
    if (!key) {
      const all = [...stored].filter(([name]) => name.startsWith(url.searchParams.get("prefix")));
      const start = Number(url.searchParams.get("cursor") ?? 0), end = start + 2;
      const result = all.slice(start, end).map(([name, bytes]) => ({ key: name, size: bytes.length, etag: etag(bytes) }));
      return Response.json({ success: true, result, ...(end < all.length ? { result_info: { is_truncated: true, cursor: String(end) } } : {}) });
    }
    if (method === "PUT") { stored.set(key, storeAs(key, body)); return Response.json({ success: true }); }
    return stored.has(key) ? new Response(stored.get(key)) : new Response("", { status: 404 });
  };
  const client = r2Client({ accountId: "a".repeat(32), bucket: "catalog", token: "t", fetcher, pause: async () => {} });
  const publish = () => publishObjects({ client, objects, prefixes: ["images/", "releases/v1/"], latestBytes, log: () => {} });
  return { stored, calls, publish };
}
const gets = (calls) => calls.filter((call) => call.startsWith("GET") && !call.endsWith("latest.json"));

it("reuses images across listing pages, verifies without downloads and moves the pointer last", async () => {
  const { stored, calls, publish } = bucket(objects.slice(0, 3));
  await publish();
  expect(calls.filter((call) => call.startsWith("PUT"))).toEqual(["PUT releases/v1/manifest.json", "PUT latest.json"]);
  expect(gets(calls)).toEqual([]);
  expect(stored.get("latest.json")).toEqual(latestBytes);
});

it.each(["images/b.png", "releases/v1/manifest.json"])("does not move the pointer when %s is stored corrupted", async (broken) => {
  const { stored, publish } = bucket([], { storeAs: (key, bytes) => key === broken ? Buffer.from("broken") : bytes });
  await expect(publish()).rejects.toThrow(`Readback mismatch: ${broken}`);
  expect(stored.has("latest.json")).toBe(false);
});

it("never overwrites an existing image with different bytes", async () => {
  const { stored, publish } = bucket([{ key: "images/a.png", bytes: Buffer.from("imageXa") }]);
  await expect(publish()).rejects.toThrow("Existing image differs");
  expect(stored.get("images/a.png").toString()).toBe("imageXa");
  expect(stored.has("latest.json")).toBe(false);
});

it("downloads and hashes objects whose ETag is not their MD5", async () => {
  const { stored, calls, publish } = bucket(objects.slice(0, 3), { etag: () => "multipart-2" });
  await publish();
  expect(gets(calls)).toHaveLength(7);
  expect(stored.get("latest.json")).toEqual(latestBytes);
});
