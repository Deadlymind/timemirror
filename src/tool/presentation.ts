import { plural, t } from "@/i18n";
import { duration, months, time, weekday } from "./report";

export type ImportInfo = {
  count: number;
  through?: number;
  ignored: number;
};

function importNotice({ count, through, ignored }: ImportInfo) {
  const messages = [plural(count, "{count} timed event", "{count} timed events")];
  if (through !== undefined)
    messages.push(t("repeats through {year}", { year: through }));
  if (ignored)
    messages.push(plural(ignored, "{count} entry skipped", "{count} entries skipped"));
  return t("Calendar imported ·") + " " + messages.join(" · ");
}

// Build these once per language, not once for each day or event.
export function calendarFormats(lang: string) {
  const digits = new Intl.NumberFormat(lang, { useGrouping: false });
  // plural() chooses the grammatical form using the numeric count. Use the
  // same display digits for those counts and years as for the rest of the UI.
  const localDigits = (label: string) =>
    label.replace(/[0-9]+/g, (n) => digits.format(Number(n)));
  const twoDigits = new Intl.NumberFormat(lang, { minimumIntegerDigits: 2 });
  const percent = new Intl.NumberFormat(lang, { style: "percent" });
  // Input dates represent local wall-clock fields encoded as UTC minutes.
  const calendar = { calendar: "gregory", timeZone: "UTC" };
  const date = new Intl.DateTimeFormat(lang, {
    ...calendar, month: "short", day: "numeric", weekday: "short",
  });
  const period = new Intl.DateTimeFormat(lang, {
    ...calendar, month: "short", year: "numeric",
  });
  const unit = (unit: "hour" | "minute") => {
    const formatter = new Intl.NumberFormat(lang, {
      style: "unit",
      unit,
      unitDisplay: ["ja", "tr", "uk", "nl"].includes(lang) ? "short" : "narrow",
      useGrouping: false,
    });
    // Keep the number with its unit even when the two parts wrap.
    return (n: number) => formatter.format(n).replaceAll(" ", "\u00a0");
  };
  const hours = unit("hour");
  const minutes = unit("minute");

  return {
    number: digits.format,
    notice: (info: ImportInfo) => localDigits(importNotice(info)),
    summary(data: { count: number; busy: number; capacity: number }) {
      const events = plural(data.count, "{count} event", "{count} events");
      const booked = t("{percent} of working hours booked", {
        percent: percent.format(data.busy / data.capacity),
      });
      return localDigits(events) + " · " + booked;
    },
    // Keep the end-of-day boundary at 24:00 rather than rolling to midnight.
    time: (m: number) => lang === "en" ? time(m)
      : twoDigits.format(Math.floor(m / 60)) + ":" + twoDigits.format(m % 60),
    duration(m: number) {
      if (lang === "en") return duration(m);
      if (m < 60) return minutes(m);
      const whole = hours(Math.floor(m / 60));
      return m % 60 ? whole + " " + minutes(m % 60) : whole;
    },
    day(dt: Date) {
      if (lang !== "en") return date.format(dt);
      return [
        weekday[(dt.getUTCDay() + 6) % 7],
        dt.getUTCDate(),
        months[dt.getUTCMonth()],
      ].join(" ");
    },
    period(year: number, month: number) {
      if (month < 0) return t("Full year {year}", { year: digits.format(year) });
      if (lang === "en") return months[month] + " " + year;
      return period.format(Date.UTC(year, month, 1));
    },
  };
}
