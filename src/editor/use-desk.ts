"use client";
// Holds the desk with its undo steps and its draft, and works out everything
// that is shown from it.
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { loadOf } from "@/dial/figure";
import { useDraft, useHistory } from "@/kit";
import { analyse, habitsOf, seriesOf, totalsOf, weeksOf } from "@/time/analyse";
import { gather, isChanged, type Placed, yearsOf } from "@/time/calendar";
import { mondayOf, type Period, rangeOf, weekdayOf } from "@/time/clock";
import { sharesOf, sorter } from "@/time/groups";
import { useLocale } from "@/use-locale";
import { called, shown } from "@/words";
import { type Desk, isDesk, isSample, sampleDesk, samplePeriod } from "./desk";

type Stored = { desk: Desk; period: Period };
const start = sampleDesk();

export function useDesk() {
  const history = useHistory<Desk>(start);
  const { value: desk, reset } = history;
  const [period, setPeriod] = useState<Period>(samplePeriod);
  // Undone down to the start is a change too: the draft must not bring back what was undone.
  const changed = desk !== start || history.canRedo;
  const stored = useMemo<Stored | null>(() => (changed ? { desk, period } : null), [desk, period, changed]);
  const draft = useDraft<Stored>("editor", stored, ({ desk: saved, period: when }) => {
    if (!isDesk(saved)) return;
    reset(saved);
    setPeriod(when);
  }, 2);
  const { forget } = draft;
  /** Back to the sample, as on the first visit. */
  const startOver = useCallback(() => {
    reset(start);
    setPeriod(samplePeriod);
    void forget();
  }, [reset, forget]);
  return { ...history, desk, period, setPeriod, draft, startOver, untouched: !changed };
}

/** Everything the panes show. Runs a moment behind while a slider is dragged, so the slider never waits. */
export function useFindings(now: Desk, period: Period, filter: string) {
  const lang = useLocale();
  const desk = useDeferredValue(now);
  const { calendars, settings, whatIf, groups } = desk;
  const gathered = useMemo(() => gather(calendars), [calendars]);
  const years = useMemo(() => yearsOf(calendars), [calendars]);
  const range = rangeOf(period);
  const [from, until] = range;
  const [first, last] = rangeOf({ kind: "year", day: period.day });

  /** The year with the days that fill its first and its last week. */
  const around = useMemo(() => {
    const start = mondayOf(first);
    return { start, days: analyse(gathered.placed, [start, mondayOf(last - 1) + 7], settings, whatIf, gathered.daysOff) };
  }, [gathered, first, last, settings, whatIf]);
  const year = useMemo(() => around.days.slice(first - around.start, last - around.start), [around, first, last]);
  const days = useMemo(() => {
    if (from >= around.start && until <= around.start + around.days.length) return around.days.slice(from - around.start, until - around.start);
    return analyse(gathered.placed, [from, until], settings, whatIf, gathered.daysOff);
  }, [around, gathered, from, until, settings, whatIf]);

  const wanted = useDeferredValue(filter).trim().toLowerCase();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the names of the sample follow the language
  const matches = useMemo(() => {
    if (!wanted) return undefined;
    const known = new Map<string, boolean>();
    for (const { key, meeting } of gathered.placed) if (!known.has(key)) known.set(key, key.includes(wanted) || shown(meeting).toLowerCase().includes(wanted) || (meeting.organiser?.toLowerCase().includes(wanted) ?? false));
    return (key: string) => known.get(key) === true;
  }, [wanted, gathered, lang]);

  const load = useMemo(() => {
    const whole = loadOf(year, "after");
    if (!matches) return whole;
    const only = loadOf(year.map((day) => ({ ...day, entries: day.entries.filter(({ placed }) => matches(placed.key)) })), "after");
    return only;
  }, [year, matches]);

  const totals = useMemo(() => totalsOf(days, settings), [days, settings]);
  const ofYear = useMemo(() => totalsOf(year, settings), [year, settings]);
  const series = useMemo(() => seriesOf(days, settings), [days, settings]);
  const weeks = useMemo(() => weeksOf(year, settings), [year, settings]);
  const typical = useMemo(() => (until - from > 7 ? habitsOf(days, settings.weekdays, "after") : undefined), [days, settings, from, until]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rules find the names of the sample in the language on screen
  const groupOf = useMemo<(placed: Placed) => number>(() => sorter(groups, calendars.map(called), shown), [groups, calendars, lang]);
  const shares = useMemo(() => sharesOf(days, groupOf, groups.length), [days, groupOf, groups]);

  /** The rings of the dial: working days, and other days that have something in them. */
  const rings = useMemo(() => {
    if (typical) return [];
    const monday = mondayOf(from);
    const week = until - from === 7 ? days : (around.days.slice(monday - around.start, monday - around.start + 7) ?? days);
    return week.filter(({ day }) => settings.weekdays.includes(weekdayOf(day)) || (until - from === 1 && day === from));
  }, [typical, from, until, days, around, settings]);

  return { desk, range, years, year, days, load, totals, ofYear, series, weeks, typical, rings, shares, groupOf, matches, changed: isChanged(whatIf), sample: isSample(desk), empty: gathered.placed.length === 0 };
}
export type Findings = ReturnType<typeof useFindings>;
