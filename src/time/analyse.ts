// Lays meetings over days and adds up. Everything is worked out twice: as the
// calendar is ("now") and as it would be with the changes the visitor tries
// out ("after").
import { type Placed, type Settings, type WhatIf, daysOfMeeting, endAfter, windowsOf } from "./calendar";
import { DAY, type Range, weekdayOf } from "./clock";
import { join, lengthOf, type Measure, measure, type Span } from "./pieces";

export type When = "now" | "after";
export const both = ["now", "after"] as const satisfies readonly When[];

/** One meeting on one day, in minutes of that day. */
export type Entry = {
  placed: Placed;
  now: Span;
  /** Null when it would not take place, or would end before this day. */
  after: Span | null;
};
export type Day = {
  day: number;
  /** A day of work: one of the working weekdays, and no day off. */
  works: boolean;
  /** Its meetings are added up. That goes for free weekdays too, and only a day off that is left out has none that count. */
  counts: boolean;
  /** The calendar marks it as a day off. */
  off: boolean;
  entries: Entry[];
  now: Measure;
  after: Measure;
};

/** The times that are taken on a day, without the meetings of one series. */
const spansOf = ({ entries }: Pick<Day, "entries">, when: When, except?: string): Span[] =>
  entries.flatMap((entry) => {
    const span = entry[when];
    return span && entry.placed.key !== except ? [span] : [];
  });

export function analyse(placed: readonly Placed[], [from, until]: Range, settings: Settings, whatIf: WhatIf, daysOff: ReadonlySet<number>): Day[] {
  const windows = windowsOf(settings);
  const weekdays = new Set(settings.weekdays);
  const entries: Entry[][] = Array.from({ length: until - from }, () => []);
  for (const one of placed) {
    const [first, last] = daysOfMeeting(one.meeting);
    if (last < from || first >= until) continue;
    const end = endAfter(one, whatIf);
    for (let day = Math.max(first, from); day <= Math.min(last, until - 1); day += 1) {
      const zero = day * DAY;
      const starts = Math.max(0, one.meeting.start - zero);
      const ends = end === undefined ? -1 : Math.min(DAY, end - zero);
      entries[day - from].push({ placed: one, now: [starts, Math.min(DAY, one.meeting.end - zero)], after: ends > starts ? [starts, ends] : null });
    }
  }
  return entries.map((list, index) => {
    const day = from + index;
    const off = daysOff.has(day);
    const counts = !(off && settings.leaveOut);
    // A day that is not worked has no free pieces either: it is not time to plan with.
    const works = counts && weekdays.has(weekdayOf(day));
    const measured = (when: When) => measure(spansOf({ entries: list }, when), works ? windows : [], settings.least);
    const now = measured("now");
    const same = list.every(({ now: before, after }) => after && before[1] === after[1]);
    return { day, works, counts, off, entries: list, now, after: same ? now : measured("after") };
  });
}

/** Counts meetings: says for each one whether it is met for the first time. One that goes on past midnight stands on two days, and counts on the day it begins. */
export function firstTime(): (placed: Placed) => boolean {
  const met = new Set<Placed>();
  return (placed) => !met.has(placed) && met.add(placed).has(placed);
}

/** Nothing would be different on these days. */
export const isSame = (days: readonly Day[]): boolean => days.every(({ now, after }) => now === after);

export type Sum = {
  /** Meetings that take place. One that goes on past midnight counts once. */
  meetings: number;
  /** Minutes taken in working hours. */
  busy: number;
  /** Minutes of working time that are booked more than once. */
  overlap: number;
  /** Minutes taken before and after work. */
  outside: number;
  /** Minutes taken on weekdays that are free. */
  free: number;
  /** Minutes in pieces that are long enough. */
  whole: number;
  pieces: number;
  longest: number;
};
export type Totals = {
  /** Minutes of working time in the period. */
  capacity: number;
  workdays: number;
  /** Working days that the calendar marks as days off. */
  daysOff: number;
  /** Meetings on days off that are left out. They are in none of the sums. */
  missed: number;
  now: Sum;
  after: Sum;
};

const nothing = (): Sum => ({ meetings: 0, busy: 0, overlap: 0, outside: 0, free: 0, whole: 0, pieces: 0, longest: 0 });

