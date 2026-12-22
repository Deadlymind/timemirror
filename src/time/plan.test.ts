import { describe, expect, it } from "vitest";
import { analyse } from "./analyse";
import { type Calendar, type Change, gather, type Meeting, standard } from "./calendar";
import { DAY, dayOf, rangeOf } from "./clock";
import { groupsTable } from "./csv";
import { overBudget, sorter } from "./groups";
import { planOf } from "./plan";
import { sampleCalendars, sampleDay, sampleGroups } from "./sample";

/** Week 12 of 2026, from Monday 16 to Sunday 22 March, with a working day from 9 to 5. */
const week = rangeOf({ kind: "week", day: sampleDay });
const h = (hours: number, minutes = 0) => hours * 60 + minutes;

function look(calendars: readonly Calendar[], changes: Record<string, Change> = {}, groups = sampleGroups()) {
  const { placed, daysOff } = gather(calendars);
  const days = analyse(placed, week, standard, { cut: 0, changes: new Map(Object.entries(changes)) }, daysOff);
  const groupOf = sorter(groups, calendars.map(({ name }) => name), ({ title }) => title);
  return { days, ...planOf(days, { settings: standard, heads: new Map(), rate: 45, groupOf, groups: groups.length }) };
}

// Everything below was added up by hand from the list of meetings in sample.ts.
describe("the week of the sample, before and after the stand-ups are gone", () => {
  const plan = look(sampleCalendars(), { "daily stand-up": "out" });
  it("has 14 h 45 in meetings, and 12 h 15 without them", () => {
    expect(plan.totals.now).toMatchObject({ meetings: 23, busy: h(14, 45), outside: h(4, 30), whole: h(21), pieces: 12 });
    expect(plan.totals.after).toMatchObject({ meetings: 18, busy: h(12, 15), outside: h(4, 30), whole: h(25, 15), pieces: 12 });
    // 885 and 735 of 2,400 minutes.
    expect([plan.booked.now, plan.booked.after].map((share) => Math.round(share * 100))).toEqual([37, 31]);
  });
  it("adds the groups up to the same: what is in meetings, and what lies outside", () => {
    expect(plan.grouped).toEqual({ now: h(19, 15), after: h(16, 45) });
    for (const when of ["now", "after"] as const) expect(plan.grouped[when]).toBe(plan.totals[when].busy + plan.totals[when].outside);
    expect(plan.shares.map(({ now, after }) => [now.minutes, after.minutes])).toEqual([[180, 180], [435, 285], [240, 240], [300, 300]]);
  });
  it("brings the team from 2 h 15 above its budget to 15 minutes below it", () => {
    const team = sampleGroups()[1];
    expect(team.budget).toBe(h(5));
    expect(overBudget(team, plan.shares[1].now, 7)).toBe(h(2, 15));
    expect(overBudget(team, plan.shares[1].after, 7)).toBe(-15);
  });
  it("takes the price of the stand-ups out of the price of the week", () => {
    // 100.5 hours of everyone, and 22.5 of them in stand-ups: five times half an hour with nine people.
    expect(plan.cost).toEqual({ now: 4522.5, after: 3510 });
    expect(plan.series.find(({ key }) => key === "daily stand-up")).toMatchObject({ people: 9, now: { times: 5, minutes: 150, personMinutes: 1350, breaks: 255 }, after: { times: 0, minutes: 0, personMinutes: 0, breaks: 0 } });
  });
  it("writes the same hours into the table for the invoice", () => {
    const lines = groupsTable(plan.shares, (group) => sampleGroups()[group]?.name ?? "None", "all", "Week 12", (key) => key, { rate: 45, currency: "EUR" }).slice(1).trim().split("\r\n");
    expect(lines).toEqual([
      "Group,Date,Hours,Minutes,Event count,Amount for your hours,Currency",
      "Clients,Week 12,3,180,3,135,EUR",
      "Team,Week 12,4.75,285,7,213.75,EUR",
      "Reviews and committees,Week 12,4,240,3,180,EUR",
      "None,Week 12,5,300,5,225,EUR",
    ]);
  });
});

/** The week the reviewer wrote by hand. Its stand-up was moved on Wednesday, and called off on Tuesday and Thursday. */
const own = (): Calendar[] => {
  const put = (title: string, day: number, from: number, until: number, people?: number): Meeting => ({ title, start: (sampleDay + day) * DAY + from, end: (sampleDay + day) * DAY + until, people });
  const meetings = [
    put("Stand-up", 0, h(10), h(10, 15), 4),
    put("Stand-up", 2, h(15), h(15, 15), 4),
    put("Stand-up", 4, h(10), h(10, 15), 4),
    put("Planning", 0, h(13), h(15), 6),
    put("Overlap call", 0, h(14), h(16), 3),
    put("Late call", 1, h(16), h(18, 30), 2),
    put("Dinner", 1, h(18), h(19), 2),
    put("Night watch", 3, h(23), h(25)),
    put("Workshop", 5, h(10), h(14), 5),
  ];
  return [{ id: "own", name: "Own week", on: true, daysOff: [], skipped: 0, meetings }];
};

describe("a week with shared time, a night and a Saturday", () => {
  const plan = look(own(), {}, []);
  it("counts every minute once", () => {
    // Monday 0:15 and 3:00, Tuesday 1:00, Wednesday and Friday 0:15. Outside are 17:00 to 19:00 on Tuesday, and the night from Thursday to Friday.
    expect(plan.totals.now).toMatchObject({ meetings: 9, busy: h(4, 45), overlap: h(1), outside: h(4), free: h(4) });
    expect(plan.grouped.now).toBe(h(4, 45) + h(4) + h(4));
  });
  it("puts the Saturday into the table for the invoice, and the night into one line of events", () => {
    const table = (line: "day" | "all") => groupsTable(plan.shares, () => "All", line, "Week 12", (key) => key).slice(1).trim().split("\r\n").slice(1);
    expect(table("all")).toEqual(["All,Week 12,12.75,765,9"]);
    expect(table("day")).toEqual(["All,2026-03-16,3.25,195,3", "All,2026-03-17,3,180,2", "All,2026-03-18,0.25,15,1", "All,2026-03-19,1,60,1", "All,2026-03-20,1.25,75,1", "All,2026-03-21,4,240,1"]);
  });
  it("prices the Saturday too", () => {
    // Five people for four hours at 45 are 900. All together it is 50 hours.
    expect(plan.series.find(({ key }) => key === "workshop")?.now.personMinutes).toBe(h(20));
    expect(plan.cost.now).toBe(2250);
  });
});

describe("a period without any working time", () => {
  it("is not booked at all, rather than by no number", () => {
    const off = own().map((one) => ({ ...one, daysOff: [0, 1, 2, 3, 4].map((day) => sampleDay + day) }));
    const plan = look(off, {}, []);
    expect(plan.booked).toEqual({ now: 0, after: 0 });
    expect(plan.totals).toMatchObject({ capacity: 0, workdays: 0, daysOff: 5, missed: 8, now: { meetings: 1, free: h(4) } });
  });
  it("lies in the year it says", () => {
    expect(week).toEqual([dayOf(2026, 2, 16), dayOf(2026, 2, 23)]);
  });
});
