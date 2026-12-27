import { createHash } from "node:crypto";

const scopes = [
  "openid", "email",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events.owned",
];

function config(verifier: string) {
  const client_id = process.env.GOOGLE_CLIENT_ID?.trim();
  const client_secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const owner = process.env.GOOGLE_CALENDAR_ID?.trim().toLowerCase();
  if (!client_id || !client_secret || !owner || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner) ||
      !/^[\w.~\-]{43,128}$/.test(verifier)) throw new Error("Invalid Google connection settings");
  return { client_id, client_secret, owner };
}

export function buildConsentUrl(redirectUri: string, state: string, verifier: string): string {
  const { client_id } = config(verifier);
  if (!state) throw new Error("Missing OAuth state");
  const query = new URLSearchParams({
    client_id, redirect_uri: redirectUri, state, response_type: "code", scope: scopes.join(" "),
    access_type: "offline", prompt: "select_account consent", code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + query;
}

async function google(url: string, options: RequestInit) {
  const response = await fetch(url, {
    ...options, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(7000),
  });
  if (!response.ok) throw new Error();
  return response.json();
}

export async function exchangeConsent(
  redirectUri: string, code: string, verifier: string,
): Promise<{ refreshToken: string; expiresAt?: number }> {
  const { client_id, client_secret, owner } = config(verifier);
  try {
    if (!code) throw new Error();
    const now = Date.now();
    const tokens = await google("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        client_id, client_secret, code, code_verifier: verifier,
        redirect_uri: redirectUri, grant_type: "authorization_code",
      }),
    });
    const granted = new Set(tokens.scope.split(/\s+/));
    if (granted.has("https://www.googleapis.com/auth/userinfo.email")) granted.add("email");
    if (!scopes.every(scope => granted.has(scope)) ||
        typeof tokens.access_token !== "string" || !tokens.access_token.trim() ||
        typeof tokens.refresh_token !== "string" || !tokens.refresh_token.trim()) throw new Error();

    const profile = await google("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token },
    });
    if (profile.email_verified !== true || profile.email.toLowerCase() !== owner) throw new Error();

    const refreshToken = tokens.refresh_token;
    const lifetime = tokens.refresh_token_expires_in;
    if (lifetime === undefined) return { refreshToken };
    const expiresAt = now + lifetime * 1000;
    if (!Number.isSafeInteger(lifetime) || lifetime <= 0 || !Number.isSafeInteger(expiresAt)) throw new Error();
    return { refreshToken, expiresAt };
  } catch {
    // Do not propagate Google response text, malformed JSON, or transport details.
    throw new Error("Could not verify Google Calendar consent");
  }
}
