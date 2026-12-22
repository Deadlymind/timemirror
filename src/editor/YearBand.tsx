"use client";
// The year across the page. A click goes to a day, and the buttons beside it
// say how much of the year the dial shows.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Field } from "@/dial/Field";
import { t } from "@/i18n";
import { type Kind, type Period, step, yearOf } from "@/time/clock";
import type { Scene } from "./scene";

export const kinds: readonly { kind: Kind; name: string; show: string }[] = [
  { kind: "year", name: "Year", show: "Show the whole year" },
  { kind: "month", name: "Month", show: "Show the month" },
  { kind: "week", name: "Week", show: "Show the week" },
  { kind: "day", name: "Day", show: "Show the day" },
];

export function YearBand({ scene, onPeriod }: { scene: Scene; onPeriod: (period: Period) => void }) {
  const { words, period, findings } = scene;
  const { filtered, range, years } = findings;
  const [over, setOver] = useState<number | null>(null);
  const year = yearOf(period.day);
  const [first, last] = [Math.min(...years, year), Math.max(...years, year)];
  /** The same date a year later or earlier. */
  const leap = (by: number) => onPeriod({ ...period, day: step({ kind: "year", day: period.day }, by).day });
  const textOf = (day: number) => {
    const one = filtered.days[day - filtered.days[0].day];
    if (!one) return words.day(day);
    return `${words.day(day)}: ${one.works ? t("{busy} in meetings, {whole} left in one piece", { busy: words.duration(one.busy), whole: words.duration(one.whole) }) : t("not a working day")}`;
  };
  return (
    <section className="band" aria-label="The year">
      <div className="band-side">
        <p className="band-year">
          <button type="button" className="round" aria-label="Year before" title={year > first ? undefined : "The calendar has no earlier year"} onClick={() => leap(-1)} disabled={year <= first}>
            <ChevronLeft size={22} strokeWidth={2} aria-hidden="true" />
          </button>
          <strong translate="no">{words.year(year)}</strong>
          <button type="button" className="round" aria-label="Year after" title={year < last ? undefined : "The calendar has no later year"} onClick={() => leap(1)} disabled={year >= last}>
            <ChevronRight size={22} strokeWidth={2} aria-hidden="true" />
          </button>
        </p>
        <fieldset className="kinds">
          <legend className="sr">Show</legend>
          {kinds.map(({ kind, name }) => (
            <button key={kind} type="button" aria-pressed={period.kind === kind} onClick={() => onPeriod({ kind, day: period.day })}>
              {name}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="band-field">
        <Field
          words={words}
          load={filtered}
          chosen={range}
          day={period.day}
          label={t("Day of the year")}
          textOf={textOf}
          onPick={(day) => onPeriod({ kind: period.kind === "year" ? "week" : period.kind, day })}
          onPoint={setOver}
          onMonth={(day) => onPeriod({ kind: "month", day })}
          monthLabel={(day) => t("Show {month}", { month: words.monthYear(day) })}
        />
        <p className="band-day" aria-hidden="true" translate="no">
          {over === null ? "" : textOf(over)}
        </p>
      </div>
    </section>
  );
}
