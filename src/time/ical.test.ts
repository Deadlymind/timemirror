import { describe, expect, it } from "vitest";
import { CalendarError, readCalendar, sift } from "./ical";

const wrap = (...lines: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Test//EN", ...lines, "END:VCALENDAR", ""].join("\r\n");
let id = 0;
const event = (...lines: string[]) => {
  id += 1;
  return ["BEGIN:VEVENT", ...(lines.some((line) => line.startsWith("UID:")) ? [] : [`UID:${id}@example.com`]), ...lines, "END:VEVENT"];
};
const minutes = (iso: string) => Date.parse(`${iso}:00Z`) / 60_000;
/** The tests run wherever they like, so times in the file are compared with the clock of this machine. */
const local = (iso: string) => {
  const date = new Date(`${iso}:00Z`);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes()) / 60_000;
};
const read = (...lines: string[]) => readCalendar(wrap(...lines), 2027);
const starts = (...lines: string[]) => read(...lines).meetings.map(({ start }) => start);

describe("reading a calendar", () => {
  it("reads single meetings with their people", () => {
    const { meetings, skipped } = read(...event("SUMMARY:Planning\\, part two", "DTSTART:20260316T090000", "DTEND:20260316T103000", "ORGANIZER;CN=Ida:mailto:ida@example.com", "ATTENDEE:mailto:milan@example.com", "ATTENDEE:MAILTO:Ida@example.com", "ATTENDEE;CUTYPE=ROOM:mailto:attic@example.com", "CATEGORIES:Red"));
    expect(meetings).toEqual([{ title: "Planning, part two", colour: "Red", people: 2, organiser: "Ida", start: minutes("2026-03-16T09:00"), end: minutes("2026-03-16T10:30") }]);
    expect(skipped).toBe(0);
  });

  it("follows repeats, leaves out dates that were removed and moves those that were moved", () => {
    const series = event("UID:series", "SUMMARY:Stand-up", "DTSTART:20260105T090000", "DTEND:20260105T093000", "RRULE:FREQ=DAILY;COUNT=5", "EXDATE:20260106T090000");
    const moved = event("UID:series", "RECURRENCE-ID:20260107T090000", "SUMMARY:Late stand-up", "DTSTART:20260107T140000", "DTEND:20260107T143000");
    const { meetings, through } = read(...series, ...moved);
    expect(meetings.map(({ title, start }) => [title, start])).toEqual([
      ["Stand-up", minutes("2026-01-05T09:00")],
      ["Late stand-up", minutes("2026-01-07T14:00")],
      ["Stand-up", minutes("2026-01-08T09:00")],
      ["Stand-up", minutes("2026-01-09T09:00")],
    ]);
    expect(through).toBe(2027);
  });

  it("follows a series on several weekdays up to its last day", () => {
    const { meetings } = read(...event("SUMMARY:Wind council", "DTSTART:20260105T100000Z", "DTEND:20260105T103000Z", "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20260114T235959Z"));
    expect(meetings.map(({ start }) => start)).toEqual(["2026-01-05T10:00", "2026-01-07T10:00", "2026-01-12T10:00", "2026-01-14T10:00"].map(local));
  });

  it("keeps a moved date when its series is not in the file", () => {
    const { meetings, skipped } = read(...event("UID:lost", "RECURRENCE-ID:20260107T090000", "SUMMARY:Orphan", "DTSTART:20260107T140000", "DTEND:20260107T143000"));
    expect(meetings.map(({ title }) => title)).toEqual(["Orphan"]);
    expect(skipped).toBe(0);
  });

  it("counts a cancelled date of a series as gone", () => {
    const { meetings } = read(...event("UID:s", "SUMMARY:Weekly", "DTSTART:20260105T090000", "DTEND:20260105T100000", "RRULE:FREQ=WEEKLY;COUNT=3"), ...event("UID:s", "RECURRENCE-ID:20260112T090000", "STATUS:CANCELLED", "SUMMARY:Weekly", "DTSTART:20260112T090000", "DTEND:20260112T100000"));
    expect(meetings.map(({ start }) => start)).toEqual([minutes("2026-01-05T09:00"), minutes("2026-01-19T09:00")]);
  });

  it("stops an endless series at the end of the last year", () => {
    const { meetings } = read(...event("SUMMARY:Forever", "DTSTART:20270101T090000", "DTEND:20270101T093000", "RRULE:FREQ=DAILY"));
    expect(meetings).toHaveLength(365);
  });

  it("leaves out what takes no time, and says how much that was", () => {
    const { meetings, skipped } = read(
      ...event("SUMMARY:Real", "DTSTART:20260316T090000", "DTEND:20260316T100000"),
      ...event("SUMMARY:Birthday", "DTSTART;VALUE=DATE:20260317", "DTEND;VALUE=DATE:20260318", "TRANSP:TRANSPARENT"),
      ...event("SUMMARY:Cancelled", "STATUS:CANCELLED", "DTSTART:20260316T110000", "DTEND:20260316T120000"),
      ...event("SUMMARY:Free", "TRANSP:TRANSPARENT", "DTSTART:20260316T110000", "DTEND:20260316T120000"),
      ...event("SUMMARY:Reminder", "DTSTART:20260316T110000", "DTEND:20260316T110000"),
      ...event("SUMMARY:Sabbatical", "DTSTART:20260316T110000", "DTEND:20260516T110000"),
    );
    expect(meetings.map(({ title }) => title)).toEqual(["Real"]);
    expect(skipped).toBe(5);
  });

  it("takes whole days that are marked as busy as days off", () => {
    const { daysOff } = read(...event("SUMMARY:Real", "DTSTART:20260316T090000", "DTEND:20260316T100000"), ...event("SUMMARY:Holiday", "DTSTART;VALUE=DATE:20260403", "DTEND;VALUE=DATE:20260407", "TRANSP:OPAQUE"));
    expect(daysOff.map((day) => new Date(day * 86_400_000).toISOString().slice(0, 10))).toEqual(["2026-04-03", "2026-04-04", "2026-04-05", "2026-04-06"]);
  });

  it("leaves out invitations that the owner of the calendar declined", () => {
    const guests = ["ATTENDEE;PARTSTAT=DECLINED:mailto:robin@example.com", "ATTENDEE;PARTSTAT=ACCEPTED:mailto:ida@example.com"];
    const lines = [...event("SUMMARY:Declined", "DTSTART:20260316T090000", "DTEND:20260316T100000", ...guests), ...event("SUMMARY:Real", "DTSTART:20260316T110000", "DTEND:20260316T120000")];
    expect(read("X-WR-CALNAME:robin@example.com", ...lines).meetings.map(({ title }) => title)).toEqual(["Real"]);
    expect(read("X-WR-CALNAME:ida@example.com", ...lines).meetings).toHaveLength(2);
  });

  it("survives broken entries and stray lines", () => {
    const { meetings, skipped } = read(
      ...event("SUMMARY:Good", "DTSTART:20260316T090000", "DTEND:20260316T100000", "DESCRIPTION:First line", "a second line without its fold", "BEGIN:VALARM", "TRIGGER:-PT15M", "END:VALARM"),
      ...event("SUMMARY:No start"),
      ...event("SUMMARY:Bad rule", "DTSTART:20260317T090000", "DTEND:20260317T100000", "RRULE:FREQ=SOMETIMES"),
    );
    expect(meetings.map(({ title }) => title)).toEqual(["Good"]);
    expect(skipped).toBe(2);
  });

  it("reads files that hold several calendars, and folded lines", () => {
    const one = wrap(...event("SUMMARY:A very long title that is fol", " ded in two", "DTSTART:20260316T090000", "DTEND:20260316T100000"));
    const two = wrap(...event("SUMMARY:Second", "DTSTART:20260317T090000", "DTEND:20260317T100000")).replaceAll("\r\n", "\n");
    expect(readCalendar(one + two, 2027).meetings.map(({ title }) => title)).toEqual(["A very long title that is folded in two", "Second"]);
  });
});

