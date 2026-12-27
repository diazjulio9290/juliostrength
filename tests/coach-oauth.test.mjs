import assert from "node:assert/strict";
import test from "node:test";
import { buildConsentUrl, exchangeConsent } from "../src/lib/coach-oauth.ts";

const callback = "https://example.com/coach/callback";
const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"; // RFC 7636 example
const scope = "openid email https://www.googleapis.com/auth/calendar.freebusy https://www.googleapis.com/auth/calendar.events.owned";
const tokens = { access_token: "access", refresh_token: "refresh", scope, expires_in: 3600 };
const profile = { email: "Coach@example.com", email_verified: true };
const exchange = () => exchangeConsent(callback, "sample-code", verifier);
const rejected = { message: "Could not verify Google Calendar consent" };

test.beforeEach(() => {
  Object.assign(process.env, {
    GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", GOOGLE_CALENDAR_ID: "coach@example.com",
  });
});

test("offline consent carries the PKCE challenge, scopes and state without credentials", () => {
  const url = new URL(buildConsentUrl(callback, "state", verifier));
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  const params = url.searchParams;
  assert.equal(params.get("state"), "state");
  assert.equal(params.get("scope"), scope);
  assert.equal(params.get("access_type"), "offline");
  assert.equal(params.get("redirect_uri"), callback);
  assert.equal(params.get("code_challenge_method"), "S256");
  assert.equal(params.get("code_challenge"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  assert.ok(!url.href.includes(verifier) && !url.href.includes("secret"));
  assert.throws(() => buildConsentUrl(callback, "state", "short"));
  process.env.GOOGLE_CALENDAR_ID = "primary";
  assert.throws(() => buildConsentUrl(callback, "state", verifier));
});

test("verifies the owner and distinguishes short-lived access tokens from expiring grants", async (t) => {
  const now = Date.parse("2027-01-01T00:00Z");
  t.mock.timers.enable({ apis: ["Date"], now });
  const fetch = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    if (url === "https://oauth2.googleapis.com/token") {
      assert.equal(options.method, "POST");
      assert.deepEqual(Object.fromEntries(options.body), {
        grant_type: "authorization_code", code: "sample-code", code_verifier: verifier,
        client_id: "client", client_secret: "secret", redirect_uri: callback,
      });
      return Response.json({ ...tokens, refresh_token_expires_in: 1800,
        scope: scope.replace("email", "https://www.googleapis.com/auth/userinfo.email") });
    }
    assert.equal(url, "https://openidconnect.googleapis.com/v1/userinfo");
    assert.equal(options.headers.Authorization, "Bearer access");
    return Response.json(profile);
  });
  assert.deepEqual(await exchange(), { refreshToken: "refresh", expiresAt: now + 1_800_000 });
  fetch.mock.mockImplementationOnce(async () => Response.json(tokens));
  assert.deepEqual(await exchange(), { refreshToken: "refresh" });
});

test("rejects missing grants, expired tokens, unverified and unexpected owners", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(profile));
  for (const overrides of [
    { refresh_token: "" }, { refresh_token_expires_in: 0 },
    ...scope.split(" ").map(s => ({ scope: scope.replace(s, "") })),
  ]) {
    fetch.mock.mockImplementationOnce(async () => Response.json({ ...tokens, ...overrides }));
    await assert.rejects(exchange(), rejected);
  }
  for (const overrides of [{ email_verified: false }, { email: "other@example.com" }]) {
    fetch.mock.mockImplementation(async (url, options) =>
      Response.json(options.body ? tokens : { ...profile, ...overrides }));
    await assert.rejects(exchange(), rejected);
  }
});

test("Google and transport errors never propagate codes, tokens or response bodies", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response("sample-code", { status: 400 }));
  await assert.rejects(exchange(), rejected);
  fetch.mock.mockImplementation(async () => new Response("malformed secret payload"));
  await assert.rejects(exchange(), rejected);
  fetch.mock.mockImplementation(async () => { throw new Error("private transport details"); });
  await assert.rejects(exchange(), rejected);
});
