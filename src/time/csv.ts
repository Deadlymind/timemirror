// Tables for a spreadsheet. The headings are translated; dates, numbers and
// the order of the columns are the same in every language.
import { type Day, firstTime, type When } from "./analyse";
import { isoDate } from "./clock";
import type { Share } from "./groups";

type Cell = string | number;

/** Quotes what needs it, and keeps a spreadsheet from running a name as a formula. */
export function cell(value: Cell): string {
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The mark at the start tells Excel that the letters are Unicode. */
export const table = (rows: readonly (readonly Cell[])[]): string => `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

const dayHeadings = [
  "Date",
  "Event count",
  "Booked minutes",
  "Projected booked minutes",
  "Minutes recovered",
  "Focus minutes",
  "Projected focus minutes",
  "Projected event count",
  "Minutes outside working hours",
  "Projected minutes outside working hours",
] as const;

/** One line for each working day, and for each free one that has something in it. No titles. */
export function daysTable(days: readonly Day[], t: (key: string) => string): string {
  const isNew = { now: firstTime(), after: firstTime() };
  const rows = days
    .filter(({ counts, works, entries }) => counts && (works || entries.length))
    .map(({ day, entries, now, after }) => {
      const events = (when: When) => entries.filter((entry) => entry[when] && isNew[when](entry.placed)).length;
      return [isoDate(day), events("now"), now.busy, after.busy, now.busy - after.busy, now.whole, after.whole, events("after"), now.outside, after.outside];
    });
  return table([dayHeadings.map((key) => t(key)), ...rows]);
}

export type Line = "day" | "month" | "all";
/** Hours with two decimals, the way they go on an invoice. */
const decimal = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

/**
 * Hours per group, after the changes: a line for each day, each month, or one
 * for the whole period. With a price for the hour, the amount stands beside
 * them. It is for the hours of one person, as on an invoice.
 */
export function groupsTable(shares: readonly Share[], nameOf: (group: number) => string, line: Line, period: string, t: (key: string) => string, price?: { rate: number; currency: string }): string {
  const priced = price !== undefined && price.rate > 0;
  const rows: Cell[][] = [];
  for (const share of shares) {
    const sums = new Map<string, { minutes: number; meetings: number }>();
    for (const [day, { minutes, meetings }] of [...share.after.days].sort((a, b) => a[0] - b[0])) {
      const when = line === "all" ? period : isoDate(day).slice(0, line === "month" ? 7 : 10);
      const sum = sums.get(when) ?? { minutes: 0, meetings: 0 };
      sums.set(when, { minutes: sum.minutes + minutes, meetings: sum.meetings + meetings });
    }
    for (const [when, { minutes, meetings }] of sums) rows.push([nameOf(share.group), when, decimal(minutes), minutes, meetings, ...(priced ? [Math.round(decimal(minutes) * price.rate * 100) / 100, price.currency] : [])]);
  }
  return table([["Group", "Date", "Hours", "Minutes", "Event count", ...(priced ? ["Amount for your hours", "Currency"] : [])].map((key) => t(key)), ...rows]);
}