describe("time zones", () => {
  it("turns UTC into the time of this device", () => {
    expect(starts(...event("DTSTART:20260316T090000Z", "DTEND:20260316T100000Z"))).toEqual([local("2026-03-16T09:00")]);
  });
  it("knows zones that the file only names, also across a change of the clocks", () => {
    const found = starts(...event("DTSTART;TZID=Europe/Paris:20260323T090000", "DTEND;TZID=Europe/Paris:20260323T100000", "RRULE:FREQ=WEEKLY;COUNT=2"));
    expect(found).toEqual([local("2026-03-23T08:00"), local("2026-03-30T07:00")]);
  });
  it("uses the zone that the file describes", () => {
    const zone = ["BEGIN:VTIMEZONE", "TZID:Office", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0300", "END:STANDARD", "END:VTIMEZONE"];
    expect(starts(...zone, ...event("DTSTART;TZID=Office:20260316T120000", "DTEND;TZID=Office:20260316T130000"))).toEqual([local("2026-03-16T09:00")]);
  });
  it("measures a flight between two zones by the clock of one place", () => {
    const [flight] = read(...event("SUMMARY:Flight", "DTSTART;TZID=Europe/Paris:20260316T100000", "DTEND;TZID=America/New_York:20260316T130000")).meetings;
    expect(flight.start).toBe(local("2026-03-16T09:00"));
    expect(flight.end - flight.start).toBe(8 * 60);
  });
});

describe("files that cannot be used", () => {
  it("never repeats private lines", () => {
    const secret = "BEGIN:VCALENDAR\r\nPrivate customer code\r\nEND:VCALENDAR";
    expect(() => readCalendar(secret, 2027)).toThrow(/calendar/i);
    try {
      readCalendar(secret, 2027);
    } catch (error) {
      expect(error).toMatchObject({ message: expect.not.stringContaining("Private") });
      expect(error instanceof CalendarError).toBe(true);
    }
  });
  it("says when it is no calendar at all", () => {
    expect(() => readCalendar("<html>Sign in</html>", 2027)).toThrow("iCalendar");
    expect(sift("hello")).toBeUndefined();
  });
  it("does not follow a series that was cancelled as a whole", () => {
    const cancelled = Array.from({ length: 4 }, () => event("DTSTART:20200101T000000", "DTEND:20200101T000100", "RRULE:FREQ=MINUTELY", "STATUS:CANCELLED")).flat();
    const { meetings, skipped } = read(...cancelled, ...event("DTSTART:20260316T090000", "DTEND:20260316T100000"));
    expect(meetings).toHaveLength(1);
    expect(skipped).toBe(4);
  });
  it("gives up on more occurrences than anyone has", () => {
    const series = Array.from({ length: 4 }, () => event("DTSTART:20200101T000000", "DTEND:20200101T000100", "RRULE:FREQ=MINUTELY")).flat();
    expect(() => readCalendar(wrap(...series), 2027)).toThrow(/too many/);
  });
});
