// Everything a visitor can change in the editor, as one value that is replaced
// and never changed in place: undo, the draft and the report all rest on that.
import type { Calendar, Change, Settings, WhatIf } from "../time/calendar";
import { asItIs, gather, keyOf, standard, windowsOf } from "../time/calendar";
import { DAY, dayFrom, type Kind, type Period, today, weekStartOf } from "../time/clock";
import type { Group } from "../time/groups";
import { sampleCalendars, sampleDay, sampleGroups } from "../time/sample";

export type Desk = {
  calendars: readonly Calendar[];
  settings: Settings;
  whatIf: WhatIf;
  groups: readonly Group[];
  /** People in a meeting, where the visitor knows better than the file. */
  heads: ReadonlyMap<string, number>;
  /** The price of an hour of one person, 0 as long as nobody has set one. */
  rate: number;
  currency: string;
};

const samplePrice = 45;
export const sampleDesk = (): Desk => ({ calendars: sampleCalendars(), settings: standard, whatIf: asItIs, groups: sampleGroups(), heads: new Map(), rate: samplePrice, currency: "EUR" });

export const isSample = ({ calendars }: Pick<Desk, "calendars">): boolean => calendars.length > 0 && calendars.every(({ id }) => id.startsWith("sample-"));

export const withChange = (desk: Desk, key: string, change: Change | null): Desk => {
  const changes = new Map(desk.whatIf.changes);
  if (change) changes.set(key, change);
  else changes.delete(key);
  return { ...desk, whatIf: { ...desk.whatIf, changes } };
};
/** A break that would leave nothing of shorter working hours goes with the old ones. */
export const withSettings = (desk: Desk, part: Partial<Settings>): Desk => {
  const settings = { ...desk.settings, ...part };
  return { ...desk, settings: windowsOf(settings).length ? settings : { ...settings, pause: null } };
};

/** Calendars on the desk that a new one of the same name would take the place of: it is most often the same calendar, saved again later. */
export const olderOf = (desk: Desk, calendars: readonly Calendar[]): readonly Calendar[] => (isSample(desk) ? [] : desk.calendars.filter(({ name }) => calendars.some((one) => one.name === name)));

/** Adds calendars, and takes others away. The first ones of the visitor take the place of the sample, and nothing that was made up for it stays: no groups, no people and no price, unless the visitor has set one. */
export function withCalendars(desk: Desk, calendars: readonly Calendar[], instead: readonly Calendar[] = []): Desk {
  if (!isSample(desk)) return { ...desk, calendars: [...desk.calendars.filter((one) => !instead.includes(one)), ...calendars] };
  return { ...desk, calendars, groups: desk.groups.filter(({ id }) => !id.startsWith("sample-")), whatIf: asItIs, heads: new Map(), rate: desk.rate === samplePrice ? 0 : desk.rate };
}

/** The period to open a calendar with: this week when there is something in it, or else the last week that has something, or the first one to come. */
export function openingPeriod(calendars: readonly Calendar[], kind: Kind = "week", now = today(), start = 0): Period {
  const { placed, daysOff } = gather(calendars);
  // A calendar with nothing but holidays opens where they are.
  const busy = placed.length ? placed.map(({ meeting }) => ({ from: Math.floor(meeting.start / DAY), until: meeting.end / DAY })) : [...daysOff].sort((a, b) => a - b).map((day) => ({ from: day, until: day + 1 }));
  if (!busy.length) return { kind, day: now };
  const monday = weekStartOf(now, start);
  const past = busy.filter(({ from }) => from < monday + 7).at(-1);
  if (past && past.until > monday) return { kind, day: now };
  return { kind, day: (past ?? busy[0]).from };
}

export const samplePeriod: Period = { kind: "week", day: sampleDay };

/** What the home page hands over in the address: a day, and the meetings that were taken out. */
export function readAddress(hash: string): { day?: number; out: string[] } | undefined {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (!params.has("day") && !params.has("out")) return undefined;
  return { day: dayFrom(params.get("day") ?? ""), out: params.getAll("out").map(keyOf).filter(Boolean).slice(0, 50) };
}

/** The desk with exactly these meetings taken out, the way the visitor left the dial of the home page. */
export function withOut(desk: Desk, out: readonly string[]): Desk {
  const { changes } = desk.whatIf;
  if (changes.size === out.length && out.every((key) => changes.get(key) === "out")) return desk;
  return { ...desk, whatIf: { ...desk.whatIf, changes: new Map(out.map((key) => [key, "out" as const])) } };
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
/** A stored desk that has lost a part, for example after an update, is not worth repairing. */
export function isDesk(value: unknown): value is Desk {
  if (!isObject(value)) return false;
  const { calendars, settings, whatIf, groups, heads, rate, currency } = value;
  return Array.isArray(calendars) && isObject(settings) && Array.isArray(settings.weekdays) && isObject(whatIf) && whatIf.changes instanceof Map && Array.isArray(groups) && heads instanceof Map && typeof rate === "number" && typeof currency === "string";
}
