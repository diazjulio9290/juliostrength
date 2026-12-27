import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { get, put } from "@vercel/blob";

type Grant = { refreshToken: string; expiresAt?: number };
const path = "credentials/google-calendar.v1.bin";
const maxBytes = 8192;

function config() {
  const owner = process.env.GOOGLE_CALENDAR_ID?.trim().toLowerCase();
  const client = process.env.GOOGLE_CLIENT_ID?.trim();
  const encoded = process.env.GOOGLE_TOKEN_ENCRYPTION_KEY?.trim();
  if (!process.env.BLOB_STORE_ID?.trim() && !process.env.BLOB_READ_WRITE_TOKEN?.trim()) return;
  if (!owner || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner) || !client || encoded?.length !== 43) return;
  const key = Buffer.from(encoded, "base64url");
  if (key.length !== 32 || key.toString("base64url") !== encoded) return;
  return { key, aad: Buffer.from(JSON.stringify([path, owner, client])) };
}

export function grantStoreReady(): boolean {
  return Boolean(config());
}

function validate({ refreshToken, expiresAt }: Grant): Grant {
  if (typeof refreshToken !== "string" || !refreshToken.trim() ||
      (expiresAt !== undefined && !Number.isSafeInteger(expiresAt))) throw new Error();
  return expiresAt === undefined ? { refreshToken } : { refreshToken, expiresAt };
}

// The v1 blob contains a 12-byte random nonce, ciphertext, then a 16-byte GCM tag.
export async function readGrant(): Promise<Grant | null> {
  const store = config();
  if (!store) return null;
  try {
    const result = await get(path, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(6000) });
    if (!result) return null;
    if (result.statusCode !== 200 || result.blob.size > maxBytes) throw new Error();
    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (data.length <= 28 || data.length > maxBytes) throw new Error();
    const decipher = createDecipheriv("aes-256-gcm", store.key, data.subarray(0, 12), { authTagLength: 16 });
    decipher.setAAD(store.aad);
    decipher.setAuthTag(data.subarray(-16));
    const clear = Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]);
    const grant = validate(JSON.parse(clear.toString("utf8")));
    return grant.expiresAt !== undefined && grant.expiresAt <= Date.now() ? null : grant;
  } catch {
    throw new Error("Could not read the calendar connection");
  }
}

export async function saveGrant(grant: Grant): Promise<void> {
  try {
    const store = config();
    const value = validate(grant);
    if (!store || (value.expiresAt !== undefined && value.expiresAt <= Date.now())) throw new Error();
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", store.key, nonce, { authTagLength: 16 });
    cipher.setAAD(store.aad);
    const data = Buffer.concat([nonce, cipher.update(JSON.stringify(value)), cipher.final(), cipher.getAuthTag()]);
    if (data.length > maxBytes) throw new Error();
    await put(path, data, {
      access: "private", addRandomSuffix: false, allowOverwrite: true,
      contentType: "application/octet-stream", cacheControlMaxAge: 60, abortSignal: AbortSignal.timeout(6000),
    });
    const check = await readGrant();
    if (check?.refreshToken !== value.refreshToken || check.expiresAt !== value.expiresAt) throw new Error();
  } catch {
    throw new Error("Could not save the calendar connection");
  }
}
