import { randomBytes } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";

// Use the real credential reader and writer against an isolated in-memory Blob store.
const mock = "data:text/javascript," + encodeURIComponent(`
  export const store = { bytes: null };
  export const get = async () => store.bytes && {
    statusCode: 200, blob: { size: store.bytes.length }, stream: new Response(store.bytes).body
  };
  export const put = async (_, data) => { store.bytes = Buffer.from(data) };
`);
const hooks = registerHooks({
  resolve(id, context, next) {
    if (id === "@vercel/blob") return next(mock, context);
    if (id.startsWith("@/")) return next(new URL("../../src/" + id.slice(2) + ".ts", import.meta.url).href, context);
    if (/^\.\/[\w-]+$/.test(id) && context.parentURL?.endsWith(".ts")) return next(id + ".ts", context);
    return next(id, context);
  },
});
export const { store } = await import(mock);
const { saveGrant } = await import("../../src/lib/calendar-grant.ts");
export const googleCalendar = await import("../../src/lib/google-calendar.ts");
export const consultations = await import("../../src/app/api/consultations/route.ts");
hooks.deregister();

export const calendar = "coach@example.com";
test.beforeEach(async () => {
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", GOOGLE_CALENDAR_ID: calendar,
    GOOGLE_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("base64url"), BLOB_STORE_ID: "store_mock",
  });
  await saveGrant({ refreshToken: "refresh" });
});
