// The calendar of somebody who works for a maker of umbrellas. Made up, and
// the same on every visit. The titles are ours, so they can be translated.
import type { Calendar, Meeting } from "./calendar";
import { DAY, dayOf, monthOf, weekdayOf, weekOf } from "./clock";
import type { Group } from "./groups";

export const sampleYear = 2026;
const first = dayOf(sampleYear, 0, 1);
const last = dayOf(sampleYear, 11, 31);
const at = (hour: number, minute = 0) => hour * 60 + minute;
const [MON, TUE, WED, THU, FRI] = [0, 1, 2, 3, 4];

/** Nobody plans anything on these days. */
const holidays: readonly (readonly [month: number, from: number, until: number])[] = [
  [0, 1, 2],
  [3, 3, 6],
  [4, 14, 15],
  [7, 10, 21],
  [11, 24, 31],
];

function work(): Meeting[] {
  const list: Meeting[] = [];
  const put = (day: number, title: string, start: number, length: number, people: number, organiser: string) => list.push({ title, ours: true, start: day * DAY + start, end: day * DAY + start + length, people, organiser });
  for (let day = first; day <= last; day += 1) {
    const weekday = weekdayOf(day);
    if (weekday > FRI || isHoliday(day)) continue;
    const week = weekOf(day);
    const date = day - dayOf(sampleYear, monthOf(day), 1) + 1;
    // The autumn is when everybody suddenly needs an umbrella.
    const season = week >= 36 && week <= 47;

    put(day, "Daily stand-up", at(10, 30), 30, 9, "Robin");
    if (weekday === MON) put(day, "Weather briefing", at(9), 30, 12, "Noor");
    if ((weekday === MON || weekday === WED) && week >= 9) put(day, "Stand-up follow-up", at(11, 30), 30, 4, "Robin");
    if (weekday === MON && week % 2 === 0) put(day, "Sprint planning", at(13), 90, 7, "Robin");
    if (weekday === TUE && date <= 7) put(day, "Portfolio review", at(15, 30), 120, 11, "Ida");
    else if (weekday === TUE) put(day, "Handle committee", at(15, 30), 90, 8, "Ida");
    if (weekday === TUE || weekday === THU) put(day, "Client call", at(14), 60, 4, "Milan");
    if (season && weekday === FRI) put(day, "Client call", at(11, 15), 45, 4, "Milan");
    if ((weekday === TUE || weekday === THU) && week >= 10 && week <= 17) put(day, "Interview", at(11, 15), 45, 3, "Noor");
    if (weekday === WED) put(day, "Design review", at(15), 90, 6, "Ida");
    if (season && weekday === MON) put(day, "Design review", at(15), 60, 6, "Ida");
    if (weekday === MON || weekday === THU) put(day, "Project check-in", at(16), 30, 5, "Robin");
    if (weekday === THU && week >= 38 && week <= 47) put(day, "Budget rehearsal", at(9), 60, 5, "Noor");
    if (weekday === FRI) put(day, "One-to-one with Robin", at(9, 30), 45, 2, "Robin");
    if (weekday === FRI && date > 21) put(day, "Meeting about meetings", at(13), 60, 14, "Ida");
    if (weekday === FRI && week % 3 === 0) put(day, "Friday demo", at(15), 60, 10, "Milan");
    if (weekday === WED && week % 2 === 0) put(day, "Call with Auckland", at(20), 60, 4, "Milan");
  }
  return list;
}

function home(): Meeting[] {
  const list: Meeting[] = [];
  for (let day = first; day <= last; day += 1) {
    const weekday = weekdayOf(day);
    const holiday = isHoliday(day);
    const put = (title: string, start: number, length: number) => list.push({ title, ours: true, start: day * DAY + start, end: day * DAY + start + length });
    if (!holiday && (weekday === TUE || weekday === FRI)) put("Swim before work", at(6, 45), 60);
    if (!holiday && weekday === THU) put("Choir rehearsal", at(18, 30), 90);
  }
  return list;
}

function isHoliday(day: number): boolean {
  const month = monthOf(day);
  const date = day - dayOf(sampleYear, month, 1) + 1;
  return holidays.some(([one, from, until]) => one === month && date >= from && date <= until);
}

export function sampleCalendars(): Calendar[] {
  const daysOff: number[] = [];
  for (let day = first; day <= last; day += 1) if (isHoliday(day)) daysOff.push(day);
  return [
    { id: "sample-work", name: "Work", ours: true, on: true, meetings: work(), daysOff, skipped: 0 },
    { id: "sample-private", name: "Private", ours: true, on: true, meetings: home(), daysOff: [], skipped: 0 },
  ];
}

export const sampleGroups = (): Group[] => [
  {
    id: "sample-clients",
    name: "Clients",
    ours: true,
    rules: [
      { by: "title", text: "client" },
      { by: "title", text: "Auckland" },
    ],
    budget: 180,
  },
  {
    id: "sample-team",
    name: "Team",
    ours: true,
    rules: [
      { by: "title", text: "stand-up" },
      { by: "title", text: "sprint" },
      { by: "title", text: "check-in" },
      { by: "title", text: "one-to-one" },
      { by: "title", text: "briefing" },
    ],
    budget: 300,
  },
  {
    id: "sample-reviews",
    name: "Reviews and committees",
    ours: true,
    rules: [
      { by: "title", text: "review" },
      { by: "title", text: "committee" },
      { by: "title", text: "meetings" },
      { by: "title", text: "demo" },
    ],
    budget: 240,
  },
];

/** The week the home page and the editor open with: 16 to 20 March. */
export const sampleDay = dayOf(sampleYear, 2, 16);
