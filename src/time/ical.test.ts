import { describe, expect, it } from "vitest";
import { gather } from "./calendar";
import { CalendarError, readCalendar, sift } from "./ical";
import { messages } from "./messages";
import { type Zone, zoneNamed } from "./zones";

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

/** Where the device stands in Berlin: summer time from 29 March to 25 October 2026. */
const berlin = zoneNamed("Europe/Berlin") as Zone;
const inBerlin = (...lines: string[]) => readCalendar(wrap(...lines), 2027, undefined, berlin);
const show = (minute: number) => new Date(minute * 60_000).toISOString().slice(5, 16).replace("T", " ");
/** Starts on the clock of Berlin, as "03-16 09:00". */
const dates = (...lines: string[]) => inBerlin(...lines).meetings.map(({ start }) => show(start));
/** Start and length in minutes. */
const spans = (...lines: string[]) => inBerlin(...lines).meetings.map(({ start, end }) => [show(start), end - start]);
const rules = (id: string, winter: string, summer: string, [march, october]: [string, string]) => ["BEGIN:VTIMEZONE", `TZID:${id}`, "BEGIN:DAYLIGHT", `TZOFFSETFROM:${winter}`, `TZOFFSETTO:${summer}`, `DTSTART:${march}`, "END:DAYLIGHT", "BEGIN:STANDARD", `TZOFFSETFROM:${summer}`, `TZOFFSETTO:${winter}`, `DTSTART:${october}`, "END:STANDARD", "END:VTIMEZONE"];
const berlinRules = rules("Europe/Berlin", "+0100", "+0200", ["19700329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "19701025T030000\r\nRRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU"]);
const newYorkRules = (id = "America/New_York") => rules(id, "-0500", "-0400", ["20070311T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU", "20071104T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU"]);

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

// 16, 23 and 30 March and 6 April 2026, at nine in Berlin. In Greenwich that is eight, and seven from 29 March on.
describe("dates of a series that were left out or moved", () => {
  const weekly = (...more: string[]) => event("UID:s", "SUMMARY:Weekly", "DTSTART;TZID=Europe/Berlin:20260316T090000", "DTEND;TZID=Europe/Berlin:20260316T100000", "RRULE:FREQ=WEEKLY;COUNT=4", ...more);
  const changed = (id: string, ...more: string[]) => event("UID:s", "SUMMARY:Changed", id, "DTSTART;TZID=Europe/Berlin:20260324T140000", "DTEND;TZID=Europe/Berlin:20260324T150000", ...more);

  for (const zone of [berlinRules, []]) {
    const how = zone.length ? "the zone described in the file" : "a zone that is only named";
    it(`leaves two dates out, with ${how}`, () => {
      for (const without of [["EXDATE;TZID=Europe/Berlin:20260323T090000,20260330T090000"], ["EXDATE:20260323T080000Z", "EXDATE:20260330T070000Z"]]) expect(dates(...zone, ...weekly(...without))).toEqual(["03-16 09:00", "04-06 09:00"]);
    });
    it(`leaves one date out, however it is written, with ${how}`, () => {
      for (const without of ["EXDATE;VALUE=DATE:20260323", "EXDATE:20260323", "EXDATE;TZID=Europe/Berlin:20260323T000000", "EXDATE;TZID=America/New_York:20260323T040000", "EXDATE:20260323T090000"]) expect(dates(...zone, ...weekly(without))).toEqual(["03-16 09:00", "03-30 09:00", "04-06 09:00"]);
    });
    it(`moves one date, however it is written, with ${how}`, () => {
      for (const id of ["RECURRENCE-ID;TZID=Europe/Berlin:20260323T090000", "RECURRENCE-ID:20260323T080000Z", "RECURRENCE-ID;TZID=America/New_York:20260323T040000", "RECURRENCE-ID;VALUE=DATE:20260323", "RECURRENCE-ID:20260323T090000"]) {
        expect(dates(...zone, ...weekly(), ...changed(id))).toEqual(["03-16 09:00", "03-24 14:00", "03-30 09:00", "04-06 09:00"]);
        expect(dates(...zone, ...changed(id), ...weekly())).toHaveLength(4);
      }
    });
    it(`drops a cancelled date, with ${how}`, () => {
      for (const id of ["RECURRENCE-ID:20260323T080000Z", "RECURRENCE-ID;TZID=America/New_York:20260323T040000"]) expect(dates(...zone, ...weekly(), ...changed(id, "STATUS:CANCELLED"))).toEqual(["03-16 09:00", "03-30 09:00", "04-06 09:00"]);
    });
    it(`includes the last date, with ${how}`, () => {
      for (const until of ["20260330T070000Z", "20260330", "20260330T090000"]) expect(dates(...zone, ...event("DTSTART;TZID=Europe/Berlin:20260316T090000", "DTEND;TZID=Europe/Berlin:20260316T093000", `RRULE:FREQ=WEEKLY;UNTIL=${until}`))).toEqual(["03-16 09:00", "03-23 09:00", "03-30 09:00"]);
    });
  }
  it("moves a date and all that follow", () => {
    expect(dates(...weekly(), ...changed("RECURRENCE-ID;RANGE=THISANDFUTURE;TZID=Europe/Berlin:20260323T090000"))).toEqual(["03-16 09:00", "03-24 14:00", "03-31 14:00", "04-07 14:00"]);
  });
  it("keeps what was moved out of a cancelled series", () => {
    expect(dates(...weekly("STATUS:CANCELLED"), ...changed("RECURRENCE-ID;TZID=Europe/Berlin:20260323T090000"))).toEqual(["03-24 14:00"]);
  });
  it("keeps a moved date that the series leaves out", () => {
    expect(dates(...weekly("EXDATE;TZID=Europe/Berlin:20260323T090000"), ...changed("RECURRENCE-ID;TZID=Europe/Berlin:20260323T090000"))).toEqual(["03-16 09:00", "03-24 14:00", "03-30 09:00", "04-06 09:00"]);
  });
  it("counts two copies of a series in one file once", () => {
    const both = [...weekly(), ...changed("RECURRENCE-ID:20260323T080000Z")];
    expect(gather([{ id: "one", on: true, ...inBerlin(...both, ...both) }]).placed).toHaveLength(4);
  });
});

describe("lists of dates", () => {
  const first = ["DTSTART:20260316T090000", "DTEND:20260316T100000"];
  it("adds them to the first date", () => {
    expect(dates(...event(...first, "RDATE:20260319T090000,20260325T140000"))).toEqual(["03-16 09:00", "03-19 09:00", "03-25 14:00"]);
    expect(dates(...event(...first, "RRULE:FREQ=WEEKLY;COUNT=2", "RDATE:20260319T090000"))).toEqual(["03-16 09:00", "03-19 09:00", "03-23 09:00"]);
  });
  it("lets a date have its own end", () => {
    expect(spans(...event(...first, "RDATE;VALUE=PERIOD:20260319T090000/20260319T120000,20260320T090000/PT30M"))).toEqual([["03-16 09:00", 60], ["03-19 09:00", 180], ["03-20 09:00", 30]]);
  });
  it("follows two rules at once", () => {
    expect(dates(...event(...first, "RRULE:FREQ=WEEKLY;COUNT=2", "RRULE:FREQ=MONTHLY;COUNT=2"))).toEqual(["03-16 09:00", "03-23 09:00", "04-16 09:00"]);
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
  it("knows New York by all its names", () => {
    // Nine o'clock there is 13:00 in Greenwich, which is 14:00 in Berlin and 15:00 once Berlin has summer time.
    const call = (zone: string) => event(`DTSTART;TZID=${zone}:20260316T090000`, `DTEND;TZID=${zone}:20260316T100000`, "RRULE:FREQ=WEEKLY;COUNT=3");
    const right = ["03-16 14:00", "03-23 14:00", "03-30 15:00"];
    for (const zone of ["America/New_York", "Eastern Standard Time", '"Eastern Standard Time"', "/freeassociation.sourceforge.net/America/New_York", "/citadel.org/20070227_1/America/New_York", '"(UTC-05:00) Eastern Time (US & Canada)"', "New York"]) expect(dates(...call(zone))).toEqual(right);
    for (const zone of ["America/New_York", "Eastern Standard Time", "Office"]) expect(dates(...newYorkRules(zone), ...call(zone))).toEqual(right);
  });
  it("reads a zone the way Outlook writes it", () => {
    const zone = rules("W. Europe Standard Time", "+0100", "+0200", ["16010325T020000\r\nRRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=3", "16011028T030000\r\nRRULE:FREQ=YEARLY;BYDAY=-1SU;BYMONTH=10"]);
    expect(dates(...zone, ...event('DTSTART;TZID="W. Europe Standard Time":20260316T090000', 'DTEND;TZID="W. Europe Standard Time":20260316T100000', "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=2"))).toEqual(["03-16 09:00", "03-30 09:00"]);
  });
  it("reads a distance to Greenwich", () => {
    for (const zone of ["GMT+0200", "UTC+2", '"+02:00"']) expect(dates(...event(`DTSTART;TZID=${zone}:20260316T090000`, `DTEND;TZID=${zone}:20260316T100000`))).toEqual(["03-16 08:00"]);
  });
  it("names a zone nobody knows, and leaves its times as they are", () => {
    const { meetings, strange } = inBerlin(...event("DTSTART;TZID=Tower clock:20260316T090000", "DTEND;TZID=Tower clock:20260316T100000"));
    expect(meetings.map(({ start }) => show(start))).toEqual(["03-16 09:00"]);
    expect(strange).toEqual(["Tower clock"]);
    expect(inBerlin(...event("DTSTART;TZID=Romance Standard Time:20260316T090000", "DTEND;TZID=Romance Standard Time:20260316T100000")).strange).toBeUndefined();
  });
  it("reads a start and an end that are written on different clocks", () => {
    for (const zone of [newYorkRules(), []]) expect(spans(...zone, ...event("DTSTART;TZID=America/New_York:20260316T090000", "DTEND:20260316T140000Z"))).toEqual([["03-16 14:00", 60]]);
  });
  it("gives every flight of a series the length of the first", () => {
    // 10:00 in Berlin to 13:00 in New York, which is 18:00 in Greenwich.
    expect(spans(...event("DTSTART;TZID=Europe/Berlin:20260303T100000", "DTEND;TZID=America/New_York:20260303T130000", "RRULE:FREQ=WEEKLY;COUNT=5"))).toEqual(["03-03", "03-10", "03-17", "03-24", "03-31"].map((day) => [`${day} 10:00`, 540]));
  });
  it("measures a flight between two zones by the clock of one place", () => {
    const [flight] = read(...event("SUMMARY:Flight", "DTSTART;TZID=Europe/Paris:20260316T100000", "DTEND;TZID=America/New_York:20260316T130000")).meetings;
    expect(flight.start).toBe(local("2026-03-16T09:00"));
    expect(flight.end - flight.start).toBe(8 * 60);
  });
});

// On 29 March 2026 the clocks go from 2:00 to 3:00, on 25 October from 3:00 back to 2:00.
describe("nights on which the clocks change", () => {
  const night = (from: string, until: string, ...more: string[]) => spans(...event(`DTSTART${from}`, `DTEND${until}`, ...more));
  it("in spring", () => {
    expect(night(":20260329T003000Z", ":20260329T013000Z")).toEqual([["03-29 01:30", 60]]);
    expect(night(":20260329T021500", ":20260329T024500").map(([, length]) => length)).toEqual([30]);
    for (const zone of ["", ";TZID=Europe/Berlin"]) expect(night(`${zone}:20260329T023000`, `${zone}:20260329T031500`)).toEqual([["03-29 03:30", 45]]);
    expect(night(":20260328T220000", ":20260329T060000")).toEqual([["03-28 22:00", 7 * 60]]);
    expect(night(":20260328T023000", ":20260328T033000", "RRULE:FREQ=DAILY;COUNT=3")).toEqual([["03-28 02:30", 60], ["03-29 03:30", 60], ["03-30 02:30", 60]]);
  });
  it("in autumn", () => {
    expect(night(":20261025T003000Z", ":20261025T013000Z")).toEqual([["10-25 02:30", 60]]);
    expect(night(":20261025T001500Z", ":20261025T010000Z")).toEqual([["10-25 02:15", 45]]);
    expect(night(":20261024T230000Z", ":20261025T020000Z")).toEqual([["10-25 01:00", 180]]);
  });
  it("leaves whole days whole", () => {
    expect(inBerlin(...event("DTSTART;VALUE=DATE:20260328", "DTEND;VALUE=DATE:20260331", "TRANSP:OPAQUE")).daysOff.map((day) => show(day * 1440).slice(0, 5))).toEqual(["03-28", "03-29", "03-30"]);
  });
});

describe("what counts", () => {
  const review = ["DTSTART:20260316T090000", "DTEND:20260316T100000"];
  const guests = (...states: string[]) => states.map((state, index) => `ATTENDEE;PARTSTAT=${state}:mailto:p${index}@example.com`);
  it("does not count people who said no", () => {
    const people = (...lines: string[]) => read(...event(...review, ...lines)).meetings[0].people;
    expect(people("ORGANIZER:mailto:p0@example.com", ...guests("ACCEPTED", "ACCEPTED", "ACCEPTED", "DECLINED", "DECLINED"))).toBe(3);
    expect(people("ORGANIZER:mailto:p1@example.com", ...guests("ACCEPTED", "DECLINED", "TENTATIVE"))).toBe(2);
  });
  it("takes entries from midnight to midnight as days off", () => {
    const off = (...lines: string[]) => inBerlin(...event(...lines)).daysOff.map((day) => show(day * 1440).slice(0, 5));
    expect(off("DTSTART:20260317T000000", "DTEND:20260320T000000")).toEqual(["03-17", "03-18", "03-19"]);
    expect(off("DTSTART:20260317T000000", "DTEND:20260317T235900")).toEqual(["03-17"]);
    // Midnight in Berlin, written on the clock of Greenwich.
    expect(off("DTSTART:20260316T230000Z", "DTEND:20260318T230000Z")).toEqual(["03-17", "03-18"]);
    expect(read(...event("DTSTART:20260317T000000", "DTEND:20260317T010000")).daysOff).toEqual([]);
  });
  it("opens a calendar that holds nothing but days off", () => {
    const { meetings, daysOff } = read(...event("SUMMARY:Easter", "DTSTART;VALUE=DATE:20260403", "DTEND;VALUE=DATE:20260407", "TRANSP:OPAQUE"));
    expect([meetings.length, daysOff.length]).toEqual([0, 4]);
  });
  it("reads lengths instead of ends", () => {
    expect(spans(...event("DTSTART:20260316T090000", "DURATION:PT45M"), ...event("DTSTART:20260317T090000", "DURATION:P1DT2H"))).toEqual([["03-16 09:00", 45], ["03-17 09:00", 26 * 60]]);
  });
  it("leaves a series out that repeats all day long, and names it", () => {
    const { meetings, endless, skipped } = read(...event("SUMMARY:Review", ...review), ...event("SUMMARY:Pill", "DTSTART:20180101T000000", "DTEND:20180101T000500", "RRULE:FREQ=MINUTELY;INTERVAL=15"));
    expect(meetings.map(({ title }) => title)).toEqual(["Review"]);
    expect([endless, skipped]).toEqual([["Pill"], 1]);
  });
  it("follows a series with a wrong year from 1970 on", () => {
    const { meetings } = read(...event("DTSTART:02020316T090000", "DTEND:02020316T100000", "RRULE:FREQ=WEEKLY"));
    // Every Tuesday from 6 January 1970 to 28 December 2027.
    expect(meetings).toHaveLength(3026);
    expect(meetings[0].start).toBe(minutes("1970-01-06T09:00"));
  });
  it("keeps a single meeting in a later year", () => {
    expect(starts(...event("DTSTART:20310316T090000", "DTEND:20310316T100000"))).toEqual([minutes("2031-03-16T09:00")]);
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
  it("says what it is instead", () => {
    const told = (raw: string) => {
      try {
        readCalendar(raw, 2027);
      } catch (error) {
        return (error as Error).message;
      }
    };
    expect(told("")).toBe(messages.nothing);
    expect(told("<!DOCTYPE html><html>Sign in</html>")).toBe(messages.page);
    expect(told("Subject,Start Date\nA,2026-01-01")).toBe(messages.table);
    expect(told("Shopping list: milk, bread")).toBe(messages.other);
    expect(told(wrap())).toBe(messages.empty);
    expect(told("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:Half")).toBe(messages.cut);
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
