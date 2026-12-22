// Works out the shapes of the dial and of the year: plain path strings,
// collected by colour. The page and the saved report draw the same ones.
import type { Day, Habit } from "../time/analyse";
import { SLOT } from "../time/analyse";
import type { Span } from "../time/pieces";
import { block, byHour, curve, point, radius, type Side, type Sweep } from "./geometry";

/** Path strings by hour of the day. Empty ones are left out. */
export type Colours = { hour: number; d: string }[];

export class Paint {
  private readonly parts: string[][] = Array.from({ length: 24 }, () => []);
  add(hour: number, d: string) {
    this.parts[hour].push(d);
  }
  done(): Colours {
    return this.parts.flatMap((list, hour) => (list.length ? [{ hour, d: list.join("") }] : []));
  }
}

/** Space between two blocks that follow each other, in degrees. */
const GAP = 0.35;
const ringGap = 2;

/** A meeting on its ring: a solid block for every hour it touches. */
export function solid(span: Span, [inner, outer]: readonly [number, number], sweep: Sweep, side: Side = "above"): Colours {
  const parts = byHour(span);
  return parts.map(({ hour, span: [from, until] }, index) => {
    const a = sweep(from) + (index === 0 ? GAP : 0);
    const b = sweep(until) - (index === parts.length - 1 ? GAP : 0);
    return { hour, d: block(inner + ringGap, outer - ringGap, a, Math.max(b, a + 0.4), side) };
  });
}

/** Free time on its ring: a bundle of light lines for one piece, a single short line for a crumb. */
export function light(paint: Paint, span: Span, [inner, outer]: readonly [number, number], sweep: Sweep, lines: number) {
  const parts = byHour(span);
  const room = outer - inner - ringGap * 2;
  parts.forEach(({ hour, span: [from, until] }, index) => {
    const a = sweep(from) + (index === 0 ? GAP * 2 : 0);
    const b = sweep(until) - (index === parts.length - 1 ? GAP * 2 : 0);
    if (b <= a) return;
    for (let line = 0; line < lines; line += 1) paint.add(hour, curve(inner + ringGap + (room * (line + 0.5)) / lines, a, b, "below"));
  });
}

/** The 24 hours on the rim: wedges above, their reflection below. */
export function rim(sweep: Sweep): { above: Colours; below: Colours } {
  const above = new Paint();
  const below = new Paint();
  for (let hour = 0; hour < 24; hour += 1) {
    const [a, b] = [sweep(hour * 60), sweep(hour * 60 + 60)];
    above.add(hour, block(radius.rim, radius.rimEnd, a, b));
    for (const r of [4, 11, 18, 25, 32].map((step) => radius.rim + step)) below.add(hour, curve(r, a, b, "below"));
  }
  return { above: above.done(), below: below.done() };
}

/** How many lines fit into a ring of this width. */
export const linesFor = ([inner, outer]: readonly [number, number]): number => Math.max(2, Math.round((outer - inner) / 7.5));

export type Load = {
  /** The days of a year, from 1 January, with minutes per hour of the day. */
  days: { day: number; works: boolean; hours: { hour: number; minutes: number }[]; busy: number; pieces: readonly Span[]; whole: number }[];
};

/** Boils the days of a year down to what the ring of rays and the field show. */
export function loadOf(days: readonly Day[], side: "now" | "after" = "now"): Load {
  return {
    days: days.map((day) => {
      const minutes = new Map<number, number>();
      const taken = day.entries.flatMap((entry) => (entry[side] ? [entry[side] as Span] : [])).sort((a, b) => a[0] - b[0]);
      let at = 0;
      for (const [from, until] of taken) {
        for (const { hour, span } of byHour([Math.max(at, from), Math.max(at, until)])) minutes.set(hour, (minutes.get(hour) ?? 0) + span[1] - span[0]);
        at = Math.max(at, until);
      }
      const hours = [...minutes].sort((a, b) => a[0] - b[0]).map(([hour, amount]) => ({ hour, minutes: amount }));
      return { day: day.day, works: day.works, hours, busy: day[side].busy, pieces: day[side].pieces, whole: day[side].whole };
    }),
  };
}

