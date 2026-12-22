// Reads an iCalendar file into plain meetings: repeats written out, every time
// on the clock of this device. Each entry is read on its own, so one that is
// broken is left out instead of taking the whole calendar with it.
import ICAL from "ical.js";
import type { Calendar, Meeting } from "./calendar";
import { DAY, dayOf, isoDate, minuteOf } from "./clock";
import { messages } from "./messages";
import { datesOf, type Recur, TooOften } from "./repeat";
import { device, greenwich, momentAt, type Turn, type Zone, wallAt, zoneNamed, zoneOf } from "./zones";

/** Words for the visitor. Any other error could quote lines of a private calendar. */
export class CalendarError extends Error {}

/** Meetings in one file: enough for thirty daily series over twenty years. */
const LIMIT = 250_000;
/** Dates of one series. A daily one since 1970 has fewer, a reminder every quarter of an hour reaches them within a year. */
const MOST = 25_000;
/** Longer than a month is a note, not a meeting. */
const LONGEST = 31 * DAY;

// ---- Lines ----------------------------------------------------------------

const ofEvents = new Set("UID SUMMARY DTSTART DTEND DURATION RRULE RDATE EXDATE RECURRENCE-ID STATUS TRANSP ORGANIZER ATTENDEE COLOR CATEGORIES X-MICROSOFT-CDO-BUSYSTATUS".split(" "));
const ofZones = new Set("BEGIN END TZID DTSTART TZOFFSETFROM TZOFFSETTO RRULE RDATE".split(" "));

type Sifted = { name: string; zones: string[]; events: string[]; /** The file ends in the middle of an entry. */ cut: boolean };

/** Takes the few lines that matter. Descriptions, links and alarms are never even parsed. */
export function sift(raw: string): Sifted | undefined {
  const lines: string[] = [];
  for (const line of raw.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/)) {
    if ((line[0] === " " || line[0] === "\t") && lines.length) lines[lines.length - 1] += line.slice(1);
    else if (line) lines.push(line);
  }
  if (!lines.some((line) => /^BEGIN:VCALENDAR\s*$/i.test(line))) return undefined;
  const zones: string[] = [];
  const events: string[] = [];
  let name = "";
  let block: string[] | undefined;
  let kind = "";
  // Alarms and other parts inside an event.
  let inner = 0;
  for (const line of lines) {
    const mark = line.search(/[:;]/);
    if (mark < 1) continue;
    const key = line.slice(0, mark).toUpperCase();
    const value = line.slice(mark + 1).trim().toUpperCase();
    if (!block) {
      if (key === "BEGIN" && (value === "VEVENT" || value === "VTIMEZONE")) {
        kind = value;
        block = [];
        inner = 0;
      } else if ((key === "X-WR-CALNAME" || key === "NAME") && !name) name = line.slice(line.indexOf(":") + 1).replace(/\\([,;\\])/g, "$1").trim();
      continue;
    }
    if (key === "END" && value === kind && !inner) {
      (kind === "VEVENT" ? events : zones).push([`BEGIN:${kind}`, ...block, `END:${kind}`].join("\r\n"));
      block = undefined;
    } else if (kind === "VTIMEZONE") {
      if (ofZones.has(key)) block.push(line);
    } else if (key === "BEGIN") inner += 1;
    else if (key === "END") inner -= 1;
    else if (!inner && ofEvents.has(key)) block.push(line);
  }
  return { name, zones, events, cut: block !== undefined };
}

// ---- Values ---------------------------------------------------------------

/** What the parser makes of a line, and of everything between BEGIN and END. */
type Property = [name: string, parameters: Record<string, string | string[] | undefined>, type: string, ...values: unknown[]];
type Block = [name: string, properties: Property[], parts: Block[]];

const parse = (text: string): Block => ICAL.parse(text) as unknown as Block;
const all = (block: Block, name: string): Property[] => block[1].filter(([key]) => key === name);
const one = (block: Block, name: string): Property | undefined => block[1].find(([key]) => key === name);
const textOf = (block: Block, name: string): string => String(one(block, name)?.[3] ?? "").trim();
const about = ([, parameters]: Property, name: string): string => String(parameters[name] ?? "").trim();
const rulesOf = (block: Block): Recur[] => all(block, "rrule").flatMap(([, , , value]) => ((value as Recur).freq ? [value as Recur] : []));

/** A time the way it stands in the file: a day, or minutes on some clock. */
type Written = { wall: number; whole: boolean; utc: boolean };

