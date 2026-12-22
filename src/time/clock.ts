// Days, weeks and minutes. Every time in the app is the time on the wall,
// written as minutes since 1 January 1970, so a change of the clocks never
// moves a meeting. Days are counted the same way, as whole numbers.

/** Minutes in a day. */
export const DAY = 1440;

export const dayOf = (year: number, month: number, date: number): number => Date.UTC(year, month, date) / 86_400_000;
export const dateOf = (day: number): Date => new Date(day * 86_400_000);
export const yearOf = (day: number): number => dateOf(day).getUTCFullYear();
export const monthOf = (day: number): number => dateOf(day).getUTCMonth();
/** 0 is Monday, 6 is Sunday. */
export const weekdayOf = (day: number): number => (((day + 3) % 7) + 7) % 7;
/** The first day of the week that `day` lies in. `start` is the weekday a week begins with, 0 for Monday. */
export const weekStartOf = (day: number, start = 0): number => day - ((weekdayOf(day) - start + 7) % 7);
/** The seven weekdays in the order of the week. */
export const weekdaysFrom = (start: number): number[] => Array.from({ length: 7 }, (_, index) => (start + index) % 7);
/** The minute of the day. */
export const minuteOf = (time: number): number => time - Math.floor(time / DAY) * DAY;
export const isoDate = (day: number): string => dateOf(day).toISOString().slice(0, 10);

/** The day of a date written as "2026-03-16", or undefined. */
export function dayFrom(text: string): number | undefined {
  const parts = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text);
  if (!parts) return undefined;
  const day = dayOf(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return isoDate(day) === text ? day : undefined;
}

/** The number of the week, as ISO 8601 counts: week 1 holds the first Thursday of the year. */
export function weekOf(day: number, start = 0): number {
  const thursday = weekStartOf(day, start) + ((10 - start) % 7);
  return 1 + Math.floor((thursday - dayOf(yearOf(thursday), 0, 1)) / 7);
}

/** Today on this device. */
export function today(now = new Date()): number {
  return dayOf(now.getFullYear(), now.getMonth(), now.getDate());
}

export type Kind = "year" | "month" | "week" | "day";
/** A stretch of the calendar: the year, month, week or day that `day` lies in. */
export type Period = { kind: Kind; day: number };
/** Days from `from` up to, but not including, `until`. */
export type Range = readonly [from: number, until: number];

export function rangeOf({ kind, day }: Period, start = 0): Range {
  if (kind === "day") return [day, day + 1];
  if (kind === "week") return [weekStartOf(day, start), weekStartOf(day, start) + 7];
  const year = yearOf(day);
  if (kind === "year") return [dayOf(year, 0, 1), dayOf(year + 1, 0, 1)];
  return [dayOf(year, monthOf(day), 1), dayOf(year, monthOf(day) + 1, 1)];
}

/** The same kind of period, `by` steps later. A day at the end of a long month stays inside a short one. */
export function step({ kind, day }: Period, by: number): Period {
  if (kind === "day") return { kind, day: day + by };
  if (kind === "week") return { kind, day: day + by * 7 };
  const months = kind === "year" ? by * 12 : by;
  const date = dateOf(day);
  const first = dayOf(date.getUTCFullYear(), date.getUTCMonth() + months, 1);
  const last = dayOf(yearOf(first), monthOf(first) + 1, 1) - 1;
  return { kind, day: Math.min(last, first + date.getUTCDate() - 1) };
}
