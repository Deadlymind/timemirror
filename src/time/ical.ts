// Reads an iCalendar file into plain meetings: repeats written out, every time
// on the clock of this device. Each entry is read on its own, so one that is
// broken is left out instead of taking the whole calendar with it.
import ICAL from "ical.js";
import type { Calendar, Meeting } from "./calendar";
import { DAY } from "./clock";
import { messages } from "./messages";

/** Words for the visitor. Any other error could quote lines of a private calendar. */
export class CalendarError extends Error {}

/** Enough for thirty daily series over twenty years. */
const LIMIT = 250_000;
/** Longer than a month is a note, not a meeting. */
const LONGEST = 31 * DAY;

type Component = InstanceType<typeof ICAL.Component>;
type Time = InstanceType<typeof ICAL.Time>;

// ---- Lines ----------------------------------------------------------------

const ofEvents = new Set("UID SUMMARY DTSTART DTEND DURATION RRULE RDATE EXDATE RECURRENCE-ID STATUS TRANSP ORGANIZER ATTENDEE COLOR CATEGORIES X-MICROSOFT-CDO-BUSYSTATUS".split(" "));
const ofZones = new Set("BEGIN END TZID DTSTART TZOFFSETFROM TZOFFSETTO TZNAME RRULE RDATE".split(" "));

/** Takes the few lines that matter. Descriptions, links and alarms are never even parsed. */
export function sift(raw: string): { name: string; zones: string[]; events: string[] } | undefined {
  const lines: string[] = [];
  for (const line of raw.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/)) {
    if ((line[0] === " " || line[0] === "\t") && lines.length) lines[lines.length - 1] += line.slice(1);
    else if (line) lines.push(line);
  }
  if (!lines.some((line) => /^BEGIN:VCALENDAR\s*$/i.test(line))) return undefined;
  const zones: string[] = [];
  const events: string[] = [];
  let name = "";
  let block: string[] | undefined;
  let kind = "";
  // Alarms and other parts inside an event.
  let inner = 0;
  for (const line of lines) {
    const mark = line.search(/[:;]/);
    if (mark < 1) continue;
    const key = line.slice(0, mark).toUpperCase();
    const value = line.slice(mark + 1).trim().toUpperCase();
    if (!block) {
      if (key === "BEGIN" && (value === "VEVENT" || value === "VTIMEZONE")) {
        kind = value;
        block = [];
        inner = 0;
      } else if ((key === "X-WR-CALNAME" || key === "NAME") && !name) name = line.slice(line.indexOf(":") + 1).replace(/\\([,;\\])/g, "$1").trim();
      continue;
    }
    if (key === "END" && value === kind && !inner) {
      (kind === "VEVENT" ? events : zones).push([`BEGIN:${kind}`, ...block, `END:${kind}`].join("\r\n"));
      block = undefined;
    } else if (kind === "VTIMEZONE") {
      if (ofZones.has(key)) block.push(line);
    } else if (key === "BEGIN") inner += 1;
    else if (key === "END") inner -= 1;
    else if (!inner && ofEvents.has(key)) block.push(line);
  }
  return { name, zones, events };
}

// ---- Time -----------------------------------------------------------------

const wall = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()) / 60_000;

/**
 * Turns a time from the file into minutes on the clock of this device. A file
 * may name a time zone without describing it; the browser knows most of them.
 * The offset is looked up for each day, since a series can cross a change of clocks.
 */
