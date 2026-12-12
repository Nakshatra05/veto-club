import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHmac,
} from "node:crypto";
import {
  get,
  put,
  del,
  head,
  BlobNotFoundError,
  BlobPreconditionFailedError,
} from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const cloud = !!process.env.VERCEL;
const root =
  process.env.CLUB_SECRET ||
  (!cloud ? "local-development-only-do-not-deploy" : "");
export function digest(data: string) {
  if (root.length < 32) throw Error("Missing secret");
  return createHmac("sha256", root).update(data).digest("hex");
}
const key = (path: string) => Buffer.from(digest("cipher:" + path), "hex");
export function seal(path: string, value: unknown) {
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(path), nonce);
  const bytes = Buffer.concat([
    cipher.update(JSON.stringify(value)),
    cipher.final(),
  ]);
  return Buffer.concat([nonce, cipher.getAuthTag(), bytes]).toString("base64");
}
export function unseal<T>(path: string, data: string): T {
  const bytes = Buffer.from(data, "base64");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    key(path),
    bytes.subarray(0, 12),
  );
  cipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      cipher.update(bytes.subarray(28)),
      cipher.final(),
    ]).toString(),
  );
}
export async function read<T>(
  path: string,
): Promise<{ data: T; tag: string } | null> {
  if (!cloud) {
    try {
      return {
        data: unseal<T>(path, await readFile(".club/" + path, "utf8")),
        tag: "local",
      };
    } catch (e: any) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  const obj = await get(path, { access: "private", useCache: false });
  if (!obj || obj.statusCode !== 200) return null;
  return {
    data: unseal<T>(path, await new Response(obj.stream).text()),
    tag: obj.blob.etag,
  };
}
let local = Promise.resolve();
export async function change<T>(
  path: string,
  fn: (current: T | null) => T | Promise<T>,
) {
  async function run() {
    for (let n = 0; n < 6; n++) {
      // Use the origin metadata version. Large responses can carry a weak
      // CDN entity tag after compression. Fetch *before* reading the body so
      // a writer arriving between the two calls invalidates the condition.
      const version = cloud
        ? await head(path).catch((e) => {
            if (e instanceof BlobNotFoundError) return null;
            throw e;
          })
        : null;
      const last = await read<T>(path);
      if (cloud && Boolean(last) !== Boolean(version)) continue;
      if (last && version) last.tag = version.etag;
      const next = await fn(last?.data ?? null);
      const payload = seal(path, next);
      if (!cloud) {
        await mkdir(".club", { recursive: true });
        await writeFile(".club/" + path, payload);
        return next;
      }
      try {
        if (next === null && last) {
          await del(path, { ifMatch: last.tag });
          return next;
        }
        await put(path, payload, {
          access: "private",
          addRandomSuffix: false,
          allowOverwrite: !!last,
          ifMatch: last?.tag,
          contentType: "application/octet-stream",
        });
        return next;
      } catch (e) {
        if (!(
          e instanceof BlobPreconditionFailedError ||
          (!last && String(e).includes("already exists"))
        ))
          throw e;
      }
      await new Promise((r) => setTimeout(r, 50 + Math.random() * 150));
    }
    throw Error("Write contention");
  }
  if (cloud) return run();
  const result = local.then(run);
  local = result.then(
    () => {},
    () => {},
  );
  return result;
}
