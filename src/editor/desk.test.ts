import { describe, expect, it } from "vitest";
import { asItIs, type Calendar } from "../time/calendar";
import { DAY, dayOf } from "../time/clock";
import { isDesk, isSample, openingPeriod, readAddress, sampleDesk, sampleWith, withCalendars, withChange } from "./desk";

const monday = dayOf(2026, 2, 16);
const own = (days: number[], id = "mine"): Calendar => ({ id, name: "Mine", on: true, daysOff: [], skipped: 0, meetings: days.map((day) => ({ title: "Call", start: day * DAY + 600, end: day * DAY + 660 })) });

describe("the desk", () => {
  it("replaces the sample with the first calendar of the visitor, and adds the next one", () => {
    const first = withCalendars(withChange(sampleDesk(), "client call", "out"), [own([monday])]);
    expect(first.calendars).toHaveLength(1);
    expect(first.groups).toEqual([]);
    expect(first.whatIf).toBe(asItIs);
    expect(isSample(first)).toBe(false);
    expect(withCalendars(first, [own([monday], "second")]).calendars).toHaveLength(2);
  });
  it("sets and takes back a change without touching the old desk", () => {
    const desk = sampleDesk();
    const changed = withChange(desk, "client call", "half");
    expect([desk.whatIf.changes.size, changed.whatIf.changes.get("client call")]).toEqual([0, "half"]);
    expect(withChange(changed, "client call", null).whatIf.changes.size).toBe(0);
  });
  it("opens a calendar where something happens", () => {
    expect(openingPeriod([own([monday, monday + 2])], "week", monday + 1).day).toBe(monday + 1);
    expect(openingPeriod([own([monday])], "week", monday + 30).day).toBe(monday);
    expect(openingPeriod([own([monday])], "week", monday - 30).day).toBe(monday);
    expect(openingPeriod([own([])], "week", monday).day).toBe(monday);
  });
  it("takes over the week and the changes from the home page", () => {
    expect(readAddress("#day=2026-03-16&out=daily%20stand-up&out=Client%20call")).toEqual({ day: monday, out: ["daily stand-up", "client call"] });
    expect(readAddress("#content")).toBeUndefined();
    expect(readAddress("#day=never")).toEqual({ day: undefined, out: [] });
    expect(sampleWith(["client call"]).whatIf.changes.get("client call")).toBe("out");
  });
  it("tells a desk from something else", () => {
    expect(isDesk(sampleDesk())).toBe(true);
    expect(isDesk({ ...sampleDesk(), heads: {} })).toBe(false);
    expect(isDesk(null)).toBe(false);
  });
});
