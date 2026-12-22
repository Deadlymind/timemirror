// The dial. Its upper half is one day from horizon to horizon: morning on the
// left, noon at the top, evening on the right. The lower half is its mirror
// image. Angles run from 0 on the left over 90 at the top to 180 on the right.
import type { Settings } from "../time/calendar";
import { DAY } from "../time/clock";
import type { Span } from "../time/pieces";

/** Radii, in the units of the drawing. The whole dial is 1080 across. */
export const size = 540;
export const radius = { centre: 178, rings: 188, ringsEnd: 378, rim: 388, rimEnd: 424, rays: 440, raysEnd: 502, months: 514, edge: 536 } as const;

export type Side = "above" | "below";
export type Sweep = (minute: number) => number;

/** Night hours are folded up at both ends, since little happens there. */
const EDGE = 6;
const FOLD = 2;

/** The hours the dial spreads out: the working day with an hour to spare, at least 6 to 21. */
export function hoursShown({ from, until }: Pick<Settings, "from" | "until">): Span {
  return [Math.max(0, Math.min(360, Math.floor(from / 60) * 60 - 60)), Math.min(DAY, Math.max(1260, Math.ceil(until / 60) * 60 + 60))];
}

/** An hour of work takes up this much more of the arc than an hour of the morning or the evening. */
const STRETCH = 1.7;

/** Says at which angle a minute of the day lies. */
export function sweepOf(settings: Pick<Settings, "from" | "until">): Sweep {
  const [lo, hi] = hoursShown(settings);
  const from = Math.max(lo, settings.from);
  const until = Math.min(hi, settings.until);
  const start = lo > 0 ? EDGE : FOLD;
  const end = 180 - (hi < DAY ? EDGE : FOLD);
  const unit = (end - start) / (from - lo + (until - from) * STRETCH + hi - until);
  // The corners of the scale: minute and angle.
  const corners: [number, number][] = [[lo, start]];
  corners.push([from, start + (from - lo) * unit], [until, end - (hi - until) * unit], [hi, end]);
  if (lo > 0) corners.unshift([0, FOLD]);
  if (hi < DAY) corners.push([DAY, 180 - FOLD]);
  return (minute) => {
    let index = 1;
    while (index < corners.length - 1 && minute > corners[index][0]) index += 1;
    const [[m0, a0], [m1, a1]] = [corners[index - 1], corners[index]];
    return m1 === m0 ? a1 : a0 + ((Math.min(m1, Math.max(m0, minute)) - m0) / (m1 - m0)) * (a1 - a0);
  };
}

const short = (value: number) => String(Math.round(value * 10) / 10);

/** A point on the dial, as "x y". */
export function point(r: number, angle: number, side: Side = "above"): string {
  const turn = (angle * Math.PI) / 180;
  return `${short(-r * Math.cos(turn))} ${short((side === "above" ? -r : r) * Math.sin(turn))}`;
}

/** A block between two radii and two angles. */
export function block(inner: number, outer: number, from: number, until: number, side: Side = "above"): string {
  const clockwise = side === "above" ? 1 : 0;
  return `M${point(outer, from, side)}A${outer} ${outer} 0 0 ${clockwise} ${point(outer, until, side)}L${point(inner, until, side)}A${inner} ${inner} 0 0 ${1 - clockwise} ${point(inner, from, side)}Z`;
}

/** A line along the ring. */
export const curve = (r: number, from: number, until: number, side: Side = "above"): string => `M${point(r, from, side)}A${short(r)} ${short(r)} 0 0 ${side === "above" ? 1 : 0} ${point(r, until, side)}`;

/** Cuts a span at the full hours, so that each part has one colour. */
export function byHour([from, until]: Span): { hour: number; span: Span }[] {
  const parts: { hour: number; span: Span }[] = [];
  for (let at = from; at < until; ) {
    const hour = Math.min(23, Math.floor(at / 60));
    const next = Math.min(until, (hour + 1) * 60);
    if (next <= at) break;
    parts.push({ hour, span: [at, next] });
    at = next;
  }
  return parts;
}

/** The inner and outer radius of a ring. The first day is the outermost, so the names read from left to right. */
export function ringOf(index: number, count: number, open = -1): readonly [number, number] {
  const room = radius.ringsEnd - radius.rings;
  if (open < 0) {
    const width = room / count;
    return [radius.ringsEnd - (index + 1) * width, radius.ringsEnd - index * width];
  }
  // One day is opened wide, the others stay beside it as thin rings.
  const wide = count === 1 ? room : room * 0.78;
  const thin = count === 1 ? 0 : (room - wide) / (count - 1);
  const outer = radius.ringsEnd - index * thin - (index > open ? wide - thin : 0);
  return [outer - (index === open ? wide : thin), outer];
}
