import { it, expect } from "vitest";
import { measure, meetingYears, report, stamp, csv } from "./report";
import { readCalendar } from "./import";
it("merges overlapping intervals and clips at working hours", () => {
  const s = measure(
    [
      [0, 570],
      [540, 690],
      [960, 1160],
    ],
    540,
    1020,
    90,
  );
  expect(s.busy).toBe(210);
  expect(s.longest).toBe(270);
  expect(s.free).toBe(270);
});
it("recalculates a day after shortening overlapping meetings", () => {
  const d = stamp(2025, 0, 6);
  const r = report(
    [
      { start: d + 570, end: d + 630, name: "Private" },
      { start: d + 600, end: d + 660, name: "Other" },
    ],
    {
      year: 2025,
      month: 0,
      from: 540,
      until: 1020,
      weekends: false,
      cut: 15,
      focus: 90,
      search: "",
    },
  );
  expect(r.overlap).toBe(30);
  expect(r.saved).toBe(15);
  expect(csv(r)).not.toContain("Private");
});
it("expands repeats and excludes cancelled dates", () => {
  const { meetings } = readCalendar(
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:1",
      "SUMMARY:Meeting",
      "DTSTART:20250102T090000",
      "DTEND:20250102T100000",
      "RRULE:FREQ=DAILY;COUNT=3",
      "EXDATE:20250103T090000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n"),
    2025,
  );
  expect(meetings).toHaveLength(2);
  expect(meetings[1].end - meetings[1].start).toBe(60);
});

const settings = {
  year: 2025, month: 0, from: 540, until: 1020,
  weekends: false, cut: 15, focus: 90, search: "",
};

it("keeps all month bars but scopes statistics and CSV to the selected month", () => {
  const jan = stamp(2025, 0, 6);
  const feb = stamp(2025, 1, 3);
  const events = [
    { name: "Jan sync", start: jan + 510, end: jan + 600 },
    { name: "Feb sync", start: feb + 540, end: feb + 660 },
    { name: "Other", start: feb + 600, end: feb + 690 },
  ];
  const selected = report(events, settings);
  expect(selected.buckets.slice(0, 3)).toEqual([60, 150, 0]);
  expect(selected.top).toEqual([["Jan sync", 1]]);
  expect(selected.count).toBe(1);
  expect(selected.busy).toBe(60);
  expect(selected.capacity).toBe(23 * 480);
  expect(selected.overlap).toBe(0);
  expect(csv(selected)).not.toContain("2025-02");
  const filtered = report(events, { ...settings, month: 2, search: " SYNC " });
  expect(filtered.buckets.slice(0, 3)).toEqual([60, 120, 0]);
  expect(filtered.busy).toBe(0);
  expect(filtered.top).toEqual([]);
});

it("makes a New Year's spill selectable and ignores an exclusive midnight end", () => {
  const jan = stamp(2025, 0, 1);
  const event = { name: "Overnight", start: jan - 30, end: jan + 60 };
  expect(meetingYears([event])).toEqual([2025, 2024]);
  expect(meetingYears([{ ...event, end: jan }])).toEqual([2024]);
  const data = report([event], { ...settings, from: 0 });
  expect(data.busy).toBe(60);
  expect(data.saved).toBe(15);
});

it("resolves a bare TZID on both sides of DST just like equivalent UTC dates", () => {
  const { meetings } = readCalendar([
    "BEGIN:VCALENDAR", "VERSION:2.0",
    "BEGIN:VEVENT", "UID:1", "SUMMARY:Series",
    "DTSTART;TZID=America/New_York:20250303T100000",
    "DTEND;TZID=America/New_York:20250303T110000",
    "RRULE:FREQ=WEEKLY;COUNT=2", "END:VEVENT",
    "BEGIN:VEVENT", "UID:2", "SUMMARY:UTC",
    "DTSTART:20250303T150000Z", "DTEND:20250303T160000Z", "END:VEVENT",
    "BEGIN:VEVENT", "UID:3", "SUMMARY:UTC",
    "DTSTART:20250310T140000Z", "DTEND:20250310T150000Z", "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n"), 2025);
  const times = (title: string) => meetings
    .filter((m) => m.name === title).map((m) => [m.start, m.end]);
  expect(meetings).toHaveLength(4);
  expect(times("Series")).toEqual(times("UTC"));
});

it("never echoes malformed private data in parser errors", () => {
  const open = () => readCalendar("BEGIN:VCALENDAR\r\nPrivate customer code\r\nEND:VCALENDAR", 2025);
  expect(open).toThrow(/calendar/i);
  expect(open).not.toThrow(/private customer/i);
});
