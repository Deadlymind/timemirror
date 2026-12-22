// Lays meetings over days and adds up: as the calendar is ("now") and as it
// would be with the changes the visitor tries out ("after").
import { type Placed, type Settings, type WhatIf, daysOfMeeting, endAfter, windowsOf } from "./calendar";
import { DAY, mondayOf, type Range, weekdayOf } from "./clock";
import { inside, join, lengthOf, type Measure, measure, type Span } from "./pieces";

/** One meeting on one day, in minutes of that day. */
export type Entry = {
  placed: Placed;
  now: Span;
  /** Null when it would not take place, or would end before this day. */
  after: Span | null;
};
export type Day = {
  day: number;
  /** It belongs to the working week. */
  works: boolean;
  /** The calendar marks it as a day off. */
  off: boolean;
  entries: Entry[];
  now: Measure;
  after: Measure;
};

export function analyse(placed: readonly Placed[], [from, until]: Range, settings: Settings, whatIf: WhatIf, daysOff: ReadonlySet<number>): Day[] {
  const windows = windowsOf(settings);
  const works = new Set(settings.weekdays);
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
    // A day that is not worked has no free pieces either: it is not time to plan with.
    const open = works.has(weekdayOf(day)) && !(off && settings.leaveOut);
    const now = measure(list.map((entry) => entry.now), open ? windows : [], settings.least);
    const same = list.every(({ now: before, after }) => after && before[1] === after[1]);
    const after = same ? now : measure(list.flatMap((entry) => (entry.after ? [entry.after] : [])), open ? windows : [], settings.least);
    return { day, works: open, off, entries: list, now, after };
  });
}

export type Sum = {
  /** Minutes taken in working hours. */
  busy: number;
  /** Minutes in pieces that are long enough. */
  whole: number;
  pieces: number;
  longest: number;
};
export type Totals = {
  meetings: number;
  /** Minutes of working time in the period. */
  capacity: number;
  workdays: number;
  daysOff: number;
  /** Minutes booked more than once. */
  overlap: number;
  /** Minutes of meetings outside the working hours. */
  outside: number;
  /** Meetings on days that are not worked. They are in none of the sums. */
  elsewhere: number;
  now: Sum;
  after: Sum;
};

const add = (sum: Sum, day: Measure) => {
  sum.busy += day.busy;
  sum.whole += day.whole;
  sum.pieces += day.pieces.length;
  sum.longest = Math.max(sum.longest, day.longest);
};

const nothing = (): Sum => ({ busy: 0, whole: 0, pieces: 0, longest: 0 });

/** Only working days count. What lies on other days is drawn, but not added up. */
export function totalsOf(days: readonly Day[], settings: Settings): Totals {
  const windows = windowsOf(settings);
  const perDay = lengthOf(windows);
  const weekdays = new Set(settings.weekdays);
  const seen = new Set<Placed>();
  const others = new Set<Placed>();
  const totals: Totals = { meetings: 0, capacity: 0, workdays: 0, daysOff: 0, overlap: 0, outside: 0, elsewhere: 0, now: nothing(), after: nothing() };
  for (const day of days) {
    if (day.off && weekdays.has(weekdayOf(day.day))) totals.daysOff += 1;
    if (!day.works) {
      for (const { placed } of day.entries) others.add(placed);
      continue;
    }
    let within = 0;
    for (const { placed, now } of day.entries) {
      seen.add(placed);
      const part = inside(now, windows);
      within += part;
      totals.outside += now[1] - now[0] - part;
    }
    totals.overlap += within - day.now.busy;
    totals.workdays += 1;
    totals.capacity += perDay;
    add(totals.now, day.now);
    add(totals.after, day.after);
  }
  totals.meetings = seen.size;
  for (const one of others) if (!seen.has(one)) totals.elsewhere += 1;
  return totals;
}

