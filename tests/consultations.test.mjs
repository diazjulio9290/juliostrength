import assert from "node:assert/strict";
import test from "node:test";
import { calendar, consultations, store } from "./helpers/connected-calendar.mjs";
const { GET, POST } = consultations;

const origin = "https://example.com";
const url = origin + "/api/consultations";
const slot = "2027-01-07T16:00:00.000Z"; // 8 a.m. Pacific
const end = "2027-01-07T16:15:00.000Z";
const applicant = {
  name: "Alex Díaz", email: "alex@example.org", adult: true, slot,
  goal: "Get stronger", challenge: "Finding time", days: "3", gym: "No", start: "Just exploring",
};

let ip = 0;
function setup(t) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2027-01-07T14:00:00Z") });
  Object.assign(process.env, {
    BOOKING_MODE: "google", VERCEL_ENV: "production",
  });
  const google = { availability: { busy: [] }, checks: [], inserts: [], insertStatus: 200 };
  const fetch = t.mock.method(globalThis, "fetch", async (address, options) => {
    if (address === "https://oauth2.googleapis.com/token") {
      return Response.json({ access_token: "mock", expires_in: 3600 });
    }
    if (address.endsWith("/freeBusy")) {
      google.checks.push(JSON.parse(options.body));
      google.onCheck?.();
      return Response.json({ calendars: { [calendar]: google.availability } });
    }
    if (options.method === "POST" && address.includes("/events?")) {
      const body = JSON.parse(options.body);
      google.inserts.push(body);
      if (google.loseInsertResponse) throw new Error("Google response lost");
      return Response.json({ id: body.id, status: "confirmed" }, { status: google.insertStatus });
    }
    return new Response(null, { status: 404 });
  });
  const headers = { "x-vercel-forwarded-for": "192.0.2." + ++ip };
  const get = () => GET(new Request(url, { headers }));
  const post = (fields = {}, custom = {}) => POST(new Request(url, {
    method: "POST", headers: { ...headers, origin, "content-type": "application/json", ...custom },
    body: typeof fields === "string" ? fields : JSON.stringify({ ...applicant, ...fields }),
  }));
  return { get, post, google, fetch };
}

test("preview cannot read from or book Google, even with credentials", async (t) => {
  const { get, post, fetch } = setup(t);
  process.env.BOOKING_MODE = "google";
  process.env.VERCEL_ENV = "preview";
  assert.equal((await get()).status, 503);
  assert.equal((await post()).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
});

test("a production readiness check only reports whether Google has openings and cannot book", async t => {
  const { get, post, google } = setup(t);
  process.env.BOOKING_MODE = "check";
  assert.deepEqual(await (await get()).json(), { available: true });
  assert.equal((await post()).status, 503);
  assert.equal(google.checks.length, 1);
  assert.equal(google.inserts.length, 0);
  google.availability.errors = [{ reason: "notFound" }];
  assert.equal((await get()).status, 503);
  process.env.VERCEL_ENV = "preview";
  assert.equal((await get()).status, 503);
  assert.equal(google.checks.length, 2);
});

test("Calendly mode keeps Google reads and writes off", async t => {
  const { get, post, fetch } = setup(t);
  process.env.BOOKING_MODE = "calendly";
  assert.equal((await get()).status, 503);
  const result = await post();
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { attempted: false });
  assert.equal(fetch.mock.callCount(), 0);
});

test("reject invalid requests and incomplete applications before contacting Google", async (t) => {
  const { post, fetch } = setup(t);
  assert.equal((await post({}, { origin: "https://other.example" })).status, 403);
  assert.equal((await post({}, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post({}, { "content-length": "4097" })).status, 413);
  for (const fields of ["{", { adult: false }, { email: "bad" }, { days: "unknown" }, { months: 4 }]) {
    assert.equal((await post(fields)).status, 400);
  }
  assert.equal((await post()).status, 429);
  assert.equal(fetch.mock.callCount(), 0);
});

test("reject malformed dates, past, off-grid and after-hours starts", async (t) => {
  const { post, fetch } = setup(t);
  assert.equal((await post({ slot: "invalid" })).status, 400);
  for (const time of ["2027-01-06T16:00:00.000Z", end, "2027-01-08T04:00:00.000Z"]) {
    assert.equal((await post({ slot: time })).status, 409);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("availability reveals slots only and rechecks the call before inserting", async (t) => {
  const { get, post, google } = setup(t);
  google.availability.busy = [{ start: end, end: "2027-01-07T16:45:00.000Z" }];
  const response = await get();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const data = await response.json();
  assert.deepEqual(Object.keys(data), ["slots"]);
  assert.deepEqual(data.slots.slice(0, 2), [slot, "2027-01-07T17:00:00.000Z"]);
  google.availability.busy = [{ start: slot, end }];
  assert.equal((await post()).status, 409);
  assert.deepEqual(google.checks.map((q) => q.timeMin), ["2027-01-07T14:00:00.000Z", slot]);
  assert.equal(google.checks[1].timeMax, end);
  assert.equal(google.inserts.length, 0);
});

test("an exploring applicant with no gym or plan gets an immediate confirmed call", async (t) => {
  const { post, google } = setup(t);
  const result = await post();
  assert.equal(result.status, 201);
  assert.deepEqual(await result.json(), { confirmed: true });
  assert.equal(google.inserts.length, 1);
  const [event] = google.inserts;
  assert.equal(event.attendees[0].email, applicant.email);
  assert.equal(event.start.dateTime, slot);
  assert.equal(event.end.dateTime, end);
  assert.match(event.description, /Just exploring/);
  assert.match(event.description, /Still deciding/);
});

test("a failed availability check allows a safe fallback without inserting an event", async (t) => {
  const { get, post, google } = setup(t);
  google.availability.errors = [{ reason: "notFound" }];
  assert.equal((await get()).status, 503);
  const result = await post();
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { attempted: false });
  assert.equal(google.inserts.length, 0);
});

test("authorization lost after checking availability still allows a safe fallback", async (t) => {
  const { post, google } = setup(t);
  google.onCheck = () => {
    // Expire the cached access token and remove the grant before createBooking connects.
    t.mock.timers.tick(59 * 60_000);
    store.bytes = null;
  };
  const result = await post();
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { attempted: false });
  assert.equal(google.checks.length, 1);
  assert.equal(google.inserts.length, 0);
});

test("a lost insert response marks the booking uncertain without retrying", async (t) => {
  const { post, google } = setup(t);
  google.loseInsertResponse = true;
  const result = await post();
  assert.equal(result.status, 503);
  assert.deepEqual(await result.json(), { attempted: true });
  assert.equal(google.inserts.length, 1);
});

test("simultaneous booking conflicts still return 409", async (t) => {
  const { post, google } = setup(t);
  google.insertStatus = 409;
  assert.equal((await post({ months: 6 })).status, 409);
  assert.equal(google.inserts.length, 1);
  assert.match(google.inserts[0].description, /6 months/);
});
