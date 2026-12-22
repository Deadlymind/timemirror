import { describe, expect, it } from "vitest";
import { analyse } from "../time/analyse";
import { asItIs, gather, standard } from "../time/calendar";
import { rangeOf } from "../time/clock";
import { sampleCalendars, sampleDay } from "../time/sample";
import { columns, loadOf, rays } from "./figure";
import { byHour, hoursShown, point, radius, ringOf, sweepOf } from "./geometry";
import { place } from "./names";

describe("the dial", () => {
  it("runs from horizon to horizon without a step back", () => {
    for (const settings of [standard, { from: 0, until: 1440 }, { from: 420, until: 1380 }, { from: 780, until: 840 }]) {
      const sweep = sweepOf(settings);
      let before = -1;
      for (let minute = 0; minute <= 1440; minute += 5) {
        const angle = sweep(minute);
        expect(angle).toBeGreaterThanOrEqual(before);
        expect(angle).toBeLessThanOrEqual(180);
        before = angle;
      }
      expect(sweep(0)).toBeGreaterThanOrEqual(0);
    }
  });
  it("gives an hour of work more room", () => {
    const sweep = sweepOf(standard);
    expect(sweep(660) - sweep(600)).toBeGreaterThan(sweep(480) - sweep(420));
    expect(hoursShown(standard)).toEqual([360, 1260]);
    expect(hoursShown({ from: 300, until: 1380 })).toEqual([240, 1440]);
  });
  it("puts the morning on the left and the mirror below", () => {
    expect(point(100, 0)).toBe("-100 0");
    expect(point(100, 90)).toBe("0 -100");
    expect(point(100, 90, "below")).toBe("0 100");
    expect(point(100, 180)).toBe("100 0");
  });
  it("cuts at full hours", () => {
    expect(byHour([570, 690])).toEqual([
      { hour: 9, span: [570, 600] },
      { hour: 10, span: [600, 660] },
      { hour: 11, span: [660, 690] },
    ]);
    expect(byHour([1410, 1440])).toEqual([{ hour: 23, span: [1410, 1440] }]);
    expect(byHour([60, 60])).toEqual([]);
  });
  it("fills the room with its rings, whether one is opened or not", () => {
    for (const open of [-1, 0, 3]) {
      const rings = [0, 1, 2, 3, 4].map((index) => ringOf(index, 5, open));
      expect(rings[0][1]).toBeCloseTo(radius.ringsEnd);
      expect(rings[4][0]).toBeCloseTo(radius.rings);
      for (let index = 1; index < 5; index += 1) expect(rings[index][1]).toBeCloseTo(rings[index - 1][0]);
    }
    expect(ringOf(0, 1, 0)).toEqual([radius.rings, radius.ringsEnd]);
  });
});

describe("names on the blocks", () => {
  const sweep = sweepOf(standard);
  const ring = ringOf(1, 5, 1);
  const on = (title: string, from: number, until: number) => place(title, [sweep(from), sweep(until)], ring, "roomy");
  it("runs along the ray when a meeting is short, and along the ring when it is long", () => {
    expect(on("Interview", 675, 720)).toMatchObject({ turned: true, lines: ["Interview"] });
    expect(on("Conference", 540, 780)).toMatchObject({ turned: false, lines: ["Conference"], size: 26 });
  });
  it("takes a smaller size before it cuts a word", () => {
    expect(on("Handle committee", 930, 1020)).toMatchObject({ lines: ["Handle", "committee"], size: 26 });
    expect(on("Daily stand-up", 630, 660)).toMatchObject({ lines: ["Daily stand-up"], size: 21 });
    expect(on("Quarterly planning of the umbrella range", 630, 660)?.lines[0]).toMatch(/^Quarterly.*…$/);
  });
  it("leaves a block empty that has no room at all", () => {
    expect(on("Daily stand-up", 630, 635)).toBeNull();
  });
});

describe("the year", () => {
  const { placed, daysOff } = gather(sampleCalendars());
  const days = analyse(placed, rangeOf({ kind: "year", day: sampleDay }), standard, asItIs, daysOff);
  const load = loadOf(days, "now");
  it("keeps the hours of each day", () => {
    expect(load.days).toHaveLength(365);
    const monday = load.days.find(({ day }) => day === sampleDay);
    expect(monday?.busy).toBe(210);
    expect(monday?.hours.reduce((sum, { minutes }) => sum + minutes, 0)).toBe(210);
    expect(monday?.hours.map(({ hour }) => hour)).toEqual([9, 10, 11, 13, 14, 16]);
  });
  it("draws a ray and a column for days with meetings, and none for a holiday", () => {
    const { colours, stubs } = rays(load);
    expect(colours.length).toBeGreaterThan(8);
    expect(stubs.split("M")).toHaveLength(1 + load.days.filter(({ works }) => works).length);
    expect(columns(load.days.slice(0, 1))).toEqual({ above: [], below: [] });
  });
});
