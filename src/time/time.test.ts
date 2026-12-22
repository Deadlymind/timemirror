import { describe, expect, it } from "vitest";
import { analyse, habitsOf, seriesOf, totalsOf, weeksOf } from "./analyse";
import { asItIs, type Calendar, type Change, endAfter, gather, type Meeting, type Settings, standard, type WhatIf, windowsOf, yearsOf } from "./calendar";
import { DAY, dayFrom, dayOf, isoDate, mondayOf, rangeOf, step, weekdayOf, weekOf } from "./clock";
import { cell, daysTable, groupsTable } from "./csv";
import { type Group, plain, sharesOf, sorter, suggest } from "./groups";
import { blocksIn, join, measure, without } from "./pieces";
import { sampleCalendars, sampleDay, sampleGroups } from "./sample";

const monday = dayOf(2026, 0, 5);
const at = (day: number, hour: number, minute = 0) => day * DAY + hour * 60 + minute;
const meeting = (title: string, day: number, from: number, until: number, more: Partial<Meeting> = {}): Meeting => ({ title, start: at(day, 0) + from * 60, end: at(day, 0) + until * 60, ...more });
const calendar = (meetings: Meeting[], more: Partial<Calendar> = {}): Calendar => ({ id: "one", name: "One", on: true, meetings, daysOff: [], skipped: 0, ...more });
const look = (calendars: Calendar[], settings: Partial<Settings> = {}, whatIf: WhatIf = asItIs, range = rangeOf({ kind: "week", day: monday })) => {
  const all = { ...standard, ...settings };
  const { placed, daysOff } = gather(calendars);
  const days = analyse(placed, range, all, whatIf, daysOff);
  return { days, totals: totalsOf(days, all), series: seriesOf(days, all), settings: all };
};
const only = (changes: Record<string, Change>, cut = 0): WhatIf => ({ cut, changes: new Map(Object.entries(changes)) });
const english = (key: string) => key;

describe("clock", () => {
  it("counts weeks as ISO 8601 does", () => {
    expect(weekdayOf(dayOf(2026, 2, 16))).toBe(0);
    expect(weekOf(dayOf(2026, 0, 1))).toBe(1);
    expect(weekOf(dayOf(2027, 0, 1))).toBe(53);
    expect(weekOf(dayOf(2024, 11, 30))).toBe(1);
    expect(mondayOf(dayOf(2026, 0, 1))).toBe(dayOf(2025, 11, 29));
  });
  it("reads only real dates", () => {
    expect(dayFrom("2026-03-16")).toBe(dayOf(2026, 2, 16));
    expect(dayFrom("2026-02-30")).toBeUndefined();
    expect(dayFrom("yesterday")).toBeUndefined();
  });
  it("keeps the last day of a long month inside a short one", () => {
    const february = step({ kind: "month", day: dayOf(2026, 0, 31) }, 1);
    expect(isoDate(february.day)).toBe("2026-02-28");
    expect(isoDate(step({ kind: "year", day: dayOf(2024, 1, 29) }, 1).day)).toBe("2025-02-28");
  });
});

describe("pieces", () => {
  it("joins what overlaps or touches", () => {
    expect(join([[60, 90], [0, 30], [20, 40], [40, 50], [70, 70]])).toEqual([[0, 50], [60, 90]]);
  });
  it("cuts one list out of another", () => {
    expect(without([[0, 100]], [[20, 30], [90, 120]])).toEqual([[0, 20], [30, 90]]);
    expect(without([[0, 10]], [[0, 10]])).toEqual([]);
  });
  it("splits free time into pieces and crumbs", () => {
    const found = measure([[600, 660], [690, 720]], [[540, 1020]], 60);
    expect(found).toEqual({ busy: 90, pieces: [[540, 600], [720, 1020]], crumbs: [[660, 690]], whole: 360, longest: 300 });
  });
  it("says how many blocks still fit between meetings", () => {
    const free: [number, number][] = [[540, 630], [660, 900], [960, 990]];
    expect([60, 90, 120].map((size) => blocksIn(free, size))).toEqual([5, 3, 2]);
  });
  it("never lets a free stretch run through the break", () => {
    const pause = windowsOf({ ...standard, pause: [720, 780] });
    expect(measure([], pause, 200)).toMatchObject({ whole: 240, longest: 240, crumbs: [[540, 720]] });
  });
});

