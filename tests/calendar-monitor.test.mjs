import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../ops/calendar-monitor.gs", import.meta.url), "utf8");
const slot = "2027-01-07T16:00:00.000Z";
const privateDetail = "sensitive-provider-detail";
const trigger = name => ({ getHandlerFunction: () => name });

// No Apps Script services, outbound requests, or real addresses in these tests.
function monitor({ configured = true, quota = 100 } = {}) {
  const props = new Map();
  const messages = [], logs = [], requests = [], triggers = [trigger("unrelatedTask")];
  const lock = {
    busy: false,
    tryLock() {
      if (this.busy) return false;
      this.busy = true;
      return true;
    },
    releaseLock() { this.busy = false; },
  };
  let now = Date.parse("2027-01-01T12:00:00Z");
  let response = { code: 200, text: '{"slots":[]}' };
  const context = {
    Date: class extends Date { static now() { return now; } },
    console: { log: (...args) => logs.push(args) },
    LockService: { getScriptLock: () => lock },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => props.get(key) ?? null,
        setProperty: (key, value) => props.set(key, value),
      }),
    },
    UrlFetchApp: {
      fetch(url, options) {
        requests.push({ url, options });
        if (response instanceof Error) throw response;
        return { getResponseCode: () => response.code, getContentText: () => response.text };
      },
    },
    MailApp: {
      getRemainingDailyQuota: () => quota,
      sendEmail: mail => messages.push(mail),
    },
    ScriptApp: {
      getProjectTriggers: () => triggers.slice(),
      newTrigger: name => ({
        timeBased: () => ({
          everyMinutes: minutes => ({
            create: () => triggers.push({ ...trigger(name), minutes }),
          }),
        }),
      }),
      deleteTrigger: item => triggers.splice(triggers.indexOf(item), 1),
    },
  };
  const configuredSource = source.replace(/(owner|coach)@example\.com/g, "$1@example.invalid");
  runInNewContext(configured ? configuredSource : source, context);
  return {
    context, lock, messages, requests, triggers,
    state: () => JSON.parse(props.get("calendarHealth") ?? "{}"),
    output: () => JSON.stringify([messages, logs, [...props]]),
    install: context.installMonitor,
    check(code = 200, body = { slots: [] }, minutes = 15) {
      now += minutes * 60_000;
      response = code instanceof Error ? code : { code, text: typeof body === "string" ? body : JSON.stringify(body) };
      context.checkCalendar();
    },
  };
}

test("healthy, fully booked, and isolated failures stay silent and only read public availability", () => {
  const m = monitor();
  m.check(200, { slots: [slot] });
  m.check(503);
  m.check(200, { slots: [] });
  m.check(503);
  m.check();
  assert.equal(m.state().status, "ok");
  assert.equal(m.state().failures, 0);
  assert.equal(m.messages.length, 0);
  assert.equal(m.requests.length, 5);
  for (const { url, options } of m.requests) {
    assert.equal(url, "https://www.juliostrength.com/api/consultations");
    assert.equal(options.method, "get");
    assert.equal(options.followRedirects, false);
    assert.equal(options.muteHttpExceptions, true);
    assert.equal(options.payload, undefined);
    assert.deepEqual({ ...options.headers }, { "Cache-Control": "no-cache", Accept: "application/json" });
  }
  assert.ok(!m.output().includes(slot));
});

test("two 503s alert the owner and coach once, reminders wait 24 hours and recovery sends once", () => {
  const m = monitor();
  m.check(503);
  assert.equal(m.messages.length, 0);
  m.check(503);
  assert.equal(m.messages.length, 1);
  const [alert] = m.messages;
  assert.equal(alert.to, "owner@example.invalid");
  assert.equal(alert.bcc, "coach@example.invalid");
  assert.match(alert.body, /HTTP 503/);
  assert.match(alert.body, /https:\/\/www\.juliostrength\.com\/connect-calendar/);
  m.check(503, {}, 1439);
  assert.equal(m.messages.length, 1);
  m.check(503, {}, 1);
  m.check(503);
  assert.equal(m.messages.length, 2);
  m.check();
  m.check();
  assert.equal(m.messages.length, 3);
  assert.match(m.messages[2].subject, /responding again/i);
  assert.equal(m.state().alerted, 0);
  assert.equal(m.state().failures, 0);
});

test("authorization errors, bad responses and network outages never expose raw data", () => {
  for (const [code, body] of [
    [401, { error: "invalid_grant", details: privateDetail }],
    [503, { error: "invalid_grant", details: privateDetail }],
    [200, "<html>" + privateDetail],
    [200, { slots: [slot, privateDetail] }],
    [200, { error: privateDetail }],
    [new Error(privateDetail)],
  ]) {
    const m = monitor();
    m.check(code, body);
    m.check(code, body);
    assert.equal(m.messages.length, 1);
    assert.equal(m.state().failures, 2);
    assert.ok(!m.output().includes(privateDetail));
    assert.ok(!m.output().includes("invalid_grant"));
    assert.ok(!m.output().includes(slot));
  }
});

test("install validates recipients and quota, keeps one 15-minute trigger and preserves unrelated work", () => {
  for (const settings of [{ configured: false }, { quota: 1 }]) {
    const m = monitor(settings);
    assert.throws(m.install, /recipients|quota/i);
    assert.equal(m.triggers.length, 1);
    assert.equal(m.requests.length, 0);
  }
  const m = monitor();
  m.install();
  const installed = m.triggers[1];
  m.triggers.push(trigger("checkCalendar"));
  m.install();
  m.install();
  assert.equal(m.triggers.length, 2);
  assert.equal(m.triggers[0].getHandlerFunction(), "unrelatedTask");
  assert.equal(m.triggers[1], installed);
  assert.equal(installed.getHandlerFunction(), "checkCalendar");
  assert.equal(installed.minutes, 15);
  assert.equal(m.requests.length, 3);
  assert.equal(m.messages.length, 0);
});

test("overlapping checks skip work and a mail failure releases the lock for a later retry", () => {
  const m = monitor();
  m.lock.busy = true;
  m.check(503);
  assert.equal(m.requests.length, 0);
  assert.equal(m.lock.busy, true);
  m.lock.busy = false;
  m.check(503);
  const deliver = m.context.MailApp.sendEmail;
  m.context.MailApp.sendEmail = () => { throw new Error("mail unavailable"); };
  assert.throws(() => m.check(503), /mail unavailable/);
  assert.equal(m.lock.busy, false);
  m.context.MailApp.sendEmail = deliver;
  m.check(503);
  assert.equal(m.messages.length, 1);
});
