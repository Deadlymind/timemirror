"use client";
// Holds the desk with its undo steps and its draft, and works out everything
// that is shown from it.
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { loadOf } from "@/dial/figure";
import { useDraft, useHistory } from "@/kit";
import { analyse, habitsOf, totalsOf } from "@/time/analyse";
import { type Calendar, gather, type Placed, yearsOf } from "@/time/calendar";
import { type Period, type Range, rangeOf, weekdayOf, weekdaysFrom, weekStartOf } from "@/time/clock";
import { sorter } from "@/time/groups";
import { planOf } from "@/time/plan";
import { useLocale } from "@/use-locale";
import { called, shown } from "@/words";
import { type Desk, isDesk, isSample, openingPeriod, sampleDesk, samplePeriod, withCalendars, withOut } from "./desk";

type Stored = { desk: Desk; period: Period };
const start = sampleDesk();
/**
 * Milliseconds until a change is written. A browser does not always finish what it begins to write while
 * the page is closing, so everything should be stored before a hand gets from a field to a link.
 */
const soon = 200;

export function useDesk() {
  const history = useHistory<Desk>(start);
  const { value: desk, set, reset } = history;
  const sample = isSample(desk);
  /** The desk of the visitor, while the sample lies on top of it. */
  const [aside, setAside] = useState<Desk | null>(null);
  // The sample and the calendar of the visitor lie in different years, so each of them keeps its own place.
  const [places, setPlaces] = useState({ sample: samplePeriod, own: samplePeriod });
  const period = sample ? places.sample : places.own;
  const setPeriod = useCallback((next: Period) => setPlaces((now) => ({ ...now, [sample ? "sample" : "own"]: next })), [sample]);

  // Undone down to the start is a change too: the draft must not bring back what was undone.
  const changed = desk !== start || history.canRedo;
  // The work of the visitor is what is worth keeping, also while the sample is open.
  const stored = useMemo<Stored | null>(() => {
    if (sample && aside) return { desk: aside, period: places.own };
    return changed ? { desk, period } : null;
  }, [desk, period, changed, sample, aside, places.own]);
  const draft = useDraft<Stored>(
    "editor",
    stored,
    ({ desk: saved, period: when }) => {
      if (!isDesk(saved)) return;
      reset(saved);
      setAside(null);
      setPlaces(isSample(saved) ? { sample: when, own: when } : { sample: samplePeriod, own: when });
    },
    3,
    soon,
  );
  const { forget } = draft;

  /** Lays the sample on top, with some meetings taken out if need be. Hands back the way to the calendar that lay there before. */
  const openSample = useCallback(
    (out: readonly string[] = [], day = samplePeriod.day): (() => void) => {
      if (!isSample(desk)) setAside(desk);
      set(() => withOut(sampleDesk(), out));
      setPlaces((now) => ({ ...now, sample: { kind: "week", day } }));
      return () => set(() => desk);
    },
    [desk, set],
  );
  /** Puts calendars on the desk of the visitor, also while the sample lies on top of it, and goes to where something happens in them. */
  const addCalendars = useCallback(
    (calendars: readonly Calendar[], instead: readonly Calendar[]) => {
      const mine = (sample && aside) || desk;
      set(() => withCalendars(mine, calendars, instead));
      setPlaces((now) => ({ ...now, own: openingPeriod(calendars, period.kind === "day" ? "day" : "week", undefined, mine.settings.weekStart) }));
    },
    [desk, sample, aside, period.kind, set],
  );
  /** Takes everything of the visitor off the desk, and out of the storage of this browser. */
  const clear = useCallback(() => {
    set(() => start);
    setAside(null);
    void forget();
  }, [set, forget]);

  return { ...history, desk, period, setPeriod, draft, aside: sample ? aside : null, openSample, addCalendars, clear };
}