describe("days", () => {
  it("counts time that overlaps once and cuts it to the working hours", () => {
    const { totals } = look([calendar([meeting("A", monday, 8, 10), meeting("B", monday, 9.5, 11), meeting("C", monday, 16.5, 18)])]);
    expect(totals).toMatchObject({ meetings: 3, overlap: 30, outside: 120, capacity: 5 * 480 });
    expect(totals.now.busy).toBe(150);
  });
  it("counts a meeting that stands in two calendars once, and none of a calendar that is off", () => {
    const one = meeting("Planning", monday, 9, 10);
    expect(look([calendar([one]), calendar([{ ...one }], { id: "two" })]).totals.meetings).toBe(1);
    expect(look([calendar([one], { on: false })]).totals.now.busy).toBe(0);
  });
  it("takes days off out of the working time", () => {
    const holiday = calendar([meeting("A", monday, 9, 10)], { daysOff: [monday + 1] });
    expect(look([holiday]).totals).toMatchObject({ workdays: 4, daysOff: 1, capacity: 4 * 480 });
    expect(look([holiday], { leaveOut: false }).totals).toMatchObject({ workdays: 5, capacity: 5 * 480 });
  });
  it("names meetings on free days, which are in none of the sums", () => {
    const { totals } = look([calendar([meeting("Fair", monday + 5, 10, 16), meeting("A", monday, 9, 10)])]);
    expect(totals).toMatchObject({ meetings: 1, elsewhere: 1, outside: 0 });
    expect(totals.now.busy).toBe(60);
    // A night that begins on a working day is counted there.
    const party = { title: "Party", start: at(monday + 4, 22), end: at(monday + 5, 2) };
    expect(look([calendar([party])]).totals).toMatchObject({ meetings: 1, elsewhere: 0, outside: 120 });
  });
  it("splits a meeting over midnight, and knows the years it touches", () => {
    const party = { title: "Party", start: at(dayOf(2025, 11, 31), 23), end: at(dayOf(2026, 0, 1), 1) };
    const { days } = look([calendar([party])], { from: 0, until: DAY }, asItIs, rangeOf({ kind: "year", day: monday }));
    expect(days[0].now.busy).toBe(60);
    expect(yearsOf([calendar([party])])).toEqual([2026, 2025]);
    expect(yearsOf([calendar([{ ...party, end: at(dayOf(2026, 0, 1), 0) }])])).toEqual([2025]);
  });
  it("adds weeks up", () => {
    const year = look([calendar([meeting("A", monday, 9, 10)])], {}, asItIs, rangeOf({ kind: "year", day: monday }));
    const weeks = weeksOf(year.days, year.settings);
    expect(weeks).toHaveLength(53);
    expect(weeks[1]).toMatchObject({ monday, capacity: 5 * 480 });
    expect(weeks[1].now.busy).toBe(60);
  });
  it("draws the typical week from working days alone", () => {
    const { days } = look([calendar([meeting("A", monday, 9, 10), meeting("A", monday + 7, 9, 10)])], {}, asItIs, [monday, monday + 28]);
    const [mondays] = habitsOf(days, [0]);
    expect(mondays.days).toBe(4);
    expect(mondays.taken[36]).toBeCloseTo(0.5);
    expect(mondays.taken[40]).toBe(0);
  });
});

describe("what a meeting breaks up", () => {
  it("counts its own time and the gaps it leaves too short", () => {
    // 9:00 to 10:30 is free, 11:00 to 11:30 is not enough, 11:30 to 12:00 is taken.
    const { series } = look([calendar([meeting("Stand-up", monday, 10.5, 11), meeting("Follow-up", monday, 11.5, 12)])]);
    expect(series.find(({ title }) => title === "Stand-up")?.breaks).toBe(60);
    expect(series.find(({ title }) => title === "Follow-up")?.breaks).toBe(60);
  });
  it("counts people and their hours", () => {
    const { series } = look([calendar([meeting("Demo", monday, 9, 10, { people: 4 }), meeting("demo ", monday + 1, 9, 10, { people: 6 })])]);
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ times: 2, minutes: 120, people: 5, personMinutes: 600 });
  });
});

