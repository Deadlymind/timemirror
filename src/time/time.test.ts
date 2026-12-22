import { describe, expect, it } from "vitest";
import { analyse, habitsOf, seriesOf, totalsOf } from "./analyse";
import { asItIs, type Calendar, type Change, endAfter, gather, type Meeting, type Settings, standard, type WhatIf, windowsOf, yearsOf } from "./calendar";
import { DAY, dayFrom, dayOf, isoDate, rangeOf, step, weekdayOf, weekdaysFrom, weekOf, weekStartOf } from "./clock";
import { cell, daysTable, groupsTable } from "./csv";
import { type Group, overBudget, plain, sharesOf, sorter, suggest } from "./groups";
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
const clock = (text: string) => {
  const [hour, minute] = text.split(":").map(Number);
  return hour * 60 + minute;
};

describe("clock", () => {
  it("counts weeks as ISO 8601 does", () => {
    expect(weekdayOf(dayOf(2026, 2, 16))).toBe(0);
    expect(weekOf(dayOf(2026, 0, 1))).toBe(1);
    expect(weekOf(dayOf(2027, 0, 1))).toBe(53);
    expect(weekOf(dayOf(2024, 11, 30))).toBe(1);
    expect(weekStartOf(dayOf(2026, 0, 1))).toBe(dayOf(2025, 11, 29));
  });
  it("lets a week begin on Sunday or Saturday", () => {
    const [sunday, saturday] = [6, 5];
    const day = dayOf(2026, 2, 22);
    expect(rangeOf({ kind: "week", day })).toEqual([dayOf(2026, 2, 16), dayOf(2026, 2, 23)]);
    expect(rangeOf({ kind: "week", day }, sunday)).toEqual([day, dayOf(2026, 2, 29)]);
    expect(rangeOf({ kind: "week", day }, saturday)).toEqual([dayOf(2026, 2, 21), dayOf(2026, 2, 28)]);
    // The number is that of the Thursday in it: the 26th of March lies in week 13.
    expect([weekOf(day), weekOf(day, sunday), weekOf(day, saturday)]).toEqual([12, 13, 13]);
    expect([weekdaysFrom(0), weekdaysFrom(sunday), weekdaysFrom(saturday)]).toEqual([[0, 1, 2, 3, 4, 5, 6], [6, 0, 1, 2, 3, 4, 5], [5, 6, 0, 1, 2, 3, 4]]);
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
    expect(found).toEqual({ busy: 90, overlap: 0, outside: 0, pieces: [[540, 600], [720, 1020]], crumbs: [[660, 690]], whole: 360, longest: 300 });
  });
  it("says how many blocks still fit between meetings", () => {
    const free: [number, number][] = [[540, 630], [660, 900], [960, 990]];
    expect([60, 90, 120].map((size) => blocksIn(free, size))).toEqual([5, 3, 2]);
  });
  it("takes the break out of the working hours, wherever it lies", () => {
    const left = (from: string, until: string, pause: [string, string] | null) => windowsOf({ from: clock(from), until: clock(until), pause: pause && [clock(pause[0]), clock(pause[1])] }).map((span) => span.map((minute) => minute / 60));
    expect(left("9:00", "17:00", ["12:00", "13:00"])).toEqual([[9, 12], [13, 17]]);
    expect(left("12:00", "18:00", ["12:00", "13:00"])).toEqual([[13, 18]]);
    expect(left("9:00", "17:00", ["9:00", "10:00"])).toEqual([[10, 17]]);
    expect(left("9:00", "17:00", ["8:30", "9:30"])).toEqual([[9.5, 17]]);
    expect(left("9:00", "17:00", ["16:30", "17:00"])).toEqual([[9, 16.5]]);
    expect(left("9:00", "17:00", ["16:00", "17:30"])).toEqual([[9, 16]]);
    expect(left("9:00", "17:00", ["18:00", "19:00"])).toEqual([[9, 17]]);
    expect(left("9:00", "17:00", null)).toEqual([[9, 17]]);
  });
  it("never lets a free stretch run through the break", () => {
    const pause = windowsOf({ ...standard, pause: [720, 780] });
    expect(measure([], pause, 200)).toMatchObject({ whole: 240, longest: 240, crumbs: [[540, 720]] });
  });
});

