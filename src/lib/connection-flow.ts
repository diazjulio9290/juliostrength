import { randomBytes } from "node:crypto";
import { grantStoreReady, readGrant, saveGrant } from "./calendar-grant";
import { buildConsentUrl, exchangeConsent } from "./coach-oauth";
import { renderConnection } from "./connect-page";

const site = "https://www.juliostrength.com";
const callback = site + "/api/calendar/callback";
const cookieName = "__Host-julio-calendar";
const lifetime = 600;
const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; base-uri 'none'; frame-ancestors 'none'",
};

function ready(request: Request) {
  return new URL(request.url).origin === site && process.env.VERCEL_ENV === "production" &&
    Boolean(process.env.GOOGLE_CLIENT_SECRET?.trim()) && grantStoreReady();
}

function readCookie(request: Request) {
  return request.headers.get("cookie")?.split(/;\s*/).find(s => s.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}

function session(value = "", seconds = 0) {
  return cookieName + "=" + value + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + seconds;
}

function redirect(location: string, cookie: string) {
  return new Response(null, { status: 303, headers: {
    ...privateHeaders, Location: location, "Set-Cookie": cookie,
  } });
}

function page(status: Parameters<typeof renderConnection>[0], clear = false) {
  const headers = new Headers(privateHeaders);
  // Preserve Origin for the local form POST without sending a referrer to Google.
  if (status === "start") headers.set("Referrer-Policy", "same-origin");
  headers.set("Content-Type", "text/html; charset=utf-8");
  if (clear) headers.set("Set-Cookie", session());
  return new Response(renderConnection(status), { headers, status: status === "unavailable" ? 503 : 200 });
}

export function showCalendarPrivacy() {
  return page("privacy");
}

export function showConnection(request: Request) {
  if (!ready(request)) return page("unavailable");
  const result = readCookie(request);
  if (result === "success" || result === "failed") return page(result, true);
  return page("start");
}

export async function startConnection(request: Request) {
  if (!ready(request)) return page("unavailable");
  if (request.headers.get("origin") !== site) return new Response(null, { status: 403, headers: privateHeaders });
  try {
    // Check that this deployment can read the private store before asking for consent.
    await readGrant();
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const url = buildConsentUrl(callback, state, verifier);
    return redirect(url, session([state, verifier, Date.now()].join("."), lifetime));
  } catch {
    return page("unavailable");
  }
}

export async function completeConnection(request: Request) {
  if (!ready(request)) return page("unavailable");
  const params = new URL(request.url).searchParams;
  const [state, verifier, issued] = (readCookie(request) || "").split(".");
  const age = Date.now() - Number(issued);
  const code = params.get("code");
  let outcome = "failed";
  if (state && verifier && Number.isFinite(age) && age >= 0 && age <= lifetime * 1000 &&
      !params.has("error") && params.getAll("state").length === 1 && params.get("state") === state &&
      params.getAll("code").length === 1 && code && code.length < 4096) {
    try {
      const grant = await exchangeConsent(callback, code, verifier);
      await saveGrant(grant);
      outcome = "success";
    } catch {
      // Never reflect OAuth values or storage errors into logs, URLs or HTML.
    }
  }
  // Clear the one-use verifier and redirect away from the URL containing the code.
  return redirect(site + "/connect-calendar", session(outcome, 90));
}
