// Time zones, whatever a file calls them: "Europe/Berlin", the names Windows
// uses, "GMT+0200", or a zone that the file describes itself.
import { DAY } from "./clock";
import { datesOf, type Recur } from "./repeat";

/** Minutes ahead of Greenwich at a moment. Moments are minutes since 1970 in Greenwich. */
export type Zone = (moment: number) => number;

/** The clock of this device. */
export const device: Zone = (moment) => -new Date(moment * 60_000).getTimezoneOffset();
export const greenwich: Zone = () => 0;

/** What the clock on the wall says at a moment. */
export const wallAt = (zone: Zone, moment: number): number => moment + zone(moment);

/** The moment at which the clock on the wall says this. For an hour that comes twice, or not at all, the offset from before the change holds, as the standard asks. */
export function momentAt(zone: Zone, wall: number): number {
  const before = zone(wall - DAY);
  const early = wall - before;
  const after = zone(early);
  if (after === before) return early;
  return zone(wall - after) === after ? wall - after : early;
}

// ---- Zones the browser knows ----------------------------------------------

function fromBrowser(name: string): Zone | undefined {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat("en-US", { timeZone: name, timeZoneName: "longOffset", hour: "numeric" });
  } catch {
    return undefined;
  }
  const ask = (moment: number): number => {
    const parts = format.formatToParts(moment * 60_000).find(({ type }) => type === "timeZoneName")?.value.match(/([+-])(\d\d):(\d\d)/);
    return parts ? (parts[1] === "-" ? -1 : 1) * (Number(parts[2]) * 60 + Number(parts[3])) : 0;
  };
  // Asking takes long. Once a day will do, except on the days on which the clocks change.
  const known = new Map<number, number>();
  const atStart = (day: number): number => {
    let offset = known.get(day);
    if (offset === undefined) {
      offset = ask(day * DAY);
      known.set(day, offset);
    }
    return offset;
  };
  return (moment) => {
    const day = Math.floor(moment / DAY);
    return atStart(day) === atStart(day + 1) ? atStart(day) : ask(moment);
  };
}

// ---- Names ----------------------------------------------------------------

/** The names of Windows, without "Standard Time", as Unicode CLDR maps them. */
const windows = new Map(
  `Afghanistan:Asia/Kabul|Alaska:America/Anchorage|Alaskan:America/Anchorage|Aleutian:America/Adak|Altai:Asia/Barnaul|Arab:Asia/Riyadh|Arabian:Asia/Dubai|Arabic:Asia/Baghdad|Argentina:America/Buenos_Aires|Astrakhan:Europe/Astrakhan|Atlantic:America/Halifax|AUS Central:Australia/Darwin|Aus Central W.:Australia/Eucla|AUS Eastern:Australia/Sydney|Azerbaijan:Asia/Baku|Azores:Atlantic/Azores|Bahia:America/Bahia|Bangladesh:Asia/Dhaka|Belarus:Europe/Minsk|Bougainville:Pacific/Bougainville|Canada Central:America/Regina|Cape Verde:Atlantic/Cape_Verde|Caucasus:Asia/Yerevan|Cen. Australia:Australia/Adelaide|Central:America/Chicago|Central (Mexico):America/Mexico_City|Central America:America/Guatemala|Central Asia:Asia/Bishkek|Central Brazilian:America/Cuiaba|Central Europe:Europe/Budapest|Central European:Europe/Warsaw|Central Pacific:Pacific/Guadalcanal|Chatham Islands:Pacific/Chatham|China:Asia/Shanghai|Cuba:America/Havana|Dateline:Etc/GMT+12|E. Africa:Africa/Nairobi|E. Australia:Australia/Brisbane|E. Europe:Europe/Chisinau|E. South America:America/Sao_Paulo|Easter Island:Pacific/Easter|Eastern:America/New_York|Eastern (Mexico):America/Cancun|Egypt:Africa/Cairo|Ekaterinburg:Asia/Yekaterinburg|Fiji:Pacific/Fiji|FLE:Europe/Kiev|Georgian:Asia/Tbilisi|GMT:Europe/London|Greenland:America/Godthab|Greenwich:Atlantic/Reykjavik|GTB:Europe/Bucharest|Haiti:America/Port-au-Prince|Hawaiian:Pacific/Honolulu|India:Asia/Kolkata|Iran:Asia/Tehran|Israel:Asia/Jerusalem|Jordan:Asia/Amman|Kaliningrad:Europe/Kaliningrad|Kamchatka:Asia/Kamchatka|Korea:Asia/Seoul|Libya:Africa/Tripoli|Line Islands:Pacific/Kiritimati|Lord Howe:Australia/Lord_Howe|Magadan:Asia/Magadan|Magallanes:America/Punta_Arenas|Marquesas:Pacific/Marquesas|Mauritius:Indian/Mauritius|Mid-Atlantic:Etc/GMT+2|Middle East:Asia/Beirut|Montevideo:America/Montevideo|Morocco:Africa/Casablanca|Mountain:America/Denver|Mountain (Mexico):America/Mazatlan|Myanmar:Asia/Yangon|N. Central Asia:Asia/Novosibirsk|Namibia:Africa/Windhoek|Nepal:Asia/Kathmandu|New Zealand:Pacific/Auckland|Newfoundland:America/St_Johns|Norfolk:Pacific/Norfolk|North Asia:Asia/Krasnoyarsk|North Asia East:Asia/Irkutsk|North Korea:Asia/Pyongyang|Omsk:Asia/Omsk|Pacific:America/Los_Angeles|Pacific (Mexico):America/Tijuana|Pacific SA:America/Santiago|Pakistan:Asia/Karachi|Paraguay:America/Asuncion|Qyzylorda:Asia/Qyzylorda|Romance:Europe/Paris|Russia Time Zone 3:Europe/Samara|Russia Time Zone 10:Asia/Srednekolymsk|Russia Time Zone 11:Asia/Kamchatka|Russian:Europe/Moscow|SA Eastern:America/Cayenne|SA Pacific:America/Bogota|SA Western:America/La_Paz|Saint Pierre:America/Miquelon|Sakhalin:Asia/Sakhalin|Samoa:Pacific/Apia|Sao Tome:Africa/Sao_Tome|Saratov:Europe/Saratov|SE Asia:Asia/Bangkok|Singapore:Asia/Singapore|South Africa:Africa/Johannesburg|South Sudan:Africa/Juba|Sri Lanka:Asia/Colombo|Sudan:Africa/Khartoum|Syria:Asia/Damascus|Taipei:Asia/Taipei|Tasmania:Australia/Hobart|Tocantins:America/Araguaina|Tokyo:Asia/Tokyo|Tomsk:Asia/Tomsk|Tonga:Pacific/Tongatapu|Transbaikal:Asia/Chita|Turkey:Europe/Istanbul|Turks And Caicos:America/Grand_Turk|Ulaanbaatar:Asia/Ulaanbaatar|US Eastern:America/Indianapolis|US Mountain:America/Phoenix|Venezuela:America/Caracas|Vladivostok:Asia/Vladivostok|Volgograd:Europe/Volgograd|W. Australia:Australia/Perth|W. Central Africa:Africa/Lagos|W. Europe:Europe/Berlin|W. Mongolia:Asia/Hovd|West Asia:Asia/Tashkent|West Bank:Asia/Hebron|West Pacific:Pacific/Port_Moresby|Yakutsk:Asia/Yakutsk|Yukon:America/Whitehorse`
    .split("|")
    .map((line): [string, string] => [line.slice(0, line.lastIndexOf(":")).toLowerCase(), line.slice(line.lastIndexOf(":") + 1)]),
);
const regions = ["Europe", "America", "Asia", "Africa", "Australia", "Pacific", "Atlantic", "Indian"];
const distance = /^(?:UTC|GMT|Z)?\s*(?:([+−-])\s*(\d{1,2})(?::?(\d\d))?)?$/i;

