// Private, standalone Google Apps Script. Replace the two example addresses in
// the private copy only, then run installMonitor once. No web app deployment.
const RECIPIENTS = ["owner@example.com", "coach@example.com"];
const CHECK_URL = "https://www.juliostrength.com/api/consultations";
const STATE_KEY = "calendarHealth";
const DAY = 24 * 60 * 60 * 1000;

function installMonitor() {
  if (RECIPIENTS.some(address => !address || address.endsWith("@example.com"))) {
    throw new Error("Set both alert recipients before installing.");
  }
  const quota = MailApp.getRemainingDailyQuota();
  if (quota < RECIPIENTS.length) throw new Error("Insufficient email quota.");
  const triggers = ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "checkCalendar");
  if (!triggers.length) ScriptApp.newTrigger("checkCalendar").timeBased().everyMinutes(15).create();
  triggers.slice(1).forEach(t => ScriptApp.deleteTrigger(t));
  checkCalendar();
  console.log("Calendar monitor installed. One 15-minute trigger is active.");
}

function checkCalendar() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const store = PropertiesService.getScriptProperties();
    const prev = JSON.parse(store.getProperty(STATE_KEY) || "{}");
    const now = Date.now();
    const status = probeCalendar_();
    const failures = status === "ok" ? 0 : Math.min(2, (prev.failures || 0) + 1);
    let alerted = prev.alerted || 0;
    if (failures === 2 && (!alerted || now - alerted >= DAY)) {
      notifyCalendar_(false, status);
      alerted = now;
    } else if (!failures && alerted) {
      notifyCalendar_(true, status);
      alerted = 0;
    }
    store.setProperty(STATE_KEY, JSON.stringify({ failures, alerted, checked: now, status }));
    console.log("Availability check: " + status + ". Active alert: " + Boolean(alerted));
  } finally {
    lock.releaseLock();
  }
}

function probeCalendar_() {
  try {
    const response = UrlFetchApp.fetch(CHECK_URL, {
      method: "get", followRedirects: false, muteHttpExceptions: true,
      headers: { "Cache-Control": "no-cache", Accept: "application/json" }
    });
    const code = response.getResponseCode();
    if (code !== 200) return "HTTP " + code;
    const slots = JSON.parse(response.getContentText()).slots;
    // A fully booked calendar is healthy. Never store or email the returned times.
    if (Array.isArray(slots) && slots.every(s => typeof s === "string" && Number.isFinite(Date.parse(s)))) {
      return "ok";
    }
    return "unexpected response";
  } catch {
    return "could not read availability";
  }
}

function notifyCalendar_(recovered, status) {
  const subject = recovered ? "JulioStrength calendar is responding again" : "JulioStrength calendar needs attention";
  const message = recovered
    ? "The website can read availability again. No action is needed for this alert."
    : "Two consecutive checks could not load the coaching calendar (" + status + "). Visitors may need Calendly or email.\n\n" +
      "Check the booking form. If Google access has expired, the coach can reconnect at https://www.juliostrength.com/connect-calendar using the coaching account. " +
      "If the website itself is unavailable, check the deployment first.\n\n" +
      "You will get a recovery notice or a reminder in 24 hours if the issue continues.";
  MailApp.sendEmail({
    to: RECIPIENTS[0], bcc: RECIPIENTS[1], name: "JulioStrength Calendar",
    subject, body: message + "\n\nBooking page: https://www.juliostrength.com/#contact"
  });
}