export function totalsOf(days: readonly Day[], settings: Settings): Totals {
  const perDay = lengthOf(windowsOf(settings));
  const weekdays = new Set(settings.weekdays);
  const totals: Totals = { capacity: 0, workdays: 0, daysOff: 0, missed: 0, now: nothing(), after: nothing() };
  const met = { now: new Set<Placed>(), after: new Set<Placed>() };
  const others = new Set<Placed>();
  for (const day of days) {
    if (day.off && weekdays.has(weekdayOf(day.day))) totals.daysOff += 1;
    if (!day.counts) {
      for (const { placed } of day.entries) others.add(placed);
      continue;
    }
    if (day.works) {
      totals.workdays += 1;
      totals.capacity += perDay;
    }
    for (const when of both) {
      const sum = totals[when];
      const { busy, overlap, outside, whole, pieces, longest } = day[when];
      sum.busy += busy;
      sum.overlap += overlap;
      sum[day.works ? "outside" : "free"] += outside;
      sum.whole += whole;
      sum.pieces += pieces.length;
      sum.longest = Math.max(sum.longest, longest);
      for (const entry of day.entries) if (entry[when]) met[when].add(entry.placed);
    }
  }
  for (const when of both) totals[when].meetings = met[when].size;
  for (const one of others) if (!met.now.has(one)) totals.missed += 1;
  return totals;
}

export type Amount = {
  /** How often it takes place. */
  times: number;
  /** Its full length, also outside the working hours. */
  minutes: number;
  /** Minutes times the people in the room. */
  personMinutes: number;
  /** Minutes per hour of the day. */
  hours: number[];
  /** Minutes that would come back in one piece if it did not exist. */
  breaks: number;
};
/** All meetings with the same title, inside a period. */
export type Series = {
  key: string;
  title: string;
  ours: boolean;
  organiser?: string;
  /** People in the room: what the visitor says, or the average of the file. 1 when nobody knows. */
  people: number;
  now: Amount;
  after: Amount;
  /** One of its meetings, to sort it into a group. */
  sample: Placed;
};

/** Adds a span to the 24 hours of the day. */
export function addHours(hours: number[], [from, until]: Span) {
  for (let at = from; at < until; ) {
    const hour = Math.floor(at / 60);
    const next = Math.min(until, (hour + 1) * 60);
    hours[hour] += next - at;
    at = next;
  }
}

/** `heads` holds the people in a meeting where the visitor knows better than the file. */
export function seriesOf(days: readonly Day[], settings: Settings, heads: ReadonlyMap<string, number> = new Map()): Series[] {
  const windows = windowsOf(settings);
  const all = new Map<string, Series>();
  const isNew = { now: firstTime(), after: firstTime() };
  const none = (): Amount => ({ times: 0, minutes: 0, personMinutes: 0, hours: Array(24).fill(0), breaks: 0 });
  for (const day of days) {
    if (!day.counts) continue;
    const here = new Set<Series>();
    for (const entry of day.entries) {
      const { key, meeting } = entry.placed;
      let series = all.get(key);
      if (!series) {
        series = { key, title: meeting.title, ours: meeting.ours === true, organiser: meeting.organiser, people: 1, now: none(), after: none(), sample: entry.placed };
        all.set(key, series);
      }
      here.add(series);
      for (const when of both) {
        const span = entry[when];
        if (!span) continue;
        const amount = series[when];
        if (isNew[when](entry.placed)) amount.times += 1;
        amount.minutes += span[1] - span[0];
        amount.personMinutes += (heads.get(key) ?? meeting.people ?? 1) * (span[1] - span[0]);
        addHours(amount.hours, span);
      }
    }
    if (!day.works) continue;
    for (const series of here) {
      const comesBack = (when: When) => measure(spansOf(day, when, series.key), windows, settings.least).whole - day[when].whole;
      const now = comesBack("now");
      series.now.breaks += now;
      series.after.breaks += day.now === day.after ? now : comesBack("after");
    }
  }
  for (const series of all.values()) series.people = heads.get(series.key) ?? Math.max(1, Math.round(series.now.personMinutes / Math.max(1, series.now.minutes)));
  return [...all.values()];
}

/** The steps in which a typical week is drawn, in minutes. */
export const SLOT = 15;
/** How often a quarter of an hour is taken, or part of a free piece: 0 never, 1 always. */
export type Habit = { weekday: number; days: number; taken: number[]; free: number[] };

/** What an ordinary Monday, Tuesday and so on looks like. */
export function habitsOf(days: readonly Day[], weekdays: readonly number[], when: When = "now"): Habit[] {
  return weekdays.map((weekday) => {
    const mine = days.filter((day) => day.works && weekdayOf(day.day) === weekday);
    const taken: number[] = Array(DAY / SLOT).fill(0);
    const free: number[] = Array(DAY / SLOT).fill(0);
    const count = (slots: number[], spans: readonly Span[]) => {
      for (const [from, until] of spans) for (let slot = Math.round(from / SLOT); slot < Math.round(until / SLOT); slot += 1) slots[slot] += 1 / mine.length;
    };
    for (const day of mine) {
      count(taken, join(spansOf(day, when)));
      count(free, day[when].pieces);
    }
    return { weekday, days: mine.length, taken, free };
  });
}
