/** What a visitor is told when a file cannot be used, and what helps. Shared with the worker. */
export const messages = {
  other: "This file is not a calendar. Choose an iCalendar file, its name usually ends in .ics.",
  nothing: "This file is empty. Export the calendar again.",
  page: "This is a web page, not a calendar. That happens when an address asks for a sign-in: download the calendar again while you are signed in.",
  table: "This is a table, not a calendar. Export the calendar as iCalendar (.ics) instead of CSV.",
  cut: "This calendar breaks off in the middle of an entry. Download it again.",
  many: "This calendar has too many occurrences. Export a shorter time range.",
  empty: "There is nothing in this calendar that takes time: no meetings with a start and an end, and no whole days marked as busy.",
  archive: "There is no iCalendar file in this archive.",
  failed: "Could not open this file. Export it as an iCalendar file.",
  large: "This file is larger than 40 MB. Export a shorter time range.",
} as const;
