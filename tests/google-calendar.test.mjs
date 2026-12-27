import assert from "node:assert/strict";
import test from "node:test";
import { calendar, googleCalendar, store } from "./helpers/connected-calendar.mjs";

const { calendarConfigured, createBooking, getBusy, SlotTaken } = googleCalendar;
const start = "2027-01-07T16:00:00.000Z";
const end = "2027-01-07T16:15:00.000Z";
const booking = { start, end, name: "Test", email: "test@example.com", notes: "Strength & fitness\n<b>Gym</b>" };

function setup(t, handler) {
  return t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.ok(options.signal instanceof AbortSignal);
    if (url === "https://oauth2.googleapis.com/token") {
      assert.equal(options.body.get("refresh_token"), "refresh");
      assert.equal(options.body.get("grant_type"), "refresh_token");
      return Response.json({ access_token: "access", expires_in: 3600 });
    }
    assert.equal(options.headers.Authorization, "Bearer access");
    return handler(new URL(url), options.body && JSON.parse(options.body));
  });
}

test("no Google requests or invitations before a coach has connected", async t => {
  const fetch = setup(t);
  store.bytes = null;
  await assert.rejects(getBusy(start, end), /authorization is required/);
  await assert.rejects(createBooking(booking), /authorization is required/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("does not fall back to the connected account or send requests without configuration", async (t) => {
  const fetch = setup(t);
  assert.ok(calendarConfigured());
  process.env.GOOGLE_CALENDAR_ID = "primary";
  assert.ok(!calendarConfigured());
  await assert.rejects(createBooking(booking));
  assert.equal(fetch.mock.callCount(), 0);
});

test("requests only busy periods on the selected calendar and fails closed on partial errors", async (t) => {
  let entry;
  setup(t, (url, body) => {
    assert.equal(url.pathname, "/calendar/v3/freeBusy");
    assert.deepEqual(body, { timeMin: start, timeMax: end, timeZone: "UTC", items: [{ id: calendar }] });
    return Response.json({ calendars: { [calendar]: entry } });
  });
  entry = { busy: [{ start, end }] };
  assert.deepEqual(await getBusy(start, end), entry.busy);
  for (entry of [undefined, { busy: [], errors: [{ reason: "notFound" }] }, { busy: [{ start, end: start }] }]) {
    await assert.rejects(getBusy(start, end), /Cannot verify/);
  }
});

test("creates one private invitation with a unique Meet request and no intake details in URLs", async (t) => {
  setup(t, (url, body) => {
    assert.equal(url.pathname, "/calendar/v3/calendars/coach%40example.com/events");
    assert.equal(url.searchParams.get("sendUpdates"), "all");
    assert.equal(url.searchParams.get("conferenceDataVersion"), "1");
    assert.ok(!decodeURIComponent(url.href).includes(booking.email));
    assert.match(body.id, /^[0-9a-v]{5,1024}$/);
    assert.deepEqual(body.attendees, [{ email: booking.email, displayName: booking.name }]);
    assert.equal(body.start.dateTime, start);
    assert.equal(body.end.dateTime, end);
    assert.equal(body.description, "Strength &amp; fitness<br>&lt;b&gt;Gym&lt;/b&gt;");
    assert.equal(body.visibility, "private");
    assert.equal(body.transparency, "opaque");
    assert.equal(body.guestsCanModify, false);
    assert.equal(body.guestsCanInviteOthers, false);
    assert.equal(body.conferenceData.createRequest.conferenceSolutionKey.type, "hangoutsMeet");
    assert.ok(body.conferenceData.createRequest.requestId);
    return Response.json({ id: body.id, status: "confirmed" });
  });
  await createBooking(booking);
});

test("competing guests use the same slot ID until the original event is cancelled", async (t) => {
  const ids = [];
  let prior = "confirmed";
  setup(t, (url, body) => {
    if (!body) return Response.json({ status: prior, start: { dateTime: start }, end: { dateTime: end } });
    ids.push(body.id);
    if (body.id === ids[0]) return new Response(null, { status: 409 });
    return Response.json({ id: body.id, status: "confirmed" });
  });
  await assert.rejects(createBooking(booking), SlotTaken);
  prior = "cancelled";
  await createBooking({ ...booking, email: "second@example.com" });
  assert.equal(ids.length, 3);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
});

test("a cancelled OAuth grant does not expose provider details or issue an invite", async (t) => {
  const fetch = setup(t, () => Response.json({ error: "private provider detail" }, { status: 401 }));
  await assert.rejects(getBusy(start, end), { message: "Calendar request failed (401)" });
  fetch.mock.mockImplementation((url) => {
    assert.equal(url, "https://oauth2.googleapis.com/token");
    return Response.json({ error: "private token detail" }, { status: 400 });
  });
  await assert.rejects(createBooking(booking), { message: "Calendar authorization failed" });
});

test("an unconfirmed write never reports success or retries an ambiguous insert", async (t) => {
  let count = 0;
  setup(t, () => {
    count++;
    return Response.json({});
  });
  await assert.rejects(createBooking(booking), /not confirmed/);
  assert.equal(count, 1);
});
