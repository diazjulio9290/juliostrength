import { randomUUID } from "node:crypto";
import { grantStoreReady, readGrant } from "./calendar-grant";

const calendarAPI = "https://www.googleapis.com/calendar/v3";
type Interval = { start: string; end: string };
type Booking = Interval & { name: string; email: string; notes: string };

export class SlotTaken extends Error {}

function credentials() {
  const calendar = process.env.GOOGLE_CALENDAR_ID?.trim();
  const client_id = process.env.GOOGLE_CLIENT_ID?.trim();
  const client_secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!calendar || !client_id || !client_secret || !grantStoreReady()) return;
  return { calendar, client_id, client_secret };
}

export function calendarConfigured() {
  return Boolean(credentials());
}

// Only the short-lived OAuth token is cached. Availability always comes from Google.
let token: { value: string; expires: number; calendar: string; client: string } | undefined;

async function connect() {
  const config = credentials();
  if (!config) throw new Error("Calendar is not configured");
  const { calendar, ...oauth } = config;
  if (!token || token.expires <= Date.now() || token.calendar !== calendar || token.client !== oauth.client_id) {
    const grant = await readGrant();
    if (!grant) throw new Error("Calendar authorization is required");
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ ...oauth, refresh_token: grant.refreshToken, grant_type: "refresh_token" }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Calendar authorization failed");
    const { access_token, expires_in } = await response.json();
    if (typeof access_token !== "string" || !access_token) throw new Error("Invalid calendar authorization");
    const seconds = Number.isFinite(expires_in) ? expires_in - 60 : 0;
    const expires = Math.min(Date.now() + seconds * 1000, grant.expiresAt ?? Infinity);
    token = { value: access_token, expires, calendar, client: oauth.client_id };
  }
  const access = token.value;
  async function request(path: string, body?: object) {
    const response = await fetch(calendarAPI + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(7500),
    });
    if (response.status === 401) token = undefined;
    if (response.status === 409) throw new SlotTaken();
    if (!response.ok) throw new Error(`Calendar request failed (${response.status})`);
    return response.json();
  }
  return { calendar, request };
}

export async function getBusy(start: string, end: string): Promise<Interval[]> {
  const { calendar, request } = await connect();
  const result = await request("/freeBusy", {
    timeMin: start, timeMax: end, timeZone: "UTC", items: [{ id: calendar }],
  });
  // A failed calendar can have HTTP 200 and an empty busy array.
  const entry = result.calendars?.[calendar];
  if (!Array.isArray(entry?.busy) || entry.errors?.length ||
      !entry.busy.every((b: Interval) => typeof b?.start === "string" &&
        typeof b.end === "string" && Date.parse(b.start) < Date.parse(b.end))) {
    throw new Error("Cannot verify availability");
  }
  return entry.busy;
}

// Google renders event descriptions as HTML. Only include answers shared with the guest.
function description(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replace(/\r?\n/g, "<br>");
}

export async function createBooking(input: Booking, onInsertStart?: () => void): Promise<void> {
  const { start, end, name, email, notes } = input;
  const { calendar, request } = await connect();
  const path = `/calendars/${encodeURIComponent(calendar)}/events`;
  // Use the same Google event ID for competing bookings, regardless of applicant.
  const slot = `jscall${Date.parse(start)}`;
  for (let attempt = 0; ; attempt++) {
    const id = `${slot}v${attempt}`;
    try {
      // Authorization can fail before we ever send an event to Google.
      if (attempt === 0) onInsertStart?.();
      const event = await request(`${path}?conferenceDataVersion=1&sendUpdates=all&fields=id,status`, {
        id,
        summary: "JulioStrength • Free 15-minute coaching call",
        description: description(notes),
        start: { dateTime: start },
        end: { dateTime: end },
        attendees: [{ email, displayName: name }],
        status: "confirmed",
        visibility: "private",
        transparency: "opaque",
        guestsCanInviteOthers: false,
        guestsCanModify: false,
        guestsCanSeeOtherGuests: false,
        conferenceData: {
          createRequest: {
            requestId: randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
      });
      if (event.id !== id || event.status !== "confirmed") throw new Error("Booking not confirmed");
      return;
    } catch (error) {
      if (!(error instanceof SlotTaken) || attempt >= 2) throw error;
      // Google retains IDs after cancellation. Only try another deterministic ID
      // if the previous event is explicitly cancelled or was moved out of this slot.
      const prior = await request(`${path}/${id}?fields=status,start,end`).catch(() => null);
      const moved = prior?.status === "confirmed" &&
        (Date.parse(prior.end?.dateTime) <= Date.parse(start) ||
          Date.parse(prior.start?.dateTime) >= Date.parse(end));
      if (prior?.status !== "cancelled" && !moved) throw error;
    }
  }
}