const bare = (name: string): string => name.replace(/^["'\s]+|["'\s]+$/g, "");

/** "UTC", "GMT+0200", "-05:30": the same all year. */
function fixed(text: string): Zone | undefined {
  const parts = text ? distance.exec(text) : null;
  if (!parts) return undefined;
  const offset = (Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0)) * (!parts[1] || parts[1] === "+" ? 1 : -1);
  return () => offset;
}

/** The zone behind a name, or undefined when nobody knows it. */
export function zoneNamed(name: string): Zone | undefined {
  const text = bare(name);
  const same = fixed(text);
  if (same || !text) return same;
  // Some programs put their own address in front: /freeassociation.sourceforge.net/Europe/Berlin
  const steps = text.split("/").filter(Boolean);
  for (let size = Math.min(3, steps.length); size > 0; size -= 1) {
    const zone = fromBrowser(steps.slice(-size).join("/"));
    if (zone) return zone;
  }
  // Outlook also writes what its menu shows: (UTC+01:00) Amsterdam, Berlin, Bern, Rome
  const [, ahead, shown = text] = /^\(((?:UTC|GMT)[^)]*)\)\s*(.+)$/i.exec(text) ?? [];
  const short = shown.replace(/\((?:US & )?Canada\)/i, "").replace(/\b(?:standard |daylight |summer )?time\b(?! zone)/i, "").replace(/\s+/g, " ").trim().toLowerCase();
  const listed = windows.get(short);
  if (listed) return fromBrowser(listed);
  for (const city of shown.split(/[,/]/)) {
    for (const region of regions) {
      const zone = city.trim() ? fromBrowser(`${region}/${city.trim().replace(/\s+/g, "_")}`) : undefined;
      if (zone) return zone;
    }
  }
  return ahead ? fixed(ahead) : undefined;
}

// ---- Zones the file describes ---------------------------------------------

/** When a zone goes over to another offset, on the clock from before, and how that repeats. */
export type Turn = { at: number; from: number; to: number; rules: readonly Recur[]; more: readonly number[]; until?: number };

/** A zone from its description. `end` is the last moment anyone will ask about. */
export function zoneOf(turns: readonly Turn[], end: number): Zone | undefined {
  const changes: { moment: number; from: number; to: number }[] = [];
  for (const { at, from, to, rules, more, until = end } of turns) {
    const walls = new Set([at, ...more, ...rules.flatMap((rule) => [...datesOf(rule, at, Math.min(end, until) + from)])]);
    for (const wall of walls) changes.push({ moment: wall - from, from, to });
  }
  if (!changes.length) return undefined;
  changes.sort((a, b) => a.moment - b.moment);
  return (moment) => {
    let low = 0;
    let high = changes.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (changes[middle].moment <= moment) low = middle + 1;
      else high = middle;
    }
    return low ? changes[low - 1].to : changes[0].from;
  };
}
