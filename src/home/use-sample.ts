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

function measured(out: ReadonlySet<string>, least: number) {
  const settings: Settings = { ...standard, least };
  const changes = new Map<string, Change>([...out].map((key) => [key, "out"]));
  const days = analyse(placed, sampleRange, settings, out.size ? { ...asItIs, changes } : asItIs, daysOff);
  return { out, least, settings, days, totals: totalsOf(days, settings), load: loadOf(days, "after") };
}

/** The year as it stands in the calendar. The whole page starts from it, so it is measured once. */
const untouched = measured(new Set(), standard.least);
/** The dial and the year below it show the same change, so the second one finds it here. */
let last = untouched;

/** The year with some meetings taken out, for pieces of at least `least` minutes. */
export function useSample(out: ReadonlySet<string>, least: number) {
  return useMemo(() => {
    if (!out.size && least === standard.least) return untouched;
    if (last.out !== out || last.least !== least) last = measured(out, least);
    return last;
  }, [out, least]);
}

/** The meetings that eat into the working year, the largest first. */
export const sampleSeries = seriesOf(untouched.days, standard)
  .filter(({ now }) => now.breaks > 0)
  .sort((a, b) => b.now.minutes - a.now.minutes);
