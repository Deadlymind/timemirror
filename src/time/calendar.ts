// The shape of a calendar once it has been read, and the questions a visitor asks it.
import { DAY } from "./clock";
import { type Span, without } from "./pieces";

export type Meeting = {
  title: string;
  /** Minutes since 1970, on the clock of this device. */
  start: number;
  end: number;
  /** Everyone invited, and whoever invited them. Missing when the file does not say. */
  people?: number;
  organiser?: string;
  /** The colour or category the file gives it. */
  colour?: string;
  /** The title is one of ours, so it can be translated. */
  ours?: boolean;
};

export type Calendar = {
  id: string;
  name: string;
  /** The name is one of ours, so it can be translated. */
  ours?: boolean;
  /** Switched on: its meetings count. */
  on: boolean;
  meetings: Meeting[];
  /** Days marked as busy from morning to night, such as holidays. */
  daysOff: number[];
  /** Entries left out: all-day notes, cancelled, declined or without a length. */
  skipped: number;
  /** Repeating meetings were followed up to the end of this year. */
  through?: number;
  /** Titles of series that were left out because they repeat every few minutes. */
  endless?: string[];
  /** Time zones nobody knows. Their meetings stand at the time that is written in the file. */
  strange?: string[];
};

export type Settings = {
  /** Working hours, in minutes of the day. */
  from: number;
  until: number;
  /** A break that is neither work nor free time. */
  pause: Span | null;
  /** Working days, 0 for Monday. */
  weekdays: readonly number[];
  /** The weekday a week begins with. */
  weekStart: number;
  /** The shortest free stretch that counts as one piece, in minutes. */
  least: number;
  /** Take days off out of the working time. */
  leaveOut: boolean;
};
export const standard: Settings = { from: 540, until: 1020, pause: null, weekdays: [0, 1, 2, 3, 4], weekStart: 0, least: 60, leaveOut: true };

/** The working hours of a day without the break, wherever in them it lies. */
export const windowsOf = ({ from, until, pause }: Pick<Settings, "from" | "until" | "pause">): Span[] => without([[from, until]], pause ? [pause] : []);

/** What would happen to a meeting: half as long, only every other time, or gone. */
export type Change = "half" | "alternate" | "out";
export type WhatIf = {
  /** Every meeting without a change of its own ends this many minutes earlier. */
  cut: number;
  changes: ReadonlyMap<string, Change>;
};
export const asItIs: WhatIf = { cut: 0, changes: new Map() };

/** Meetings with the same title are one series, whatever file or invitation they come from. */
export const keyOf = (title: string): string => title.trim().replace(/\s+/g, " ").toLowerCase();

/** A meeting with its series, and its place in it: 0 for the first one ever. */
export type Placed = { meeting: Meeting; key: string; turn: number; calendar: number };

/** Everything in the calendars that are switched on, in order of time. A meeting that stands in two of them counts once. */
export function gather(calendars: readonly Calendar[]): { placed: Placed[]; daysOff: ReadonlySet<number> } {
  const daysOff = new Set<number>();
  const placed: Placed[] = [];
  const known = new Set<string>();
  calendars.forEach((calendar, index) => {
    if (!calendar.on) return;
    for (const day of calendar.daysOff) daysOff.add(day);
    for (const meeting of calendar.meetings) {
      const key = keyOf(meeting.title);
      const id = `${meeting.start}/${meeting.end}/${key}`;
      if (known.has(id)) continue;
      known.add(id);
      placed.push({ meeting, key, turn: 0, calendar: index });
    }
  });
  placed.sort((a, b) => a.meeting.start - b.meeting.start || a.meeting.end - b.meeting.end);
  const turns = new Map<string, number>();
  for (const one of placed) {
    one.turn = turns.get(one.key) ?? 0;
    turns.set(one.key, one.turn + 1);
  }
  return { placed, daysOff };
}

/** When a meeting would end after the change, or undefined when it would not take place. */
export function endAfter({ meeting, key, turn }: Placed, { cut, changes }: WhatIf): number | undefined {
  const { start, end } = meeting;
  const length = end - start;
  const change = changes.get(key);
  if (change === "out" || (change === "alternate" && turn % 2 === 1)) return undefined;
  if (change === "alternate") return end;
  // Never below five minutes, and halves end on a multiple of five.
  if (change === "half") return start + Math.max(Math.min(5, length), Math.round(length / 10) * 5);
  return end - Math.min(cut, Math.max(0, length - 5));
}

/** Years with a meeting or a day off in them, latest first. A meeting that ends at midnight does not reach into the next day. */
export function yearsOf(calendars: readonly Calendar[]): number[] {
  const years = new Set<number>();
  for (const { meetings, daysOff } of calendars) {
    for (const day of daysOff) years.add(new Date(day * DAY * 60_000).getUTCFullYear());
    for (const { start, end } of meetings) {
      years.add(new Date(start * 60_000).getUTCFullYear());
      years.add(new Date((end - 1) * 60_000).getUTCFullYear());
    }
  }
  return [...years].sort((a, b) => b - a);
}

/** The first and the last day a meeting touches. */
export const daysOfMeeting = ({ start, end }: Meeting): readonly [number, number] => [Math.floor(start / DAY), Math.floor((end - 1) / DAY)];