describe("days", () => {
  it("counts time that overlaps once and cuts it to the working hours", () => {
    const { totals } = look([calendar([meeting("A", monday, 8, 10), meeting("B", monday, 9.5, 11), meeting("C", monday, 16.5, 18)])]);
    expect(totals).toMatchObject({ capacity: 5 * 480, now: { meetings: 3, busy: 150, overlap: 30, outside: 120 } });
  });
  it("counts time that is shared once, inside and outside the working hours", () => {
    // From 9:00 to 11:00 is taken. 10:00 to 10:30 and 10:15 to 10:45 are booked again. Free are 11:00 to 17:00 and four whole days.
    const inside = look([calendar([meeting("A", monday, 9, 10.5), meeting("B", monday, 10, 11), meeting("C", monday, 10.25, 10.75)])]).totals.now;
    expect(inside).toMatchObject({ busy: 120, overlap: 60, outside: 0, whole: 38 * 60 });
    const evening = look([calendar([meeting("A", monday, 18, 19), meeting("B", monday, 18, 19)])]).totals.now;
    expect(evening).toMatchObject({ busy: 0, overlap: 0, outside: 60 });
    // The same meeting in two calendars, one of them with an older end.
    const twice = look([calendar([meeting("A", monday, 9, 10)]), calendar([meeting("A", monday, 9, 10.5)], { id: "two" })]).totals.now;
    expect(twice).toMatchObject({ busy: 90, overlap: 60 });
  });
  it("counts a meeting that stands in two calendars once, and none of a calendar that is off", () => {
    const one = meeting("Planning", monday, 9, 10);
    expect(look([calendar([one]), calendar([{ ...one }], { id: "two" })]).totals.now.meetings).toBe(1);
    expect(look([calendar([one], { on: false })]).totals.now.busy).toBe(0);
  });
  it("takes days off out of the working time", () => {
    const holiday = calendar([meeting("A", monday, 9, 10)], { daysOff: [monday + 1] });
    expect(look([holiday]).totals).toMatchObject({ workdays: 4, daysOff: 1, capacity: 4 * 480 });
    expect(look([holiday], { leaveOut: false }).totals).toMatchObject({ workdays: 5, capacity: 5 * 480 });
  });
  it("adds up what lies on free weekdays, apart from the time before and after work", () => {
    const { totals, series } = look([calendar([meeting("Fair", monday + 5, 10, 16), meeting("A", monday, 9, 10)])]);
    expect(totals.now).toMatchObject({ meetings: 2, busy: 60, outside: 0, free: 360 });
    expect(series.find(({ title }) => title === "Fair")?.now).toMatchObject({ times: 1, minutes: 360, breaks: 0 });
    // Two hours of this night are on Friday and two on Saturday, and it is one meeting.
    const night = look([calendar([{ title: "Night", start: at(monday + 4, 22), end: at(monday + 5, 2) }])]);
    expect(night.totals.now).toMatchObject({ meetings: 1, outside: 120, free: 120 });
    expect(night.series[0].now).toMatchObject({ times: 1, minutes: 240 });
  });
  it("leaves out what lies on a day off, and says how much that is", () => {
    const meetings = [meeting("Stand-up", monday, 9, 10), meeting("Stand-up", monday + 1, 9, 10), meeting("Fair", monday + 5, 10, 16)];
    const { totals, series } = look([calendar(meetings, { daysOff: [monday + 1, monday + 5] })]);
    expect(totals).toMatchObject({ daysOff: 1, missed: 2, now: { meetings: 1, busy: 60, free: 0 } });
    expect(series.map(({ title, now }) => [title, now.times])).toEqual([["Stand-up", 1]]);
    expect(look([calendar(meetings, { daysOff: [monday + 1, monday + 5] })], { leaveOut: false }).totals).toMatchObject({ missed: 0, now: { meetings: 3, busy: 120, free: 360 } });
  });
  it("splits a meeting over midnight, and knows the years it touches", () => {
    const party = { title: "Party", start: at(dayOf(2025, 11, 31), 23), end: at(dayOf(2026, 0, 1), 1) };
    const { days } = look([calendar([party])], { from: 0, until: DAY }, asItIs, rangeOf({ kind: "year", day: monday }));
    expect(days[0].now.busy).toBe(60);
    expect(yearsOf([calendar([party])])).toEqual([2026, 2025]);
    expect(yearsOf([calendar([{ ...party, end: at(dayOf(2026, 0, 1), 0) }])])).toEqual([2025]);
    expect(yearsOf([calendar([], { daysOff: [dayOf(2024, 11, 31), monday] })])).toEqual([2026, 2024]);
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
    expect(series.find(({ title }) => title === "Stand-up")?.now.breaks).toBe(60);
    expect(series.find(({ title }) => title === "Follow-up")?.now.breaks).toBe(60);
  });
  it("asks again once another meeting is gone", () => {
    // Without the first one, 9:00 to 11:30 is one piece already. The second one alone then breaks up its own half hour.
    const { series } = look([calendar([meeting("Stand-up", monday, 10.5, 11), meeting("Follow-up", monday, 11.5, 12)])], {}, only({ "stand-up": "out" }));
    expect(series.map(({ after }) => [after.times, after.minutes, after.breaks])).toEqual([[0, 0, 0], [1, 30, 30]]);
  });
  it("counts people and their hours", () => {
    const { series } = look([calendar([meeting("Demo", monday, 9, 10, { people: 4 }), meeting("demo ", monday + 1, 9, 10, { people: 6 })])]);
    expect(series).toHaveLength(1);
    expect(series[0]).toMatchObject({ people: 5, now: { times: 2, minutes: 120, personMinutes: 600 } });
  });
  it("lets the visitor know better than the file", () => {
    const { days, settings } = look([calendar([meeting("Demo", monday, 9, 10, { people: 4 }), meeting("Demo", monday + 1, 9, 10, { people: 6 })])], {}, only({ demo: "half" }));
    expect(seriesOf(days, settings, new Map([["demo", 12]]))[0]).toMatchObject({ people: 12, now: { personMinutes: 1440 }, after: { personMinutes: 720 } });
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
    expect(totals.after.whole - totals.now.whole).toBe(series.find(({ key }) => key === "daily stand-up")?.now.breaks);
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
    expect(shares.map(({ now }) => [now.minutes, now.meetings])).toEqual([[90, 2], [60, 1]]);
  });
  it("holds a week, a month or a year against the budget, and never a single day", () => {
    const group: Group = { id: "a", name: "A", rules: [], budget: 120 };
    const part = (minutes: number) => ({ minutes, meetings: 1, hours: [], days: new Map() });
    expect(overBudget(group, part(150), 7)).toBe(30);
    // 31 days are 4.43 weeks: 150 minutes in each of them come to 664.
    expect(overBudget(group, part(664), 31)).toBe(30);
    expect(overBudget(group, part(150), 1)).toBeUndefined();
    expect(overBudget({ ...group, budget: 0 }, part(150), 7)).toBeUndefined();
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
    expect(lines[1]).toBe("2026-01-05,1,60,45,15,420,435,1,0,0");
    expect(lines.join()).not.toContain("Secret");
  });
  it("counts a meeting past midnight once, and gives a free day with meetings a line of its own", () => {
    // Two calls from 23:00 to 1:00, the review counted four of them. The fair is on a Saturday.
    const call = (day: number) => ({ title: "Call", start: at(day, 23), end: at(day + 1, 1) });
    const { days } = look([calendar([call(monday), call(monday + 2), meeting("Fair", monday + 5, 10, 14)])], {}, only({ fair: "out" }));
    const shares = sharesOf(days, ({ key }) => (key === "call" ? 0 : -1), 1);
    const month = groupsTable(shares, () => "Calls", "month", "", english).slice(1).trim().split("\r\n");
    expect(month).toEqual(["Group,Date,Hours,Minutes,Event count", "Calls,2026-01,4,240,2"]);
    const lines = daysTable(days, english).slice(1).trim().split("\r\n").slice(1);
    expect(lines).toEqual([
      "2026-01-05,1,0,0,0,480,480,1,60,60",
      "2026-01-06,0,0,0,0,480,480,0,60,60",
      "2026-01-07,1,0,0,0,480,480,1,60,60",
      "2026-01-08,0,0,0,0,480,480,0,60,60",
      "2026-01-09,0,0,0,0,480,480,0,0,0",
      "2026-01-10,1,0,0,0,0,0,0,240,0",
    ]);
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
