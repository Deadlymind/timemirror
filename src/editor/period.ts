// What a stretch of the calendar is called.
import { t } from "@/i18n";
import { monthOf, type Period, rangeOf, weekdayOf, weekOf, yearOf } from "@/time/clock";
import type { Words } from "@/words";

/** "Week 12" */
const weekName = (words: Words, day: number, weekStart = 0): string => t("Week {number}", { number: words.number(weekOf(day, weekStart)) });

/** In full: "Week 12, 16 to 22 March 2026" */
export function periodName(words: Words, period: Period, weekStart: number): string {
  const { kind, day } = period;
  if (kind === "year") return t("Full year {year}", { year: words.year(yearOf(day)) });
  if (kind === "month") return words.monthYear(day);
  if (kind === "day") return words.day(day, { year: true });
  return `${weekName(words, day, weekStart)}, ${words.range(rangeOf(period, weekStart), { year: true })}`;
}

/** In two short lines, for the corner of the dial. */
export function periodTitle(words: Words, period: Period, weekStart: number): readonly [heading: string, detail: string] {
  const { kind, day } = period;
  if (kind === "year") return [words.year(yearOf(day)), t("A typical week")];
  if (kind === "month") return [words.month(monthOf(day)), t("A typical week")];
  if (kind === "day") return [words.weekday(weekdayOf(day)), words.range([day, day + 1], { short: true })];
  return [weekName(words, day, weekStart), words.range(rangeOf(period, weekStart), { short: true })];
}