function written(value: unknown): Written {
  // Dates without a time come as "2026-03-16", or with an empty time when the file forgot to say so.
  const parts = /^(\d{4})-(\d\d)-(\d\d)(?:T(?:::|(\d\d):(\d\d):\d*(Z?)))?$/.exec(String(value));
  if (!parts) throw new Error("no time");
  const day = dayOf(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  if (isoDate(day) !== parts[0].slice(0, 10)) throw new Error("no such day");
  return { wall: day * DAY + Number(parts[4] ?? 0) * 60 + Number(parts[5] ?? 0), whole: parts[4] === undefined, utc: parts[6] === "Z" };
}

/** A length such as "P1DT2H", in days and minutes. */
function lengthIn(value: string): { days: number; minutes: number } | undefined {
  const parts = /^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:\d+S)?)?$/i.exec(value);
  if (!parts) return undefined;
  const [weeks, days, hours, minutes] = parts.slice(1).map((part) => Number(part ?? 0));
  return { days: weeks * 7 + days, minutes: hours * 60 + minutes };
}

/** The zones that the file describes, and those it only names. */
function clocks(texts: readonly string[], here: Zone, end: number) {
  const described = new Map<string, Zone>();
  for (const text of texts) {
    try {
      const block = parse(text);
      const turns = block[2].map((part): Turn => {
        const [from, to] = ["tzoffsetfrom", "tzoffsetto"].map((name) => {
          const parts = /^([+-])(\d\d):(\d\d)/.exec(textOf(part, name));
          if (!parts) throw new Error("no offset");
          return (parts[1] === "-" ? -1 : 1) * (Number(parts[2]) * 60 + Number(parts[3]));
        });
        const rules = rulesOf(part);
        const until = rules[0]?.until === undefined ? undefined : written(rules[0].until);
        return { at: written(one(part, "dtstart")?.[3]).wall, from, to, rules, more: all(part, "rdate").flatMap(([, , , ...values]) => values.map((value) => written(value).wall)), until: until && (until.utc ? until.wall : until.wall - from) };
      });
      const zone = zoneOf(turns, end);
      if (zone) described.set(textOf(block, "tzid"), zone);
    } catch {
      // The name of the zone may still say enough.
    }
  }
  const known = new Map<string, Zone>();
  const strange = new Set<string>();
  const named = (name: string): Zone => {
    let zone = known.get(name);
    if (!zone) {
      // Descriptions of well-known zones are often cut down to a single year. Other names mean what the file says.
      zone = (name.includes("/") ? zoneNamed(name) : undefined) ?? described.get(name) ?? zoneNamed(name);
      if (!zone) strange.add(name);
      zone ??= here;
      known.set(name, zone);
    }
    return zone;
  };
  return { named, strange };
}

// ---- Entries --------------------------------------------------------------

const address = (value: unknown): string => String(value).replace(/^mailto:/i, "").trim().toLowerCase();

/** Cancelled, marked as free, or turned down by the owner of the calendar. */
function isIdle(block: Block, owner: string): boolean {
  if (/^cancelled$/i.test(textOf(block, "status")) || /^transparent$/i.test(textOf(block, "transp")) || /^free$/i.test(textOf(block, "x-microsoft-cdo-busystatus"))) return true;
  return owner !== "" && all(block, "attendee").some((guest) => /^declined$/i.test(about(guest, "partstat")) && address(guest[3]) === owner);
}

/** Everyone who is there: rooms are not, and neither is who said no. */
function peopleOf(block: Block): { people?: number; organiser?: string } {
  const there = new Set<string>();
  const away = new Set<string>();
  for (const guest of all(block, "attendee")) {
    if (/^(room|resource)$/i.test(about(guest, "cutype"))) continue;
    (/^(declined|delegated)$/i.test(about(guest, "partstat")) ? away : there).add(address(guest[3]));
  }
  const host = one(block, "organizer");
  const mail = host ? address(host[3]) : "";
  if (mail && there.size + away.size && !away.has(mail)) there.add(mail);
  return { people: there.size || undefined, organiser: host && (about(host, "cn") || mail || undefined) };
}

function detailsOf(block: Block): Omit<Meeting, "start" | "end"> {
  const title = textOf(block, "summary");
  const colour = textOf(block, "color") || textOf(block, "categories") || undefined;
  return title ? { title, colour, ...peopleOf(block) } : { title: "Untitled event", ours: true, colour, ...peopleOf(block) };
}

/** Many calendars leave the mark out for ordinary all-day notes, so it has to be there. */
const isBusy = (block: Block): boolean => /^opaque$/i.test(textOf(block, "transp")) || /^(oof|busy)$/i.test(textOf(block, "x-microsoft-cdo-busystatus"));

/** A date that is named in order to be moved or left out: exactly, or only by its day. */
type Mark = { wall: number; byDay: boolean };
const hits = ({ wall, byDay }: Mark, at: number): boolean => wall === (byDay ? at - minuteOf(at) : at);