describe("what if", () => {
  const twice = [calendar([meeting("Weekly", monday, 9, 10), meeting("Weekly", monday + 7, 9, 10), meeting("Daily", monday, 11, 11.5)])];
  const month = [monday, monday + 28] as const;
  it("ends every meeting earlier, but never below five minutes", () => {
    const { placed } = gather([calendar([meeting("Long", monday, 9, 10), { title: "Short", start: at(monday, 11), end: at(monday, 11, 10) }])]);
    expect(endAfter(placed[0], only({}, 15))).toBe(at(monday, 9, 45));
    expect(endAfter(placed[1], only({}, 15))).toBe(at(monday, 11, 5));
  });
  it("shortens overlapping meetings one by one", () => {
    const { totals } = look([calendar([meeting("A", monday, 9, 10), meeting("B", monday, 9, 10.5)])], {}, only({}, 15));
    expect([totals.now.busy, totals.after.busy]).toEqual([90, 75]);
  });
  it("halves, skips and takes out", () => {
    expect(look(twice, {}, only({ weekly: "half" }), month).totals.after.busy).toBe(90);
    expect(look(twice, {}, only({ weekly: "alternate" }), month).totals.after.busy).toBe(90);
    expect(look(twice, {}, only({ weekly: "out" }), month).totals.after.busy).toBe(30);
  });
  it("lets the change of one meeting win over the cut for all", () => {
    const { placed } = gather(twice);
    expect(endAfter(placed[0], only({ weekly: "half" }, 45))).toBe(at(monday, 9, 30));
    expect(endAfter(placed[0], only({ weekly: "out" }, 45))).toBeUndefined();
  });
  it("gives back exactly what a meeting breaks up when it goes", () => {
    const { totals } = look(sampleCalendars(), {}, only({ "daily stand-up": "out" }), rangeOf({ kind: "year", day: sampleDay }));
    const { series } = look(sampleCalendars(), {}, asItIs, rangeOf({ kind: "year", day: sampleDay }));
    expect(totals.after.whole - totals.now.whole).toBe(series.find(({ key }) => key === "daily stand-up")?.breaks);
  });
});

describe("groups", () => {
  const groups: Group[] = [
    { id: "a", name: "Clients", rules: [{ by: "title", text: "réunion" }, { by: "colour", text: "Red" }], budget: 60 },
    { id: "b", name: "Ida", rules: [{ by: "organiser", text: "ida" }, { by: "calendar", text: "One" }], budget: 0 },
  ];
  const meetings = [meeting("Reunion du lundi", monday, 9, 10, { organiser: "Ida" }), meeting("Call", monday, 11, 12, { colour: "red" }), meeting("Other", monday, 13, 14, { colour: "reddish" })];
  it("gives a meeting to the first group that fits, whatever the accents", () => {
    const { placed } = gather([calendar(meetings)]);
    const sort = sorter(groups, ["One"], ({ title }) => title);
    expect(placed.map(sort)).toEqual([0, 0, 1]);
    expect(placed.map(sorter(groups, ["Two"], ({ title }) => title))).toEqual([0, 0, -1]);
    expect(plain("Ärger ")).toBe("arger");
  });
  it("counts time that overlaps inside a group once", () => {
    const both = [calendar([meeting("Call A", monday, 9, 10), meeting("Call B", monday, 9.5, 10.5), meeting("Other", monday, 9, 10)])];
    const { days } = look(both);
    const shares = sharesOf(days, sorter([{ id: "c", name: "Calls", rules: [{ by: "title", text: "call" }], budget: 0 }], ["One"], ({ title }) => title), 1);
    expect(shares.map(({ minutes, meetings: count }) => [minutes, count])).toEqual([[90, 2], [60, 1]]);
  });
  it("suggests words of meetings that have no group", () => {
    const { series } = look(sampleCalendars(), {}, asItIs, rangeOf({ kind: "year", day: sampleDay }));
    const found = suggest(series, sorter(sampleGroups(), ["Work", "Private"], ({ title }) => title), ({ title }) => title);
    expect(found[0].word).toBe("rehearsal");
    expect(found.map(({ word }) => word)).toContain("Swim before work");
    expect(found.some(({ word }) => word === "before")).toBe(false);
  });
});

describe("tables", () => {
  it("keeps a spreadsheet from running a name as a formula", () => {
    expect(cell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(cell("a,b")).toBe('"a,b"');
    expect(cell(-3)).toBe("-3");
  });
  it("writes a line for each working day without titles", () => {
    const { days } = look([calendar([meeting("Secret project", monday, 9, 10)])], {}, only({}, 15));
    const lines = daysTable(days, english).slice(1).trim().split("\r\n");
    expect(lines).toHaveLength(6);
    expect(lines[1]).toBe("2026-01-05,1,60,45,15,420,435");
    expect(lines.join()).not.toContain("Secret");
  });
  it("adds the hours of a group up by day, month or in one line, with their price", () => {
    const { days } = look([calendar([meeting("Call", monday, 9, 10.25), meeting("Call", monday + 1, 9, 10)])]);
    const shares = sharesOf(days, () => 0, 1);
    const lines = (line: "day" | "month" | "all") => groupsTable(shares, () => "Calls", line, "Week 2", english, { rate: 80, currency: "EUR" }).slice(1).trim().split("\r\n").slice(1);
    expect(lines("day")).toEqual(["Calls,2026-01-05,1.25,75,1,100,EUR", "Calls,2026-01-06,1,60,1,80,EUR"]);
    expect(lines("month")).toEqual(["Calls,2026-01,2.25,135,2,180,EUR"]);
    expect(lines("all")).toEqual(["Calls,Week 2,2.25,135,2,180,EUR"]);
  });
});
