// What a visitor should know about a calendar that was read: what is in it,
// and what was left out.
import { t } from "@/i18n";
import type { Calendar } from "@/time/calendar";
import { called, type Words } from "@/words";

const list = (names: readonly string[], most = 3) => (names.length > most ? `${names.slice(0, most).join(", ")} …` : names.join(", "));

/** "118 timed events, 4 days off, 3 entries left out, repeats through 2027" */
export function contentsOf(words: Words, { meetings, daysOff, skipped, through }: Calendar): string {
  return [
    ...(meetings.length || !daysOff.length ? [words.count(meetings.length, "{count} timed event", "{count} timed events")] : []),
    ...(daysOff.length ? [words.count(daysOff.length, "{count} day off", "{count} days off")] : []),
    ...(skipped ? [words.count(skipped, "{count} entry left out", "{count} entries left out")] : []),
    ...(through ? [t("repeats through {year}", { year: words.year(through) })] : []),
  ].join(", ");
}

/** What is not as the visitor would expect it, a sentence for each. */
export function warningsOf({ endless = [], strange = [] }: Calendar): string[] {
  return [
    ...(endless.length ? [t("Left out, because it repeats every few minutes: {names}.", { names: list(endless) })] : []),
    ...(strange.length ? [t("Unknown time zone: {names}. These meetings stand at the time written in the file.", { names: list(strange) })] : []),
  ];
}

/** Both, one after the other. With several calendars each of them is named. */
export function notesOn(words: Words, calendar: Calendar, named: boolean): string[] {
  const contents = contentsOf(words, calendar);
  return [named ? `${called(calendar)}: ${contents}` : contents, ...warningsOf(calendar)];
}
