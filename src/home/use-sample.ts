"use client";
// The sample year behind the home page, measured by the same engine as a
// calendar of your own.
import { useMemo } from "react";
import { loadOf } from "@/dial/figure";
import { analyse, seriesOf, totalsOf } from "@/time/analyse";
import { asItIs, type Change, gather, type Settings, standard } from "@/time/calendar";
import { type Range, rangeOf } from "@/time/clock";
import { sampleCalendars, sampleDay } from "@/time/sample";

export const sampleRange: Range = rangeOf({ kind: "year", day: sampleDay });
const { placed, daysOff } = gather(sampleCalendars());

export const settingsWith = (least: number): Settings => ({ ...standard, least });

/** The year with some meetings taken out, for pieces of at least `least` minutes. */
export function useSample(out: ReadonlySet<string>, least: number) {
  return useMemo(() => {
    const settings = settingsWith(least);
    const changes = new Map<string, Change>([...out].map((key) => [key, "out"]));
    const days = analyse(placed, sampleRange, settings, out.size ? { ...asItIs, changes } : asItIs, daysOff);
    return { settings, days, totals: totalsOf(days, settings), load: loadOf(days, "after") };
  }, [out, least]);
}

/** The meetings that eat into the working year, the largest first. */
const everything = analyse(placed, sampleRange, standard, asItIs, daysOff);
export const sampleSeries = seriesOf(everything, standard)
  .filter(({ breaks }) => breaks > 0)
  .sort((a, b) => b.minutes - a.minutes);
export const sampleCapacity = totalsOf(everything, standard).capacity;