function clock() {
  const formats = new Map<string, Intl.DateTimeFormat | null>();
  return (time: Time, zone: string | undefined): number => {
    if (!zone || time.zone !== ICAL.Timezone.localTimezone) return wall(time.toJSDate());
    let format = formats.get(zone);
    if (format === undefined) {
      try {
        format = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset", hour: "numeric" });
      } catch {
        format = null;
      }
      formats.set(zone, format);
    }
    if (!format) return wall(time.toJSDate());
    const known = format;
    const offset = (ms: number) => {
      const name = known.formatToParts(ms).find((part) => part.type === "timeZoneName")?.value;
      const parts = name?.match(/^GMT([+-])(\d\d):(\d\d)$/);
      return parts ? (parts[1] === "-" ? -1 : 1) * (Number(parts[2]) * 60 + Number(parts[3])) * 60_000 : 0;
    };
    const there = Date.UTC(time.year, time.month - 1, time.day, time.hour, time.minute);
    // An hour that exists twice, or not at all, takes the offset from before the change.
    const before = offset(there - DAY * 60_000);
    const guess = there - before;
    const actual = offset(guess);
    return wall(new Date(actual === before || offset(there - actual) !== actual ? guess : there - actual));
  };
}

// ---- Entries --------------------------------------------------------------

const textOf = (component: Component, name: string): string => {
  const value = component.getFirstPropertyValue(name);
  return value === null || value === undefined ? "" : String(value).trim();
};
const zoneOf = (component: Component, name: string): string | undefined => {
  const zone = component.getFirstProperty(name)?.getParameter("tzid");
  return typeof zone === "string" ? zone : undefined;
};
const address = (value: string) => value.replace(/^mailto:/i, "").trim().toLowerCase();

/** Cancelled, marked as free, or turned down by the owner of the calendar. */
function isIdle(component: Component, owner: string): boolean {
  if (textOf(component, "status").toUpperCase() === "CANCELLED" || textOf(component, "transp").toUpperCase() === "TRANSPARENT") return true;
  if (!owner) return false;
  return component.getAllProperties("attendee").some((one) => String(one.getParameter("partstat")).toUpperCase() === "DECLINED" && address(String(one.getFirstValue())) === owner);
}

function peopleOf(component: Component): { people?: number; organiser?: string } {
  const invited = new Set(
    component
      .getAllProperties("attendee")
      .filter((one) => !/^(room|resource)$/i.test(String(one.getParameter("cutype"))))
      .map((one) => address(String(one.getFirstValue()))),
  );
  const host = component.getFirstProperty("organizer");
  if (!host) return { people: invited.size || undefined };
  const mail = address(String(host.getFirstValue()));
  if (invited.size) invited.add(mail);
  const called = host.getParameter("cn");
  return { people: invited.size || undefined, organiser: (typeof called === "string" && called.trim()) || mail || undefined };
}

function detailsOf(component: Component): Omit<Meeting, "start" | "end"> {
  const title = textOf(component, "summary");
  const colour = textOf(component, "color") || textOf(component, "categories") || undefined;
  return title ? { title, colour, ...peopleOf(component) } : { title: "Untitled event", ours: true, colour, ...peopleOf(component) };
}

/** Many calendars leave the mark out for ordinary all-day notes, so it has to be there. */
const isBusy = (component: Component): boolean => textOf(component, "transp").toUpperCase() === "OPAQUE" || /^(OOF|BUSY)$/i.test(textOf(component, "x-microsoft-cdo-busystatus"));

/** What is the same for every date of an entry. A long series would look it up thousands of times. */
type Facts = {
  details: Omit<Meeting, "start" | "end">;
  zone: string | undefined;
  /** Minutes, if the entry begins and ends in different time zones. */
  length: number | undefined;
  busy: boolean;
};

export type Reading = Pick<Calendar, "name" | "meetings" | "daysOff" | "skipped" | "through">;