/** The most minutes of meetings a ray can show. */
export const most = 420;

/** One ray for each day of the year, as long as its meetings. The year begins at the top and runs clockwise. */
export function rays({ days }: Load): { colours: Colours; stubs: string } {
  const paint = new Paint();
  const stubs: string[] = [];
  const room = radius.raysEnd - radius.rays;
  days.forEach(({ hours, works }, index) => {
    const angle = 90 + ((index + 0.5) / days.length) * 360;
    if (works) stubs.push(`M${point(radius.rays - 4, angle)}L${point(radius.rays - 1, angle)}`);
    let r: number = radius.rays;
    for (const { hour, minutes } of hours) {
      const next = Math.min(radius.raysEnd, r + (minutes / most) * room);
      if (next > r) paint.add(hour, `M${point(r, angle)}L${point(next, angle)}`);
      r = next;
    }
  });
  return { colours: paint.done(), stubs: stubs.join("") };
}

/** The typical week: how often a quarter of an hour is taken decides how much of the ring it fills. */
export function habitShapes(habit: Habit, ring: readonly [number, number], sweep: Sweep): { above: Colours; below: Colours } {
  const above = new Paint();
  const below = new Paint();
  const [inner, outer] = [ring[0] + ringGap, ring[1] - ringGap];
  habit.taken.forEach((share, slot) => {
    if (share <= 0) return;
    const from = slot * SLOT;
    above.add(Math.floor(from / 60), block(inner, inner + (outer - inner) * Math.min(1, share), sweep(from), sweep(from + SLOT)));
  });
  const lines = linesFor(ring);
  for (let line = 0; line < lines; line += 1) {
    const r = inner + ((outer - inner) * (line + 0.5)) / lines;
    let start = -1;
    // One line for every step of "how often": the ring fills up with light.
    for (let slot = 0; slot <= habit.free.length; slot += 1) {
      const on = slot < habit.free.length && habit.free[slot] > (line + 0.5) / lines;
      if (on && start < 0) start = slot;
      if (!on && start >= 0) {
        for (const { hour, span } of byHour([start * SLOT, slot * SLOT])) below.add(hour, curve(r, sweep(span[0]), sweep(span[1]), "below"));
        start = -1;
      }
    }
  }
  return { above: above.done(), below: below.done() };
}

/** Columns for the year field: one unit wide a day, minutes high. Above the line solid, below it thin. */
export function columns(days: Load["days"], width = 0.74): { above: Colours; below: Colours } {
  const above = new Paint();
  const below = new Paint();
  days.forEach(({ hours, pieces }, index) => {
    const x = index + (1 - width) / 2;
    let y = 0;
    for (const { hour, minutes } of hours) {
      above.add(hour, `M${x.toFixed(2)} ${-y}v${-minutes}h${width}v${minutes}z`);
      y += minutes;
    }
    y = 0;
    for (const piece of pieces) {
      for (const { hour, span } of byHour(piece)) {
        const minutes = span[1] - span[0];
        below.add(hour, `M${(index + 0.5).toFixed(1)} ${y}v${minutes}`);
        y += minutes;
      }
      y += 12;
    }
  });
  return { above: above.done(), below: below.done() };
}

/** One day lying flat, 24 high, against the minutes of the day: meetings above the line, three lines for a free piece below it and one for a crumb. */
export function columnsOf(day: Pick<Day, "entries" | "after">): { above: Colours; below: Colours } {
  const above = new Paint();
  const below = new Paint();
  for (const { after } of day.entries) if (after) for (const { hour, span } of byHour(after)) above.add(hour, `M${span[0]} 1h${span[1] - span[0]}v10h${span[0] - span[1]}z`);
  const line = (free: Span, rows: readonly number[]) => {
    for (const { hour, span } of byHour(free)) for (const y of rows) below.add(hour, `M${span[0] + (span[0] === free[0] ? 4 : 0)} ${y}H${span[1] - (span[1] === free[1] ? 4 : 0)}`);
  };
  for (const piece of day.after.pieces) line(piece, [15, 18, 21]);
  for (const crumb of day.after.crumbs) line(crumb, [15]);
  return { above: above.done(), below: below.done() };
}
