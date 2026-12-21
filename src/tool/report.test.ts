import { it, expect } from "vitest";
import { measure, report, stamp, csv } from "./report";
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
