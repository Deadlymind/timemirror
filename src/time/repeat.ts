// Writes out the dates of a repeat rule (RFC 5545, RRULE). It works on the
// clock of the series, in minutes, and knows nothing about time zones: nine
// o'clock every Monday stays nine o'clock when the clocks change.
import { DAY, dateOf, dayOf, monthOf, weekdayOf, yearOf } from "./clock";

type Numbers = number | number[];
/** A rule as the parser hands it over. A list with one entry comes without its list. */
export type Recur = {
  freq?: string;
  interval?: number;
  count?: number;
  until?: string;
  /** The first day of the week, 1 for Sunday. */
  wkst?: number;
  byday?: string | string[];
  bymonth?: Numbers;
  byweekno?: Numbers;
  byyearday?: Numbers;
  bymonthday?: Numbers;
  byhour?: Numbers;
  byminute?: Numbers;
  bysetpos?: Numbers;
};

/** It repeats more often than anyone could mean. */
export class TooOften extends Error {}
/** Periods to look at before giving up on a rule that never fits. */
const farthest = 5_000_000;

const names = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
const listOf = <Item>(value: Item | Item[] | undefined): Item[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const sorted = (value: Numbers | undefined): number[] => [...listOf(value)].sort((a, b) => a - b);
/** An empty list lets everything through. Numbers below zero count from the back: -1 is the last one. */
const allows = (wanted: readonly number[], place: number, size: number): boolean => !wanted.length || wanted.includes(place) || wanted.includes(place - size - 1);

/** The number of a week and how many its year has. A week belongs to the year that holds most of it. */
function weekIn(day: number, weekStart: number): [number: number, weeks: number] {
  const middle = day - ((weekdayOf(day) - weekStart + 7) % 7) + 3;
  const january = dayOf(yearOf(middle), 0, 1);
  const first = january + ((middle - january) % 7);
  return [(middle - first) / 7 + 1, Math.ceil((dayOf(yearOf(middle) + 1, 0, 1) - first) / 7)];
}

/** Says which days fit a rule. `from` and `until` are the month or the year in which "the second Monday" is counted. */
function filter(recur: Recur, first: number, weekStart: number): (day: number, from: number, until: number) => boolean {
  const numbered = (recur.freq === "YEARLY" || recur.freq === "MONTHLY") && recur.byweekno === undefined;
  const months = listOf(recur.bymonth);
  const weeks = listOf(recur.byweekno);
  const yearDays = listOf(recur.byyearday);
  let dates = listOf(recur.bymonthday);
  let days = listOf(recur.byday).map((text) => ({ weekday: names.indexOf(text.slice(-2)), nth: numbered ? Number.parseInt(text, 10) || 0 : 0 }));
  // What the rule leaves open is as it was on the first date.
  if (!days.length && !dates.length && !yearDays.length) {
    if (recur.freq === "WEEKLY" || weeks.length) days = [{ weekday: weekdayOf(first), nth: 0 }];
    else if (numbered) dates = [dateOf(first).getUTCDate()];
  }
  return (day, from, until) => {
    if (days.length && !days.some(({ weekday, nth }) => weekday === weekdayOf(day) && (!nth || nth === Math.floor((day - from) / 7) + 1 || nth === -Math.floor((until - 1 - day) / 7) - 1))) return false;
    if (months.length && !months.includes(monthOf(day) + 1)) return false;
    const year = yearOf(day);
    if (dates.length && !allows(dates, dateOf(day).getUTCDate(), dayOf(year, monthOf(day) + 1, 1) - dayOf(year, monthOf(day), 1))) return false;
    if (yearDays.length && !allows(yearDays, day - dayOf(year, 0, 1) + 1, dayOf(year + 1, 0, 1) - dayOf(year, 0, 1))) return false;
    return !weeks.length || allows(weeks, ...weekIn(day, weekStart));
  };
}

/**
 * Every date of a rule from `start` up to `end`, in order. Those before 1970
 * are only written out when the rule counts them. The last date in the rule
 * itself is not looked at: only the caller knows which zone it is written in.
 */
export function* datesOf(recur: Recur, start: number, end: number): Generator<number, void> {
  const { freq } = recur;
  const interval = Math.max(1, recur.interval ?? 1);
  const first = Math.floor(start / DAY);
  const year = yearOf(first);
  const weekStart = ((recur.wkst ?? 2) + 5) % 7;
  const week = first - ((weekdayOf(first) - weekStart + 7) % 7);
  const fits = filter(recur, first, weekStart);
  const hours = sorted(recur.byhour);
  const minutes = sorted(recur.byminute);
  const ownMinutes = minutes.length ? minutes : [start - Math.floor(start / 60) * 60];
  const times = (hours.length ? hours : [Math.floor((start - first * DAY) / 60)]).flatMap((hour) => ownMinutes.map((minute) => hour * 60 + minute));

  /** All dates between two days. */
  const inside = (from: number, until: number): number[] => {
    const found: number[] = [];
    for (let day = from; day < until; day += 1) if (fits(day, from, until)) for (const time of times) found.push(day * DAY + time);
    return found;
  };
  /** The dates of one hour or one minute. */
  const within = (at: number, found: readonly number[]): readonly number[] => {
    const day = Math.floor(at / DAY);
    return fits(day, day, day + 1) && (!hours.length || hours.includes(Math.floor((at - day * DAY) / 60))) ? found : [];
  };

  // The rule goes from one period to the next: `begin` says where one starts, `set` which dates are in it.
  let begin: (index: number) => number;
  let set: (index: number) => readonly number[];
  if (freq === "YEARLY") {
    const open = [recur.bymonth, recur.byweekno, recur.byyearday, recur.bymonthday, recur.byday].every((part) => part === undefined);
    const months = open ? [monthOf(first) + 1] : sorted(recur.bymonth);
    begin = (index) => dayOf(year + index, 0, 1) * DAY;
    set = (index) => (months.length ? months.flatMap((month) => inside(dayOf(year + index, month - 1, 1), dayOf(year + index, month, 1))) : inside(dayOf(year + index, 0, 1), dayOf(year + index + 1, 0, 1)));
  } else if (freq === "MONTHLY") {
    begin = (index) => dayOf(year, monthOf(first) + index, 1) * DAY;
    set = (index) => inside(dayOf(year, monthOf(first) + index, 1), dayOf(year, monthOf(first) + index + 1, 1));
  } else if (freq === "WEEKLY") {
    begin = (index) => (week + index * 7) * DAY;
    set = (index) => inside(week + index * 7, week + index * 7 + 7);
  } else if (freq === "DAILY") {
    begin = (index) => (first + index) * DAY;
    set = (index) => inside(first + index, first + index + 1);
  } else if (freq === "HOURLY") {
    begin = (index) => (Math.floor(start / 60) + index) * 60;
    set = (index) => within(begin(index), ownMinutes.map((minute) => begin(index) + minute));
  } else if (freq === "MINUTELY") {
    begin = (index) => start + index;
    set = (index) => (!minutes.length || minutes.includes(begin(index) - Math.floor(begin(index) / 60) * 60) ? within(begin(index), [begin(index)]) : []);
  } else throw new TooOften();

  const positions = listOf(recur.bysetpos);
  let left = recur.count === undefined ? Number.POSITIVE_INFINITY : Math.max(1, recur.count);
  let index = 0;
  // Nobody asks for the time before 1970, so a rule without a count begins there. Only years and months differ in length.
  if (left === Number.POSITIVE_INFINITY && begin(0) < 0) {
    if (freq === "YEARLY" || freq === "MONTHLY") while (begin(index + interval) < 0) index += interval;
    else index = Math.floor(-begin(0) / (begin(interval) - begin(0))) * interval;
  }
  for (let tries = 0; begin(index) <= end; index += interval, tries += 1) {
    if (tries > farthest) throw new TooOften();
    const found = set(index);
    for (const [place, at] of found.entries()) {
      if (at < start || !allows(positions, place + 1, found.length)) continue;
      if (at > end) return;
      yield at;
      left -= 1;
      if (!left) return;
    }
  }
}