/** Everything the panes show. Runs a moment behind while a slider is dragged, so the slider never waits. */
export function useFindings(now: Desk, period: Period, filter: string) {
  const lang = useLocale();
  const desk = useDeferredValue(now);
  const { calendars, settings, whatIf, groups, heads, rate } = desk;
  const { weekStart } = settings;
  const gathered = useMemo(() => gather(calendars), [calendars]);
  const years = useMemo(() => yearsOf(calendars), [calendars]);
  const [from, until] = rangeOf(period, weekStart);
  const range = useMemo<Range>(() => [from, until], [from, until]);
  const [first, last] = rangeOf({ kind: "year", day: period.day });
  /** The changes that touch a meeting in these calendars, with its name. It may not take place in this period. */
  const changes = useMemo(() => {
    const names = new Map(whatIf.changes.size ? gathered.placed.map(({ key, meeting }) => [key, meeting] as const) : []);
    return [...whatIf.changes].flatMap(([key, change]) => {
      const meeting = names.get(key);
      return meeting ? [{ key, change, title: meeting.title, ours: meeting.ours }] : [];
    });
  }, [gathered, whatIf]);

  /** The year with the days that fill its first and its last week. */
  const around = useMemo(() => {
    const start = weekStartOf(first, weekStart);
    return { start, days: analyse(gathered.placed, [start, weekStartOf(last - 1, weekStart) + 7], settings, whatIf, gathered.daysOff) };
  }, [gathered, first, last, settings, weekStart, whatIf]);
  const year = useMemo(() => around.days.slice(first - around.start, last - around.start), [around, first, last]);
  const days = useMemo(() => around.days.slice(from - around.start, until - around.start), [around, from, until]);

  const wanted = useDeferredValue(filter).trim().toLowerCase();
  // biome-ignore lint/correctness/useExhaustiveDependencies: the names of the sample follow the language
  const matches = useMemo(() => {
    if (!wanted) return undefined;
    const known = new Map<string, boolean>();
    for (const { key, meeting } of gathered.placed) if (!known.has(key)) known.set(key, key.includes(wanted) || shown(meeting).toLowerCase().includes(wanted) || (meeting.organiser?.toLowerCase().includes(wanted) ?? false));
    return (key: string) => known.get(key) === true;
  }, [wanted, gathered, lang]);

  /** The whole year, as the report draws it. */
  const load = useMemo(() => loadOf(year, "after"), [year]);
  /** The same with nothing but the meetings that match the filter. */
  const filtered = useMemo(() => (matches ? loadOf(year.map((day) => ({ ...day, entries: day.entries.filter(({ placed }) => matches(placed.key)) })), "after") : load), [year, matches, load]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: rules find the names of the sample in the language on screen
  const groupOf = useMemo<(placed: Placed) => number>(() => sorter(groups, calendars.map(called), shown), [groups, calendars, lang]);
  const plan = useMemo(() => planOf(days, { settings, heads, rate, groupOf, groups: groups.length }), [days, settings, heads, rate, groupOf, groups]);
  const ofYear = useMemo(() => totalsOf(year, settings), [year, settings]);

  /** Working days in the order of the week. */
  const typical = useMemo(() => {
    if (until - from <= 7) return undefined;
    const weekdays = weekdaysFrom(settings.weekStart).filter((weekday) => settings.weekdays.includes(weekday));
    return habitsOf(days, weekdays, "after");
  }, [days, settings, from, until]);
  /** The rings of the dial: working days, and other days that have something in them. */
  const rings = useMemo(() => {
    if (typical) return [];
    const start = weekStartOf(from, settings.weekStart) - around.start;
    return around.days.slice(start, start + 7).filter(({ day, entries }) => settings.weekdays.includes(weekdayOf(day)) || entries.length > 0 || (until - from === 1 && day === from));
  }, [typical, from, until, around, settings]);

  return { desk, range, years, days, load, filtered, plan, ofYear, typical, rings, groupOf, matches, changes, changed: whatIf.cut > 0 || changes.length > 0, sample: isSample(desk), empty: !calendars.some(({ on }) => on) };
}
export type Findings = ReturnType<typeof useFindings>;
