export const TIME_ZONE = "America/Los_Angeles";
export const DURATION_MINUTES = 15;
export const LEAD_MINUTES = 60;
export const WINDOW_DAYS = 35;

const OPEN_HOUR = 8;
const CLOSE_HOUR = 20;
const INTERVAL_MINUTES = 30;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pacific = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  hourCycle: "h23",
});

// Represent Pacific calendar fields as UTC to do date math independent of the host.
function wallHour(time: number) {
  const parts = Object.fromEntries(pacific.formatToParts(time).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour);
}

export function getSlots(now: Date, busy: { start: string; end: string }[] = []): string[] {
  const blocks = busy.map(({ start, end }) => {
    const from = Date.parse(start);
    const to = Date.parse(end);
    if (!(from < to)) throw new Error("Invalid calendar interval");
    return { from, to };
  });
  const earliest = now.getTime() + LEAD_MINUTES * MINUTE;
  const today = Math.floor(wallHour(now.getTime()) / DAY) * DAY;
  const slots: string[] = [];

  for (let day = today; day < today + WINDOW_DAYS * DAY; day += DAY) {
    // 18:00 UTC falls inside Pacific working hours, after any DST change that day.
    const sample = day + 18 * HOUR;
    const offset = sample - wallHour(sample);
    const open = day + OPEN_HOUR * HOUR + offset;
    const close = day + CLOSE_HOUR * HOUR + offset;
    const duration = DURATION_MINUTES * MINUTE;
    for (let start = open; start + duration <= close; start += INTERVAL_MINUTES * MINUTE) {
      if (start < earliest) continue;
      if (blocks.some(({ from, to }) => start < to && start + duration > from)) continue;
      slots.push(new Date(start).toISOString());
    }
  }
  return slots;
}
