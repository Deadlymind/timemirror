// Sorts meetings into kinds the visitor names, by simple rules. The first
// group that fits gets the meeting, so the shares always add up.
import type { Meeting, Placed } from "./calendar";
import type { Day, Series } from "./analyse";
import { join, lengthOf } from "./pieces";

export type By = "title" | "organiser" | "colour" | "calendar";
export type Rule = {
  by: By;
  text: string;
  /** The word is one of ours, so it can be shown translated. */
  ours?: boolean;
};
export type Group = {
  id: string;
  name: string;
  /** The name is one of ours, so it can be translated. */
  ours?: boolean;
  rules: Rule[];
  /** Minutes a week it may take, 0 for no limit. */
  budget: number;
};

/** Without accents and capitals: "Réunion" and "reunion" are the same word. */
export const plain = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** What a rule looks at. A title of ours is found in English and in the language on screen. */
function textsOf(by: By, { meeting, calendar }: Placed, calendars: readonly string[], shown: (meeting: Meeting) => string): string[] {
  if (by === "organiser") return [meeting.organiser ?? ""];
  if (by === "colour") return [meeting.colour ?? ""];
  if (by === "calendar") return [calendars[calendar] ?? ""];
  return meeting.ours ? [meeting.title, shown(meeting)] : [meeting.title];
}

export function fits(rules: readonly Rule[], placed: Placed, calendars: readonly string[], shown: (meeting: Meeting) => string): boolean {
  return rules.some(({ by, text }) => {
    const wanted = plain(text);
    if (!wanted) return false;
    const found = textsOf(by, placed, calendars, shown).map(plain);
    // Titles and names contain the word. A colour or a calendar is picked from a list, so it is the same or not.
    return by === "title" || by === "organiser" ? found.some((one) => one.includes(wanted)) : found.includes(wanted);
  });
}

/** Gives every meeting the index of its group, or -1. Remembers the answer, since a year holds many repeats. */
export function sorter(groups: readonly Group[], calendars: readonly string[], shown: (meeting: Meeting) => string): (placed: Placed) => number {
  const known = new Map<string, number>();
  return (placed) => {
    const { organiser, colour } = placed.meeting;
    const id = [placed.key, organiser, colour, placed.calendar].join("\n");
    let index = known.get(id);
    if (index === undefined) {
      index = groups.findIndex((group) => fits(group.rules, placed, calendars, shown));
      known.set(id, index);
    }
    return index;
  };
}

export type Share = {
  /** -1 for everything no rule fits. */
  group: number;
  meetings: number;
  /** Full length of its meetings. Time that overlaps inside the group counts once. */
  minutes: number;
  hours: number[];
  /** Minutes on each day it takes place, by day number. */
  days: Map<number, { minutes: number; meetings: number }>;
};

export function sharesOf(days: readonly Day[], groupOf: (placed: Placed) => number, count: number): Share[] {
  const shares: Share[] = Array.from({ length: count + 1 }, (_, index) => ({ group: index < count ? index : -1, meetings: 0, minutes: 0, hours: Array(24).fill(0), days: new Map() }));
  const seen = new Set<Placed>();
  for (const { day, works, entries } of days) {
    if (!works) continue;
    const parts = new Map<number, Day["entries"]>();
    for (const entry of entries) {
      const index = groupOf(entry.placed);
      parts.set(index, [...(parts.get(index) ?? []), entry]);
    }
    for (const [index, list] of parts) {
      const share = shares[index < 0 ? count : index];
      const joined = join(list.map((entry) => entry.now));
      const minutes = lengthOf(joined);
      share.minutes += minutes;
      share.days.set(day, { minutes, meetings: list.length });
      for (const { placed } of list) {
        if (seen.has(placed)) continue;
        seen.add(placed);
        share.meetings += 1;
      }
      for (const [from, until] of joined) {
        for (let at = from; at < until; ) {
          const hour = Math.floor(at / 60);
          const next = Math.min(until, (hour + 1) * 60);
          share.hours[hour] += next - at;
          at = next;
        }
      }
    }
  }
  return shares;
}

/** Words that hold many hours and belong to no group yet: a start for a rule. A word that stands in one title only gives way to the whole title. */
export function suggest(series: readonly Series[], groupOf: (placed: Placed) => number, titleOf: (series: Series) => string, limit = 6): { word: string; minutes: number }[] {
  const open = series.filter((one) => groupOf(one.sample) < 0);
  const whole = open.reduce((sum, { minutes }) => sum + minutes, 0);
  const words = new Map<string, { word: string; minutes: number; keys: Set<string> }>();
  for (const one of open) {
    const title = titleOf(one).trim();
    for (const word of new Set([title, ...(title.match(/[\p{L}\p{M}][\p{L}\p{M}'’-]{3,}/gu) ?? [])])) {
      const id = plain(word);
      const entry = words.get(id) ?? { word, minutes: 0, keys: new Set<string>() };
      if (entry.keys.has(one.key)) continue;
      entry.minutes += one.minutes;
      entry.keys.add(one.key);
      words.set(id, entry);
    }
  }
  const taken = new Set<string>();
  const found: { word: string; minutes: number }[] = [];
  // Words shared by several titles first, then single titles, each with the most hours in front.
  const order = [...words.values()].sort((a, b) => Number(b.keys.size > 1) - Number(a.keys.size > 1) || b.minutes - a.minutes || b.word.length - a.word.length || a.word.localeCompare(b.word));
  for (const { word, minutes, keys } of order) {
    if (found.length === limit) break;
    if (minutes < whole * 0.03 || word.length > 60 || [...keys].every((key) => taken.has(key))) continue;
    for (const key of keys) taken.add(key);
    found.push({ word, minutes });
  }
  return found;
}