/** All meetings with the same title, inside a period. */
export type Series = {
  key: string;
  title: string;
  ours: boolean;
  /** How often it takes place. */
  times: number;
  /** Its full length, also outside the working hours. */
  minutes: number;
  /** Minutes per hour of the day. */
  hours: number[];
  /** Minutes that would come back in one piece if it did not exist. */
  breaks: number;
  /** People in the room, on average. 1 when the file does not say. */
  people: number;
  /** Minutes times people. */
  personMinutes: number;
  organiser?: string;
  /** One of its meetings, to sort it into a group. */
  sample: Placed;
};

export function seriesOf(days: readonly Day[], settings: Settings): Series[] {
  const windows = windowsOf(settings);
  const all = new Map<string, Series & { seen: Set<Placed> }>();
  for (const { entries, works, now } of days) {
    if (!works) continue;
    const here = new Set<string>();
    for (const { placed, now: span } of entries) {
      let series = all.get(placed.key);
      if (!series) {
        const { title, ours, organiser } = placed.meeting;
        series = { key: placed.key, title, ours: ours === true, times: 0, minutes: 0, hours: Array(24).fill(0), breaks: 0, people: 1, personMinutes: 0, organiser, sample: placed, seen: new Set() };
        all.set(placed.key, series);
      }
      series.seen.add(placed);
      series.minutes += span[1] - span[0];
      series.personMinutes += (placed.meeting.people ?? 1) * (span[1] - span[0]);
      for (let at = span[0]; at < span[1]; ) {
        const hour = Math.floor(at / 60);
        const next = Math.min(span[1], (hour + 1) * 60);
        series.hours[hour] += next - at;
        at = next;
      }
      here.add(placed.key);
    }
    for (const key of here) {
      const without = measure(entries.flatMap((entry) => (entry.placed.key === key ? [] : [entry.now])), windows, settings.least);
      (all.get(key) as Series).breaks += without.whole - now.whole;
    }
  }
  return [...all.values()].map(({ seen, ...series }) => ({ ...series, times: seen.size, people: Math.max(1, Math.round(series.personMinutes / Math.max(1, series.minutes))) }));
}

export type Week = { monday: number; capacity: number; now: Sum; after: Sum };

/** Adds the days up week by week. */
export function weeksOf(days: readonly Day[], settings: Settings): Week[] {
  const perDay = lengthOf(windowsOf(settings));
  const weeks: Week[] = [];
  for (const day of days) {
    const monday = mondayOf(day.day);
    let week = weeks.at(-1);
    if (week?.monday !== monday) {
      week = { monday, capacity: 0, now: nothing(), after: nothing() };
      weeks.push(week);
    }
    if (!day.works) continue;
    week.capacity += perDay;
    add(week.now, day.now);
    add(week.after, day.after);
  }
  return weeks;
}

/** The steps in which a typical week is drawn, in minutes. */
export const SLOT = 15;
/** How often a quarter of an hour is taken, or part of a free piece: 0 never, 1 always. */
export type Habit = { weekday: number; days: number; taken: number[]; free: number[] };

const spansOf = (day: Day, side: "now" | "after"): Span[] => day.entries.flatMap((entry) => entry[side] ? [entry[side] as Span] : []);

/** What an ordinary Monday, Tuesday and so on looks like. */
export function habitsOf(days: readonly Day[], weekdays: readonly number[], side: "now" | "after" = "now"): Habit[] {
  return weekdays.map((weekday) => {
    const mine = days.filter((day) => day.works && weekdayOf(day.day) === weekday);
    const taken: number[] = Array(DAY / SLOT).fill(0);
    const free: number[] = Array(DAY / SLOT).fill(0);
    const count = (slots: number[], spans: readonly Span[]) => {
      for (const [from, until] of spans) for (let slot = Math.round(from / SLOT); slot < Math.round(until / SLOT); slot += 1) slots[slot] += 1 / mine.length;
    };
    for (const day of mine) {
      count(taken, join(spansOf(day, side)));
      count(free, day[side].pieces);
    }
    return { weekday, days: mine.length, taken, free };
  });
}
