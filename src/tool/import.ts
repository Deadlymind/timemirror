import ICAL from "ical.js";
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
export function readCalendar(raw: string, limitYear: number) {
  const cal = ICAL.Component.fromString(raw.trim());
  if (cal.name !== "vcalendar") throw Error("Choose an iCalendar (.ics) file.");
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
        throw Error(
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
      const start = wallClock(occ.startDate.toJSDate()),
        end = wallClock(occ.endDate.toJSDate());
      if (start < end && end - start <= 1440 * 31)
        meetings.push({
          name: String(occ.item.summary || "Untitled event"),
          start,
          end,
        });
      else ignored++;
    }
  }
  if (!meetings.length)
    throw Error("No timed, busy events found. Try a calendar with meetings.");
  return {
    meetings: meetings.sort((a, b) => a.start - b.start),
    ignored,
    recurring,
  };
}
