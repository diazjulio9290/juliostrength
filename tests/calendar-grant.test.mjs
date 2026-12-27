import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";

// Replace only the Blob SDK. Encryption, stream reads and validation run unchanged.
const mock = "data:text/javascript," + encodeURIComponent(`
  export const store = {};
  export const get = (...args) => store.get(...args);
  export const put = (...args) => store.put(...args);
`);
const hooks = registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === "@vercel/blob" ? mock : specifier, context);
  },
});
const { store } = await import(mock);
const { grantStoreReady, readGrant, saveGrant } = await import("../src/lib/calendar-grant.ts");
hooks.deregister();

const grant = { refreshToken: "mock-grant-only" };
const readFailure = { message: "Could not read the calendar connection" };
const saveFailure = { message: "Could not save the calendar connection" };

test.beforeEach(() => {
  Object.assign(process.env, {
    GOOGLE_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("base64url"),
    GOOGLE_CLIENT_ID: "client", GOOGLE_CALENDAR_ID: "coach@example.com",
    BLOB_STORE_ID: "store_mock", BLOB_READ_WRITE_TOKEN: "",
  });
  store.data = null;
  store.get = (path, options) => {
    assert.equal(path, "credentials/google-calendar.v1.bin");
    assert.equal(options.access, "private");
    assert.equal(options.useCache, false);
    if (!store.data) return null;
    return { statusCode: 200, blob: { size: store.data.length }, stream: new Response(store.data).body };
  };
  store.put = (path, data, options) => {
    assert.equal(path, "credentials/google-calendar.v1.bin");
    assert.equal(options.access, "private");
    assert.equal(options.allowOverwrite, true);
    assert.equal(options.addRandomSuffix, false);
    store.data = Buffer.from(data);
  };
});

test("requires explicit owner, OAuth client, canonical 32-byte key and a Blob store", async () => {
  assert.equal(grantStoreReady(), true);
  process.env.BLOB_STORE_ID = "";
  assert.equal(grantStoreReady(), false);
  process.env.BLOB_READ_WRITE_TOKEN = "mock";
  assert.equal(grantStoreReady(), true);
  for (const [name, value] of [
    ["GOOGLE_CALENDAR_ID", "primary"], ["GOOGLE_CLIENT_ID", " "],
    ["GOOGLE_TOKEN_ENCRYPTION_KEY", "a".repeat(43)], ["GOOGLE_TOKEN_ENCRYPTION_KEY", "short"],
  ]) {
    const initial = process.env[name];
    process.env[name] = value;
    assert.equal(grantStoreReady(), false);
    assert.equal(await readGrant(), null);
    await assert.rejects(saveGrant(grant), saveFailure);
    process.env[name] = initial;
  }
  assert.equal(store.data, null);
});

test("private, uncached round trips use fresh nonces and omit plaintext", async () => {
  assert.equal(await readGrant(), null);
  await saveGrant(grant);
  assert.deepEqual(await readGrant(), grant);
  const first = store.data;
  assert.equal(first.includes(grant.refreshToken), false);
  await saveGrant(grant);
  assert.notDeepEqual(store.data.subarray(0, 12), first.subarray(0, 12));
  assert.deepEqual(await readGrant(), grant);
});

test("expired grants disappear and invalid writes never replace an active grant", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1_000_000 });
  const limited = { ...grant, expiresAt: Date.now() + 1000 };
  await saveGrant(limited);
  await assert.rejects(saveGrant({ refreshToken: "" }), saveFailure);
  await assert.rejects(saveGrant({ ...grant, expiresAt: Date.now() }), saveFailure);
  assert.deepEqual(await readGrant(), limited);
  t.mock.timers.tick(1000);
  assert.equal(await readGrant(), null);
});

test("a different client, owner, key or altered data cannot authenticate the grant", async () => {
  await saveGrant(grant);
  for (const [name, value] of [
    ["GOOGLE_CALENDAR_ID", "other@example.com"], ["GOOGLE_CLIENT_ID", "other-client"],
    ["GOOGLE_TOKEN_ENCRYPTION_KEY", randomBytes(32).toString("base64url")],
  ]) {
    const initial = process.env[name];
    process.env[name] = value;
    await assert.rejects(readGrant(), readFailure);
    process.env[name] = initial;
  }
  store.data[12] ^= 1;
  await assert.rejects(readGrant(), readFailure);
});

test("an unverified write fails and provider errors are redacted", async () => {
  await saveGrant(grant);
  store.put = () => {}; // Storage silently returned the previous version.
  await assert.rejects(saveGrant({ refreshToken: "replacement" }), saveFailure);
  store.get = () => { throw new Error("sensitive upstream error"); };
  await assert.rejects(readGrant(), readFailure);
  await assert.rejects(saveGrant(grant), saveFailure);
});
