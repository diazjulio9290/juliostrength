import assert from "node:assert/strict";
import test from "node:test";
import { getSlots } from "../src/lib/schedule.ts";

const thursday = new Date("2027-01-07T00:00:00-08:00");

test("35 consecutive Pacific dates including weekends, 24 half-hour starts ending at 7:30 pm", () => {
  const slots = getSlots(thursday);
  assert.equal(slots.length, 35 * 24);
  assert.deepEqual(slots, [...new Set(slots)].sort());
  assert.equal(slots[0], "2027-01-07T16:00:00.000Z");
  assert.equal(slots[23], "2027-01-08T03:30:00.000Z");
  for (const iso of slots) {
    const local = new Date(Date.parse(iso) - 8 * 3_600_000);
    assert.ok(local.getUTCHours() >= 8 && local.getUTCHours() < 20);
    assert.ok([0, 30].includes(local.getUTCMinutes()));
    assert.ok(iso < "2027-02-11T08:00:00.000Z");
  }
});

test("minimum lead is exactly one hour even when the UTC date has rolled over", () => {
  assert.equal(getSlots(new Date("2027-01-07T18:30:00-08:00"))[0], "2027-01-08T03:30:00.000Z");
  assert.equal(getSlots(new Date("2027-01-07T18:30:00.001-08:00"))[0], "2027-01-08T16:00:00.000Z");
});

test("exclude only calls overlapping busy time, including partial and full-day conflicts", () => {
  const slots = getSlots(thursday, [
    { start: "2027-01-07T16:15:00Z", end: "2027-01-07T16:30:00Z" },
    { start: "2027-01-07T17:14:59Z", end: "2027-01-07T17:31:00Z" },
    { start: "2027-01-08T00:00:00-08:00", end: "2027-01-09T00:00:00-08:00" },
  ]);
  assert.deepEqual(slots.slice(0, 3), [
    "2027-01-07T16:00:00.000Z",
    "2027-01-07T16:30:00.000Z",
    "2027-01-07T18:00:00.000Z",
  ]);
  assert.equal(slots.length, getSlots(thursday).length - 26);
  assert.throws(() => getSlots(thursday, [{ start: "invalid", end: "invalid" }]));
});

test("opening stays at 8 am Pacific across both daylight saving changes", () => {
  const spring = getSlots(new Date("2027-03-11T12:00:00Z"));
  assert.equal(spring[0], "2027-03-11T16:00:00.000Z");
  assert.ok(spring.includes("2027-03-18T15:00:00.000Z"));
  const autumn = getSlots(new Date("2027-11-04T12:00:00Z"));
  assert.equal(autumn[0], "2027-11-04T15:00:00.000Z");
  assert.ok(autumn.includes("2027-11-11T16:00:00.000Z"));
  assert.ok(spring.includes("2027-03-14T15:00:00.000Z"));
  assert.ok(autumn.includes("2027-11-07T16:00:00.000Z"));
});
