import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Globe2, Moon, Sun, Sunrise } from "lucide-react";
import { TIME_ZONE } from "@/lib/schedule";
import s from "./Consultation.module.css";

const periods = ["Morning", "Afternoon", "Evening"];
const icons = [Sunrise, Sun, Moon];
const zones = new Map([
  [TIME_ZONE, "Pacific time"],
  ["America/Denver", "Mountain time"],
  ["America/Chicago", "Central time"],
  ["America/New_York", "Eastern time"],
  ["America/Phoenix", "Arizona time"],
  ["America/Anchorage", "Alaska time"],
  ["Pacific/Honolulu", "Hawaii time"],
  ["UTC", "UTC"],
]);

function deviceTimeZone(): string | undefined {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!zone) return;
    // Some devices report a zone their formatter cannot use explicitly.
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone;
  } catch {
    return undefined;
  }
}

export function defaultTimeZone(): string {
  return deviceTimeZone() ?? TIME_ZONE;
}

export function describeSlot(slot: string, zone: string) {
  return new Date(slot).toLocaleString("en-US", {
    timeZone: zone, weekday: "short", month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZoneName: "short",
  });
}

function groupSlots(slots: string[], timeZone: string) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone, day: "2-digit", month: "2-digit", year: "numeric",
  });
  const hour = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" });
  const days = new Map<number, string[][]>();
  for (const iso of slots) {
    const instant = new Date(iso);
    const values = Object.fromEntries(date.formatToParts(instant).map(p => [p.type, +p.value]));
    // Date keys represent local calendar days. Iterate them in UTC so DST never skips a day.
    const key = Date.UTC(values.year, values.month - 1, values.day);
    const groups = days.get(key) ?? [[], [], []];
    const h = Number(hour.format(instant));
    groups[h < 12 ? 0 : h < 16 ? 1 : 2].push(iso);
    days.set(key, groups);
  }
  const keys = [...days.keys()];
  const result = [];
  for (let day = keys[0]; day <= keys[keys.length - 1]; day += 86_400_000) {
    result.push({ date: new Date(day), groups: days.get(day) });
  }
  return result;
}

type Props = {
  slots: string[];
  slot: string;
  zone: string;
  onSlot: (slot: string) => void;
  onZone: (zone: string) => void;
};

const dateLabel = (date: Date, options: Intl.DateTimeFormatOptions) =>
  date.toLocaleDateString("en-US", { ...options, timeZone: "UTC" });

export default function ConsultationTimes({ slots, slot, zone, onSlot, onZone }: Props) {
  const days = useMemo(() => groupSlots(slots, zone), [slots, zone]);
  const clock = new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" });
  const [index, setIndex] = useState(() =>
    Math.max(0, days.findIndex(day => day.groups?.some(group => group.includes(slot)))));
  const { date, groups } = days[index];
  const [period, setPeriod] = useState(() => groups?.findIndex(group =>
    slot ? group.includes(slot) : group.length > 0) ?? 0);
  const local = useMemo(deviceTimeZone, []);
  const zoneOptions = new Map(zones);
  if (local && !zoneOptions.has(local)) zoneOptions.set(local, local.replaceAll("_", " "));
  if (!local) zoneOptions.set(TIME_ZONE, "Pacific time (default)");
  const week = Math.floor(index / 7) * 7;
  const visible = days.slice(week, week + 7);
  const first = visible[0].date;
  const last = visible[visible.length - 1].date;
  const month = first.getUTCMonth() === last.getUTCMonth()
    ? dateLabel(first, { month: "long", year: "numeric" })
    : dateLabel(first, {
      month: "short", year: first.getUTCFullYear() === last.getUTCFullYear() ? undefined : "numeric",
    }) + " – " + dateLabel(last, { month: "short", year: "numeric" });
  const previous = days.findLastIndex((day, i) => i < week && day.groups !== undefined);
  const next = days.findIndex((day, i) => i >= week + 7 && day.groups !== undefined);

  function chooseDay(i: number) {
    const newGroups = days[i]?.groups;
    if (!newGroups || i === index) return;
    onSlot("");
    setIndex(i);
    if (!newGroups[period]?.length) setPeriod(newGroups.findIndex(group => group.length));
  }

  return (
    <>
      <div className={s.zone}>
        <Globe2 size={16} aria-hidden />
        <select aria-label="Time zone" value={zone} onChange={event => onZone(event.target.value)}>
          {[...zoneOptions].map(([key, label]) =>
            <option key={key} value={key}>{label}{key === local ? " (your time)" : ""}</option>)}
        </select>
      </div>
      <div className={s.weekHead}>
        <strong aria-live="polite">{month}</strong>
        <button type="button" aria-label="Previous week" disabled={previous < 0}
          onClick={() => chooseDay(previous)}><ChevronLeft size={19} /></button>
        <button type="button" aria-label="Next week" disabled={next < 0}
          onClick={() => chooseDay(next)}><ChevronRight size={19} /></button>
      </div>
      <div className={s.week} role="group" aria-label="Choose a date">
        {visible.map((day, i) => (
          <button key={day.date.getTime()} type="button" aria-pressed={week + i === index}
            aria-label={dateLabel(day.date, { dateStyle: "full" })}
            disabled={!day.groups} onClick={() => chooseDay(week + i)}>
            <span>{dateLabel(day.date, { weekday: "short" })}</span>
            <strong>{day.date.getUTCDate()}</strong>
          </button>
        ))}
      </div>
      <p className={s.dateLabel} aria-live="polite">
        {dateLabel(date, { weekday: "long", month: "long", day: "numeric" })}
      </p>
      <div className={s.periods} role="group" aria-label="Time of day">
        {periods.map((title, i) => {
          const Icon = icons[i];
          return (
            <button key={title} type="button" aria-pressed={period === i}
              disabled={!groups?.[i].length} onClick={() => {
                if (i !== period) { onSlot(""); setPeriod(i); }
              }}>
              <Icon size={17} aria-hidden />{title}
            </button>
          );
        })}
      </div>
      <div className={s.times} role="group" aria-label="Available start times">
        {groups?.[period]?.map(time => (
          <button type="button" key={time} aria-pressed={slot === time}
            onClick={() => onSlot(time)}>{clock.format(new Date(time))}</button>
        ))}
      </div>
    </>
  );
}
