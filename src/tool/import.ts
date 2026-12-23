import ICAL from "ical.js";
import { CalendarError } from "./files";
import type { Meeting } from "./report";

function wallClock(d: Date) {
  return (
    Date.UTC(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      d.getHours(),
      d.getMinutes(),
    ) / 60000
  );
}

// Without VTIMEZONE, ical.js can return a floating time even for a named
// zone. Resolve its offset at each occurrence, since a series can cross DST.
function calendarClock() {
  const formats = new Map<string, Intl.DateTimeFormat | null>();
  return (value: InstanceType<typeof ICAL.Time>, zone: unknown) => {
    if (typeof zone !== "string" || value.zone !== ICAL.Timezone.localTimezone)
      return wallClock(value.toJSDate());
    if (!formats.has(zone)) {
      try {
        formats.set(zone, new Intl.DateTimeFormat("en-US", {
          timeZone: zone, timeZoneName: "longOffset", hour: "numeric",
        }));
      } catch {
        formats.set(zone, null);
      }
    }
    const format = formats.get(zone);
    if (!format) return wallClock(value.toJSDate());
    const offset = (ms: number) => {
      const name = format.formatToParts(ms).find((p) => p.type === "timeZoneName");
      const parts = name?.value.match(/^GMT([+-])(\d\d):(\d\d)$/);
      return parts ? (parts[1] === "-" ? -1 : 1) *
        (Number(parts[2]) * 60 + Number(parts[3])) * 60000 : 0;
    };
    const wall = Date.UTC(value.year, value.month - 1, value.day, value.hour, value.minute);
    // Use the earlier offset for ambiguous or missing local times.
    const prior = offset(wall - 86400000);
    const first = wall - prior;
    const actual = offset(first);
    const instant = actual === prior || offset(wall - actual) !== actual
      ? first : wall - actual;
    return wallClock(new Date(instant));
  };
}

export function readCalendar(raw: string, limitYear: number) {
  try {
    return parseCalendar(raw, limitYear);
  } catch (error) {
    // Parser messages can contain private lines from the calendar.
    if (error instanceof CalendarError) throw error;
    throw new CalendarError("Could not open calendar. Export it as an iCalendar file.");
  }
}

function parseCalendar(raw: string, limitYear: number) {
  const cal = ICAL.Component.fromString(raw.trim());
  if (cal.name !== "vcalendar") throw new CalendarError("Choose an iCalendar (.ics) file.");
  const local = calendarClock();
  const all = cal.getAllSubcomponents("vevent");
  const overrides = new Map<string, typeof all>();
  for (const e of all) {
    if (!e.hasProperty("recurrence-id")) continue;
    const id = String(e.getFirstPropertyValue("uid"));
    const list = overrides.get(id) || [];
    list.push(e);
    overrides.set(id, list);
  }
  const meetings: Meeting[] = [];
  let iterations = 0,
    ignored = 0,
    recurring = false;
  for (const e of all) {
    if (e.hasProperty("recurrence-id")) continue;
    if (
      !e.hasProperty("dtstart") ||
      e.getFirstPropertyValue("status") === "CANCELLED" ||
      e.getFirstPropertyValue("transp") === "TRANSPARENT"
    ) {
      ignored++;
      continue;
    }
    const event = new ICAL.Event(e, {
      exceptions: overrides.get(String(e.getFirstPropertyValue("uid"))) || [],
    });
    if (event.startDate.isDate) {
      ignored++;
      continue;
    }
    if (event.isRecurring()) recurring = true;
    const iter = event.iterator();
    for (;;) {
      if (++iterations > 55000)
        throw new CalendarError(
          "This calendar has too many occurrences. Export a shorter time range.",
        );
      const when = iter.next();
      if (!when || when.year > limitYear) break;
      const occ = event.getOccurrenceDetails(when);
      if (
        occ.item.component.getFirstPropertyValue("status") === "CANCELLED" ||
        occ.item.component.getFirstPropertyValue("transp") === "TRANSPARENT"
      )
        continue;
      const zone = occ.item.component.getFirstProperty("dtstart")?.getParameter("tzid");
      const start = local(occ.startDate, zone);
      const end = local(occ.endDate, zone);
      if (start < end && end - start <= 1440 * 31)
        meetings.push({
          name: String(occ.item.summary || "Untitled event"),
          builtIn: !occ.item.summary,
          start,
          end,
        });
      else ignored++;
    }
  }
  if (!meetings.length)
    throw new CalendarError(
      "We couldn’t find any timed events marked as busy. Try a calendar with meetings.",
    );
  return {
    meetings: meetings.sort((a, b) => a.start - b.start),
    ignored,
    recurring,
  };
}