/** What an entry says, on the clock of its own zone. */
type Entry = {
  block: Block;
  details: Omit<Meeting, "start" | "end">;
  idle: boolean;
  /** It takes whole days. */
  whole: boolean;
  zone: Zone;
  start: number;
  /** From start to end, on the wall. */
  length: number;
  /** The same in real time, if the file says so. */
  real?: number;
};

/** What a file holds that is no calendar. */
function reasonFor(raw: string): string {
  if (!raw.trim()) return messages.nothing;
  if (/^\s*<(!doctype|html|\?xml)/i.test(raw)) return messages.page;
  const [first, second = 0] = raw.trim().split(/\r?\n/, 2).map((line) => line.split(/[,;\t]/).length);
  return first > 2 || (first === 2 && second === 2) ? messages.table : messages.other;
}

export type Reading = Pick<Calendar, "name" | "meetings" | "daysOff" | "skipped" | "through" | "endless" | "strange">;

/** `through` is the last year in which repeats are followed, `here` the clock on which meetings are written down. */
export function readCalendar(raw: string, through: number, tell: (done: number, all: number) => void = () => undefined, here: Zone = device): Reading {
  const found = sift(raw);
  if (!found) throw new CalendarError(reasonFor(raw));
  const { name, zones, events, cut } = found;
  const end = dayOf(through + 1, 0, 1) * DAY - 1;
  const { named, strange } = clocks(zones, here, end + DAY);

  /** A time in a property, and the zone it is in. One without a zone belongs where the device is, or its series. */
  const timeIn = (property: Property, value: unknown, otherwise: Zone): Written & { zone: Zone } => {
    const time = written(value);
    const zone = about(property, "tzid");
    return { ...time, zone: time.utc ? greenwich : zone && !time.whole ? named(zone) : otherwise };
  };
  const onClockOf = (zone: Zone, time: Written & { zone: Zone }): number => (time.whole || time.zone === zone ? time.wall : wallAt(zone, momentAt(time.zone, time.wall)));

  const owner = /^[^@\s]+@[^@\s]+$/.test(name) ? name.toLowerCase() : "";
  const entryOf = (block: Block): Entry => {
    const from = one(block, "dtstart");
    if (!from) throw new Error("no start");
    const { wall: start, whole, zone } = timeIn(from, from[3], here);
    const until = one(block, "dtend");
    const lasts = lengthIn(textOf(block, "duration"));
    let length = lasts ? lasts.days * DAY + lasts.minutes : 0;
    if (until) length = onClockOf(zone, timeIn(until, until[3], zone)) - start;
    if (whole) length = Math.max(DAY, Math.floor(length / DAY) * DAY);
    return { block, details: detailsOf(block), idle: isIdle(block, owner) || (whole && !isBusy(block)), whole, zone, start, length, real: !until && lasts && !lasts.days ? lasts.minutes : undefined };
  };
  const markIn = ({ zone, start, whole }: Entry, property: Property, value: unknown): Mark => {
    const time = timeIn(property, value, zone);
    const wall = onClockOf(zone, time);
    // Outlook also writes the bare day as midnight.
    const byDay = whole || time.whole || (minuteOf(wall) === 0 && minuteOf(start) !== 0);
    return { wall: byDay ? wall - minuteOf(wall) : wall, byDay };
  };

  let skipped = cut ? 1 : 0;
  const series: Entry[] = [];
  const moved = new Map<string, Entry[]>();
  for (const text of events) {
    try {
      const entry = entryOf(parse(text));
      if (one(entry.block, "recurrence-id")) {
        const id = textOf(entry.block, "uid");
        moved.set(id, [...(moved.get(id) ?? []), entry]);
      } else series.push(entry);
    } catch {
      skipped += 1;
    }
  }

  const meetings: Meeting[] = [];
  const daysOff = new Set<number>();
  /** Writes down one date. Returns false when there is nothing to write down. */
  const write = (entry: Entry, start: number, length: number): boolean => {
    const { details, idle, whole, zone } = entry;
    if (idle) return false;
    const off = (from: number, until: number): true => {
      for (let day = Math.max(0, Math.floor(from / DAY)); day < Math.min(until / DAY, from / DAY + 366); day += 1) daysOff.add(day);
      return true;
    };
    // From midnight to midnight, or a minute short of it, is a whole day as well.
    const isWhole = (from: number, until: number) => minuteOf(from) === 0 && (minuteOf(until) === 0 || minuteOf(until) === DAY - 1) && until - from >= DAY - 1;
    if (whole || isWhole(start, start + length)) return off(start, start + length);
    const begins = momentAt(zone, start);
    const real = length === entry.length && entry.real !== undefined ? entry.real : momentAt(zone, start + length) - begins;
    // In the hour that the clocks skip, the end can come before the start. Then the written length holds.
    const lasts = real > 0 ? real : length;
    const from = wallAt(here, begins);
    const until = wallAt(here, begins + lasts);
    if (isWhole(from, until)) return off(from, until);
    if (lasts <= 0 || lasts > LONGEST || from < 0) return false;
    // The night on which the clocks change is an hour longer or shorter than it looks.
    meetings.push({ ...details, start: from, end: lasts < DAY ? from + lasts : until });
    if (meetings.length > LIMIT) throw new CalendarError(messages.many);
    return true;
  };

  /** Every date of an entry on its own clock, some of them with their own length. */
  const datesIn = (entry: Entry): Map<number, number> => {
    const { block, zone, start, length } = entry;
    const dates = new Map<number, number>();
    const keep = (at: number, lasts = length) => {
      dates.set(at, lasts);
      if (dates.size > MOST) throw new TooOften();
    };
    const rules = rulesOf(block);
    for (const rule of rules) {
      let last = end;
      if (rule.until !== undefined) {
        const until = written(rule.until);
        last = until.whole ? until.wall + DAY - 1 : until.utc ? wallAt(zone, until.wall) : until.wall;
      }
      for (const at of datesOf(rule, start, Math.min(end, last))) keep(at);
    }
    if (!rules.length) keep(start);
    const each = (key: string, use: (property: Property, value: unknown) => void) => {
      for (const property of all(block, key)) {
        for (const value of property.slice(3)) {
          try {
            use(property, value);
          } catch (error) {
            if (error instanceof TooOften) throw error;
          }
        }
      }
    };
    each("rdate", (property, value) => {
      const [first, last] = Array.isArray(value) ? value : [value];
      const time = timeIn(property, first, zone);
      const at = time.whole ? time.wall + minuteOf(start) : onClockOf(zone, time);
      const lasts = last === undefined ? undefined : lengthIn(String(last));
      keep(at, last === undefined ? length : lasts ? lasts.days * DAY + lasts.minutes : onClockOf(zone, timeIn(property, last, zone)) - at);
    });
    each("exdate", (property, value) => {
      const mark = markIn(entry, property, value);
      if (!mark.byDay) dates.delete(mark.wall);
      else for (const at of dates.keys()) if (hits(mark, at)) dates.delete(at);
    });
    return dates;
  };

  const used = new Set<Entry>();
  const endless = new Set<string>();
  let repeats = false;
  series.forEach((entry, index) => {
    if (index % 100 === 0) tell(index, series.length);
    // None of it takes place. Dates that were moved out of it are looked at below.
    if (entry.idle) {
      skipped += 1;
      return;
    }
    let some = false;
    try {
      const id = textOf(entry.block, "uid");
      const changes = (id ? (moved.get(id) ?? []) : []).flatMap((change) => {
        try {
          const property = one(change.block, "recurrence-id") as Property;
          return [{ change, mark: markIn(entry, property, property[3]), onwards: /^thisandfuture$/i.test(about(property, "range")) }];
        } catch {
          return [];
        }
      });
      const onwards = changes.filter((one) => one.onwards).sort((a, b) => a.mark.wall - b.mark.wall);
      const dates = datesIn(entry);
      if (dates.size > 1 || rulesOf(entry.block).length) repeats = true;
      for (const [at, length] of [...dates].sort(([a], [b]) => a - b)) {
        const exact = changes.filter((one) => !one.onwards && hits(one.mark, at));
        const later = onwards.findLast(({ mark }) => mark.wall <= at);
        for (const { change } of exact) used.add(change);
        const own = exact.at(-1)?.change;
        if (own) some = write(own, own.start, own.length) || some;
        else if (later) {
          used.add(later.change);
          const { zone, start, length: lasts } = later.change;
          // Moved by as much as the date from which on it holds.
          const shift = wallAt(entry.zone, momentAt(zone, start)) - later.mark.wall - (later.mark.byDay ? minuteOf(entry.start) : 0);
          some = write(later.change, zone === entry.zone ? at + shift : wallAt(zone, momentAt(entry.zone, at + shift)), lasts) || some;
        } else some = write(entry, at, length) || some;
      }
    } catch (error) {
      if (error instanceof CalendarError) throw error;
      if (error instanceof TooOften) endless.add(entry.details.title);
    }
    if (!some) skipped += 1;
  });

  // A single date out of a series: its series is in another file, was cancelled, or no longer has that date.
  for (const entry of [...moved.values()].flat()) {
    if (!used.has(entry) && entry.start <= end && !write(entry, entry.start, entry.length)) skipped += 1;
  }

  if (!meetings.length && !daysOff.size) throw new CalendarError(endless.size ? messages.many : cut ? messages.cut : messages.empty);
  meetings.sort((a, b) => a.start - b.start);
  return { name, meetings, daysOff: [...daysOff].sort((a, b) => a - b), skipped, through: repeats ? through : undefined, ...(endless.size ? { endless: [...endless] } : {}), ...(strange.size ? { strange: [...strange] } : {}) };
}
