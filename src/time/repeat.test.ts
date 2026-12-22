import { describe, expect, it } from "vitest";
import { DAY, dayOf } from "./clock";
import { datesOf, type Recur, TooOften } from "./repeat";

const minutes = (iso: string) => Date.parse(`${iso}:00Z`) / 60_000;
/** Dates as "1997-09-02", or with the time where it matters. */
const list = (start: string, recur: Recur, until = "2030-12-31T23:59", length = 10) => [...datesOf(recur, minutes(start), minutes(until))].map((at) => new Date(at * 60_000).toISOString().slice(0, length));

// The examples of RFC 5545, section 3.8.5.3, with the dates that stand there.
describe("the examples of the standard", () => {
  it("every other week on Monday, Wednesday and Friday", () => {
    expect(list("1997-09-01T09:00", { freq: "WEEKLY", interval: 2, wkst: 1, byday: ["MO", "WE", "FR"] }, "1997-10-20T00:00")).toEqual(["1997-09-01", "1997-09-03", "1997-09-05", "1997-09-15", "1997-09-17", "1997-09-19", "1997-09-29", "1997-10-01", "1997-10-03", "1997-10-13", "1997-10-15", "1997-10-17"]);
  });
  it("two weeks that depend on the day a week begins with", () => {
    const rule = { freq: "WEEKLY", interval: 2, count: 4, byday: ["TU", "SU"] };
    expect(list("1997-08-05T09:00", { ...rule, wkst: 2 })).toEqual(["1997-08-05", "1997-08-10", "1997-08-19", "1997-08-24"]);
    expect(list("1997-08-05T09:00", { ...rule, wkst: 1 })).toEqual(["1997-08-05", "1997-08-17", "1997-08-19", "1997-08-31"]);
  });
  it("the first and last Sunday of every other month", () => {
    expect(list("1997-09-07T09:00", { freq: "MONTHLY", interval: 2, count: 10, byday: ["1SU", "-1SU"] })).toEqual(["1997-09-07", "1997-09-28", "1997-11-02", "1997-11-30", "1998-01-04", "1998-01-25", "1998-03-01", "1998-03-29", "1998-05-03", "1998-05-31"]);
  });
  it("the third day before the end of a month", () => {
    expect(list("1997-09-28T09:00", { freq: "MONTHLY", bymonthday: -3, count: 6 })).toEqual(["1997-09-28", "1997-10-29", "1997-11-28", "1997-12-29", "1998-01-29", "1998-02-26"]);
  });
  it("the 1st, 100th and 200th day of every third year", () => {
    expect(list("1997-01-01T09:00", { freq: "YEARLY", interval: 3, count: 10, byyearday: [1, 100, 200] })).toEqual(["1997-01-01", "1997-04-10", "1997-07-19", "2000-01-01", "2000-04-09", "2000-07-18", "2003-01-01", "2003-04-10", "2003-07-19", "2006-01-01"]);
  });
  it("the 20th Monday of a year, and the Monday of week 20", () => {
    expect(list("1997-05-19T09:00", { freq: "YEARLY", byday: "20MO", count: 3 })).toEqual(["1997-05-19", "1998-05-18", "1999-05-17"]);
    expect(list("1997-05-12T09:00", { freq: "YEARLY", byweekno: 20, byday: "MO", count: 3 })).toEqual(["1997-05-12", "1998-05-11", "1999-05-17"]);
  });
  it("every Friday the 13th, and election day", () => {
    expect(list("1998-02-13T09:00", { freq: "MONTHLY", byday: "FR", bymonthday: 13, count: 5 })).toEqual(["1998-02-13", "1998-03-13", "1998-11-13", "1999-08-13", "2000-10-13"]);
    expect(list("1996-11-05T09:00", { freq: "YEARLY", interval: 4, bymonth: 11, byday: "TU", bymonthday: [2, 3, 4, 5, 6, 7, 8], count: 3 })).toEqual(["1996-11-05", "2000-11-07", "2004-11-02"]);
  });
  it("the third working day of its kind, and the last but one", () => {
    expect(list("1997-09-04T09:00", { freq: "MONTHLY", count: 3, byday: ["TU", "WE", "TH"], bysetpos: 3 })).toEqual(["1997-09-04", "1997-10-07", "1997-11-06"]);
    expect(list("1997-09-29T09:00", { freq: "MONTHLY", count: 4, byday: ["MO", "TU", "WE", "TH", "FR"], bysetpos: -2 })).toEqual(["1997-09-29", "1997-10-30", "1997-11-27", "1997-12-30"]);
  });
  it("every three hours, and every twenty minutes of a working day", () => {
    expect(list("1997-09-02T09:00", { freq: "HOURLY", interval: 3 }, "1997-09-02T17:00", 16)).toEqual(["1997-09-02T09:00", "1997-09-02T12:00", "1997-09-02T15:00"]);
    const daily = list("1997-09-02T09:00", { freq: "DAILY", byhour: [9, 10, 11, 12, 13, 14, 15, 16], byminute: [0, 20, 40] }, "1997-09-03T23:59", 16);
    expect(daily).toHaveLength(48);
    expect(list("1997-09-02T09:00", { freq: "MINUTELY", interval: 20, byhour: [9, 10, 11, 12, 13, 14, 15, 16] }, "1997-09-03T23:59", 16)).toEqual(daily);
  });
});

describe("rules that others stumble over", () => {
  it("has a 29 February in leap years only, and a 31st in long months only", () => {
    expect(list("2024-02-29T09:00", { freq: "YEARLY" }, "2028-12-31T23:59")).toEqual(["2024-02-29", "2028-02-29"]);
    expect(list("2026-01-31T15:00", { freq: "MONTHLY", count: 4 })).toEqual(["2026-01-31", "2026-03-31", "2026-05-31", "2026-07-31"]);
  });
  it("takes a count of nothing as once", () => {
    expect(list("2026-03-17T09:00", { freq: "DAILY", count: 0 })).toEqual(["2026-03-17"]);
  });
  it("comes to an end when no date ever fits", () => {
    expect(list("2026-03-16T09:00", { freq: "YEARLY", bymonth: 2, bymonthday: 30 })).toEqual([]);
    expect(list("2026-03-16T09:00", { freq: "DAILY", bymonth: 2, bymonthday: 30 })).toEqual([]);
  });
  it("begins in 1970 at the earliest, in step with its first date", () => {
    // 0202-03-16 was a Tuesday, 1 January 1970 a Thursday.
    expect(list("0202-03-16T09:00", { freq: "WEEKLY" }, "1970-01-20T00:00").filter((date) => date >= "1970")).toEqual(["1970-01-06", "1970-01-13"]);
    expect([...datesOf({ freq: "MINUTELY", interval: 15 }, dayOf(202, 0, 1) * DAY, 60)]).toEqual([0, 15, 30, 45, 60]);
  });
  it("refuses to count seconds", () => {
    expect(() => [...datesOf({ freq: "SECONDLY" }, 0, DAY)]).toThrow(TooOften);
  });
});
