import { bookingMode } from "@/lib/booking-mode";
import { bookingNotes, validConsultation } from "@/lib/consultation";
import { getBusy, createBooking, SlotTaken } from "@/lib/google-calendar";
import { DURATION_MINUTES, getSlots, WINDOW_DAYS } from "@/lib/schedule";

function respond(status: number, body: object = {}) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

// Per-instance backstop. Apply a global rate limit at the hosting edge, too.
const attempts = new Map<string, { until: number; count: number }>();
function limited(request: Request, action: "read" | "book") {
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ?? "local";
  const key = action + ip;
  const now = Date.now();
  const record = attempts.get(key);
  if (record && record.until > now) return ++record.count > (action === "read" ? 60 : 5);
  if (attempts.size >= 4096) {
    for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
    if (attempts.size >= 4096) return true;
  }
  attempts.set(key, { count: 1, until: now + 600_000 });
  return false;
}

export async function GET(request: Request) {
  // A read-only deployment checks the real connection before we switch the public form.
  const checkOnly = process.env.VERCEL_ENV === "production" && process.env.BOOKING_MODE === "check";
  if (!checkOnly && bookingMode() !== "google") return respond(503);
  if (limited(request, "read")) return respond(429);
  try {
    const now = new Date();
    const end = new Date(now.getTime() + (WINDOW_DAYS + 1) * 86_400_000);
    const busy = await getBusy(now.toISOString(), end.toISOString());
    const slots = getSlots(now, busy);
    return respond(200, checkOnly ? { available: slots.length > 0 } : { slots });
  } catch {
    return respond(503);
  }
}

export async function POST(request: Request) {
  if (bookingMode() !== "google") return respond(503, { attempted: false });
  if (request.headers.get("origin") !== new URL(request.url).origin) return respond(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return respond(415);
  if (Number(request.headers.get("content-length")) > 4096) return respond(413);
  if (limited(request, "book")) return respond(429);
  const data = await request.json().catch(() => null);
  if (!validConsultation(data)) return respond(400);
  if (!getSlots(new Date()).includes(data.slot)) return respond(409);
  const end = new Date(Date.parse(data.slot) + DURATION_MINUTES * 60_000).toISOString();
  // A second booking is safe only if the first event insert never started.
  let attempted = false;
  try {
    const busy = await getBusy(data.slot, end);
    if (busy.length || !getSlots(new Date()).includes(data.slot)) return respond(409);
    await createBooking({
      start: data.slot, end, name: data.name.trim(), email: data.email.trim(), notes: bookingNotes(data),
    }, () => { attempted = true; });
    return respond(201, { confirmed: true });
  } catch (error) {
    if (error instanceof SlotTaken) return respond(409);
    return respond(503, { attempted });
  }
}