/** `through` is the last year in which repeats are followed. */
export function readCalendar(raw: string, through: number, tell: (done: number, all: number) => void = () => undefined): Reading {
  const found = sift(raw);
  if (!found) throw new CalendarError(messages.other);
  const { name, zones, events } = found;
  const root = new ICAL.Component(["vcalendar", [], []]);
  for (const zone of zones) {
    try {
      root.addSubcomponent(new ICAL.Component(ICAL.parse(zone)));
    } catch {
      // The browser's own knowledge of the zone takes over.
    }
  }

  const owner = /^[^@\s]+@[^@\s]+$/.test(name) ? name.toLowerCase() : "";
  const single: Component[] = [];
  const exceptions = new Map<string, Component[]>();
  const idle = new Set<Component>();
  let skipped = 0;
  for (const text of events) {
    try {
      const component = new ICAL.Component(ICAL.parse(text), root);
      if (!component.hasProperty("dtstart")) throw new Error("no start");
      if (isIdle(component, owner)) idle.add(component);
      if (component.hasProperty("recurrence-id")) {
        const id = textOf(component, "uid");
        exceptions.set(id, [...(exceptions.get(id) ?? []), component]);
      } else single.push(component);
    } catch {
      skipped += 1;
    }
  }

  const local = clock();
  const meetings: Meeting[] = [];
  const daysOff = new Set<number>();
  const used = new Set<Component>();
  let steps = 0;
  let repeats = false;

  const known = new Map<Component, Facts>();
  const factsOf = (component: Component): Facts => {
    let facts = known.get(component);
    if (!facts) {
      const zone = zoneOf(component, "dtstart");
      const endZone = zoneOf(component, "dtend");
      const length = endZone && endZone !== zone ? local(component.getFirstPropertyValue("dtend") as Time, endZone) - local(component.getFirstPropertyValue("dtstart") as Time, zone) : undefined;
      facts = { details: detailsOf(component), zone, length, busy: isBusy(component) };
      known.set(component, facts);
    }
    return facts;
  };

  /** Writes down one occurrence. Returns false when there is nothing to write down. */
  const write = (component: Component, startDate: Time, endDate: Time): boolean => {
    if (idle.has(component)) return false;
    const { details, zone, length, busy } = factsOf(component);
    if (startDate.isDate) {
      if (!busy) return false;
      const from = Date.UTC(startDate.year, startDate.month - 1, startDate.day) / 86_400_000;
      const until = Math.max(from + 1, Date.UTC(endDate.year, endDate.month - 1, endDate.day) / 86_400_000);
      for (let one = from; one < Math.min(until, from + 366); one += 1) daysOff.add(one);
      return true;
    }
    const start = local(startDate, zone);
    const end = length === undefined ? local(endDate, zone) : start + length;
    if (start >= end || end - start > LONGEST) return false;
    meetings.push({ ...details, start, end });
    return true;
  };

  single.forEach((component, index) => {
    if (index % 100 === 0) tell(index, single.length);
    let written = false;
    try {
      const own = exceptions.get(textOf(component, "uid")) ?? [];
      const event = new ICAL.Event(component, { exceptions: own });
      if (event.isRecurring()) repeats = true;
      // None of it takes place, and no date of it was moved.
      const over = idle.has(component) && !own.length;
      const { duration } = event;
      const iterator = event.iterator();
      while (!over) {
        steps += 1;
        if (steps > LIMIT) throw new CalendarError(messages.many);
        const next = iterator.next();
        if (!next || next.year > through) break;
        if (!own.length) {
          const end = next.clone();
          end.addDuration(duration);
          written = write(component, next, end) || written;
          continue;
        }
        // Slower: looks at every date whether it was moved.
        const { item, startDate, endDate } = event.getOccurrenceDetails(next);
        if (item.component !== component) used.add(item.component);
        written = write(item.component, startDate, endDate) || written;
      }
    } catch (error) {
      if (error instanceof CalendarError) throw error;
    }
    if (!written) skipped += 1;
  });

  // A single date out of a series: its series is in another file, or no longer has that date.
  for (const component of [...exceptions.values()].flat()) {
    if (used.has(component)) continue;
    try {
      const event = new ICAL.Event(component);
      if (event.startDate.year > through) continue;
      if (!write(component, event.startDate, event.endDate)) skipped += 1;
    } catch {
      skipped += 1;
    }
  }

  if (!meetings.length) throw new CalendarError(messages.empty);
  meetings.sort((a, b) => a.start - b.start);
  return { name, meetings, daysOff: [...daysOff].sort((a, b) => a - b), skipped, through: repeats ? through : undefined };
}
