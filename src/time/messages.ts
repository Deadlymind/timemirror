/** What a visitor is told when a file cannot be used. Shared with the worker. */
export const messages = {
  other: "Choose an iCalendar (.ics) file.",
  many: "This calendar has too many occurrences. Export a shorter time range.",
  empty: "We couldn’t find any timed events marked as busy. Try a calendar with meetings.",
  failed: "Could not open calendar. Export it as an iCalendar file.",
  large: "This file is larger than 40 MB. Export a shorter time range.",
} as const;
