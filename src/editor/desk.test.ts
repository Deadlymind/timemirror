import { describe, expect, it } from "vitest";
import { asItIs, type Calendar } from "../time/calendar";
import { DAY, dayOf } from "../time/clock";
import { isDesk, isSample, olderOf, openingPeriod, readAddress, sampleDesk, withCalendars, withChange, withOut, withSettings } from "./desk";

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
  it("prices nobody's hours with a figure made up for the sample", () => {
    const desk = sampleDesk();
    expect(desk.rate).toBe(45);
    const heads = new Map([["daily stand-up", 40]]);
    const mine = withCalendars({ ...desk, heads }, [own([monday])]);
    expect([mine.rate, mine.heads.size]).toEqual([0, 0]);
    // What the visitor has typed is a price, and so are the groups of the visitor.
    const group = { id: "own", name: "Calls", rules: [], budget: 0 };
    const set = withCalendars({ ...desk, rate: 80, groups: [...desk.groups, group] }, [own([monday])]);
    expect([set.rate, set.groups]).toEqual([80, [group]]);
    // A second calendar changes none of that.
    expect(withCalendars({ ...mine, rate: 45 }, [own([monday], "second")]).rate).toBe(45);
  });
  it("lets go of a break that would leave nothing of the working hours", () => {
    const desk = withSettings(sampleDesk(), { pause: [720, 780] });
    expect(withSettings(desk, { from: 600 }).settings.pause).toEqual([720, 780]);
    // 12:00 to 13:00 is nothing but the break.
    expect(withSettings(withSettings(desk, { from: 720 }), { until: 780 }).settings).toMatchObject({ from: 720, until: 780, pause: null });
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
  it("opens a calendar with nothing but holidays where they are", () => {
    // Easter Monday and Whit Monday of 2026, in no order.
    const [easter, whitsun] = [dayOf(2026, 3, 6), dayOf(2026, 4, 25)];
    const holidays: Calendar = { ...own([]), daysOff: [whitsun, easter] };
    expect(openingPeriod([holidays], "week", dayOf(2026, 11, 22)).day).toBe(whitsun);
    expect(openingPeriod([holidays], "week", dayOf(2026, 0, 5)).day).toBe(easter);
  });
  it("knows which week a Sunday belongs to", () => {
    // Nothing but a meeting on Monday 16 March, seen from the Sunday before.
    const sunday = monday - 1;
    expect(openingPeriod([own([monday])], "week", sunday, 6).day).toBe(sunday);
    expect(openingPeriod([own([monday])], "week", sunday, 0).day).toBe(monday);
    // The other way round: the meeting was in the week that ended yesterday.
    expect(openingPeriod([own([monday - 2])], "week", sunday, 6).day).toBe(monday - 2);
  });
  it("takes over the week and the changes from the home page", () => {
    expect(readAddress("#day=2026-03-16&out=daily%20stand-up&out=Client%20call")).toEqual({ day: monday, out: ["daily stand-up", "client call"] });
    expect(readAddress("#content")).toBeUndefined();
    expect(readAddress("#day=never")).toEqual({ day: undefined, out: [] });
    const desk = sampleDesk();
    const changed = withOut(desk, ["client call"]);
    expect([...changed.whatIf.changes]).toEqual([["client call", "out"]]);
    // Nothing new is not a step to undo.
    expect(withOut(desk, [])).toBe(desk);
    expect(withOut(changed, ["client call"])).toBe(changed);
  });
  it("lets a newer file take the place of the calendar with the same name, or keeps both", () => {
    const desk = withCalendars(sampleDesk(), [own([monday])]);
    const newer = own([monday, monday + 1], "newer");
    const older = olderOf(desk, [newer]);
    expect(older).toEqual(desk.calendars);
    expect(withCalendars(desk, [newer], older).calendars).toEqual([newer]);
    expect(olderOf(desk, [{ ...newer, name: "Other" }])).toEqual([]);
    expect(olderOf(sampleDesk(), [{ ...newer, name: "Work" }])).toEqual([]);
  });
  it("tells a desk from something else", () => {
    expect(isDesk(sampleDesk())).toBe(true);
    expect(isDesk({ ...sampleDesk(), heads: {} })).toBe(false);
    expect(isDesk(null)).toBe(false);
  });
});
