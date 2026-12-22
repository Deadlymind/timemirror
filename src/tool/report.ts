export type Meeting = {
  name: string;
  start: number;
  end: number;
  // Only sample titles and our own fallback are translation keys.
  builtIn?: boolean;
};
export type Settings = {
  year: number;
  month: number;
  from: number;
  until: number;
  weekends: boolean;
  cut: number;
  focus: number;
  search: string;
  // Preserve the matches for the language in which a filter was entered.
  matchedKeys?: readonly string[];
};
export const initial: Settings = {
  year: 2025,
  month: -1,
  from: 540,
  until: 1020,
  weekends: false,
  cut: 15,
  focus: 90,
  search: "",
};
export type Range = [number, number];
export const day = 1440;
export const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const weekday = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const date = (minute: number) =>
  new Date(minute * 60000).toISOString().slice(0, 10);
export const time = (m: number) =>
  String(Math.floor(m / 60)).padStart(2, "0") +
  ":" +
  String(m % 60).padStart(2, "0");
export const duration = (minutes: number) =>
  minutes >= 60
    ? Math.floor(minutes / 60) +
      "h" +
      (minutes % 60 ? " " + (minutes % 60) + "m" : "")
    : minutes + "m";
export const stamp = (year: number, month: number, d: number) =>
  Date.UTC(year, month, d) / 60000;
export function meetingYears(events: Meeting[]) {
  const years = new Set<number>();
  // Intervals are half-open. Ending at midnight doesn't book the next day.
  for (const { start, end } of events) {
    years.add(new Date(start * 60000).getUTCFullYear());
    years.add(new Date((end - 1) * 60000).getUTCFullYear());
  }
  return Array.from(years).sort((a, b) => b - a);
}
export function demo() {
  const events: Meeting[] = [];
  for (let d = 0; d < 365; d++) {
    const start = stamp(2025, 0, 1) + d * day,
      w = (d + 2) % 7;
    if (w > 4 || d % 23 === 0) continue;
    const put = (name: string, m: number, length: number) =>
      events.push({ name, builtIn: true, start: start + m, end: start + m + length });
    put("Daily stand-up", 555, 30);
    if (w < 4) put("Project check-in", 630, 60);
    if (d % 5 === 3) put("Portfolio review", 660, 60);
    if (w === 0 || w === 2) put("Sprint planning", 780, 90);
    if (d % 3 !== 0) put("Client call", 885, 45);
    if (d % 4 === 0) put("Design review", 975, 60);
  }
  return events;
}
export function measure(
  ranges: Range[],
  from: number,
  until: number,
  focus: number,
) {
  const blocks: Range[] = [];
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) {
    const start = Math.max(a, from),
      end = Math.min(b, until);
    if (end <= start) continue;
    const last = blocks.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(end, last[1]);
    else blocks.push([start, end]);
  }
  let busy = 0,
    free = 0,
    longest = 0,
    prev = from;
  for (const [a, b] of [...blocks, [until, until]]) {
    busy += b - a;
    if (a - prev >= focus) free += a - prev;
    longest = Math.max(longest, a - prev);
    prev = b;
  }
  return { busy, free, longest, blocks };
}
export function report(
  events: Meeting[],
  opt: Settings,
  translate?: (key: string) => string,
) {
  // The chart stays annual while the summary, ranking and CSV drill into a month.
  const lower = stamp(opt.year, 0, 1),
    upper = stamp(opt.year, 12, 1);
  const selectedFrom = opt.month < 0 ? lower : stamp(opt.year, opt.month, 1);
  const selectedUntil = opt.month < 0 ? upper : stamp(opt.year, opt.month + 1, 1);
  const selected = (d: number) => d >= selectedFrom && d < selectedUntil;
  const slots = new Map<number, Meeting[]>(),
    buckets = Array(12).fill(0) as number[];
  for (let i = lower; i < upper; i += day) {
    const w = (new Date(i * 60000).getUTCDay() + 6) % 7;
    if (w < 5 || opt.weekends) slots.set(i, []);
  }
  const search = opt.search.trim().toLowerCase();
  let count = 0;
  const byName = new Map<string, number>();
  for (const source of events) {
    if (source.end <= lower || source.start >= upper) continue;
    const e = source.builtIn && translate
      ? { ...source, name: translate(source.name) }
      : source;
    if (search && !source.name.toLowerCase().includes(search)) {
      if (!source.builtIn) continue;
      const matched = opt.matchedKeys?.includes(source.name)
        ?? e.name.toLowerCase().includes(search);
      if (!matched) continue;
    }
    let added = false;
    for (
      let d = Math.max(lower, Math.floor(e.start / day) * day);
      d < Math.min(e.end, upper);
      d += day
    ) {
      const meetings = slots.get(d);
      if (!meetings || e.end <= d + opt.from || e.start >= d + opt.until)
        continue;
      meetings.push(e);
      if (selected(d)) added = true;
    }
    if (added) {
      count++;
      byName.set(e.name, (byName.get(e.name) || 0) + 1);
    }
  }
  let busy = 0,
    saved = 0,
    focus = 0,
    extra = 0,
    overlap = 0;
  const rows = [];
  for (const [d, meetings] of slots) {
    const before = measure(
      meetings.map((e) => [e.start - d, e.end - d]),
      opt.from,
      opt.until,
      opt.focus,
    );
    buckets[new Date(d * 60000).getUTCMonth()] += before.busy;
    if (!selected(d)) continue;
    const after = measure(
      meetings.map((e) => [
        e.start - d,
        e.end - d - Math.min(opt.cut, Math.max(0, e.end - e.start - 5)),
      ]),
      opt.from,
      opt.until,
      opt.focus,
    );
    const raw = meetings.reduce(
      (v, e) =>
        v + Math.min(e.end - d, opt.until) - Math.max(e.start - d, opt.from),
      0,
    );
    overlap += raw - before.busy;
    busy += before.busy;
    saved += before.busy - after.busy;
    focus += before.free;
    extra += after.free - before.free;
    rows.push({ d, meetings, before, after });
  }
  return {
    count,
    buckets,
    busy,
    saved,
    focus,
    extra,
    rows,
    overlap,
    capacity: rows.length * (opt.until - opt.from),
    top: Array.from(byName)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6),
  };
}
export function csv(
  data: ReturnType<typeof report>,
  translate: (key: string) => string = (key) => key,
) {
  // Only the headings are for display. Keep the column order, ISO dates
  // and numeric fields identical across languages.
  const headings = [
    "Date",
    "Event count",
    "Booked minutes",
    "Projected booked minutes",
    "Minutes recovered",
    "Focus minutes",
    "Projected focus minutes",
  ].map((key) => {
    const label = translate(key);
    return /[",\r\n]/.test(label) ? '"' + label.replaceAll('"', '""') + '"' : label;
  });
  return [
    headings.join(","),
    ...data.rows.map((r) =>
      [
        date(r.d),
        r.meetings.length,
        r.before.busy,
        r.after.busy,
        r.before.busy - r.after.busy,
        r.before.free,
        r.after.free,
      ].join(","),
    ),
  ].join("\r\n");
}
