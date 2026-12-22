// Numbers, times and dates in the language on screen. English is written out
// by hand: the pages are built on a server, and its idea of a date must not
// differ by a space from the browser's.
import { plural, t } from "./i18n";
import { dateOf, monthOf, type Range, weekdayOf, yearOf } from "./time/clock";

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Any Monday, to ask for the names of weekdays. */
const someMonday = 4;

type Length = "long" | "short" | "narrow";
/** Names of months and weekdays cut short, and the year behind the date. */
type DateStyle = { short?: boolean; year?: boolean };
/** A figure, or the unit that belongs to the figure before it. */
export type Part = { text: string; unit?: boolean };

export type Words = {
  lang: string;
  /** Written from right to left. */
  rtl: boolean;
  number: (value: number) => string;
  percent: (share: number) => string;
  /** How long something takes: 4 h 15, 4 h 05, 15 min, and whole hours from a hundred on. */
  duration: (minutes: number) => string;
  /** The same in parts, to set the units smaller than the figures. */
  parts: (minutes: number) => Part[];
  /** 09:30. The end of a day stays 24:00. */
  time: (minutes: number) => string;
  weekday: (index: number, length?: Length) => string;
  month: (index: number, length?: Length) => string;
  monthYear: (day: number) => string;
  /** Monday 16 March */
  day: (day: number, style?: DateStyle) => string;
  /** 16 to 22 March. A range over two months has short names in any case, and one over two years names both. */
  range: (range: Range, style?: DateStyle) => string;
  year: (year: number) => string;
  money: (amount: number, currency: string) => string;
  /** A count with its noun. The number is written the way the language writes numbers. */
  count: (value: number, one: string, other: string, values?: Record<string, string | number>) => string;
};

const count = (number: Words["number"]): Words["count"] => (value, one, other, values) => plural(value, one, other, values).replace(String(value), number(value));
/** Large sums need no decimals, small ones do. */
const cents = (amount: number) => (Math.abs(amount) < 100 && !Number.isInteger(amount) ? 2 : 0);

/** Hours and minutes, the way they are said. Beside a hundred hours nobody asks for the minutes. */
function split(minutes: number): { hours?: number; rest?: number } {
  const whole = Math.round(minutes);
  if (whole > 0 && whole < 60) return { rest: whole };
  return whole < 6000 ? { hours: Math.floor(whole / 60), rest: whole % 60 || undefined } : { hours: Math.round(whole / 60) };
}
type Lengths = Pick<Words, "duration" | "parts">;
/** These languages write 4 h 15, and the minutes behind the h need no unit of their own. */
const withH = ["de", "es", "fr", "it", "pl", "pt"];
function shortLengths(number: Words["number"]): Lengths {
  const parts: Words["parts"] = (minutes) => {
    const { hours, rest = 0 } = split(minutes);
    if (hours === undefined) return [{ text: number(rest) }, { text: "min", unit: true }];
    return [{ text: number(hours) }, { text: "h", unit: true }, ...(rest ? [{ text: String(rest).padStart(2, "0") }] : [])];
  };
  return { parts, duration: (minutes) => parts(minutes).map(({ text }) => text).join("\u00a0") };
}
/** The others name both units, in the words of their own language. */
function longLengths(lang: string): Lengths {
  // In some languages the narrow form of "hour" is a letter nobody reads as an hour.
  const unitDisplay = ["ja", "tr", "uk", "nl", "vi"].includes(lang) ? "short" : "narrow";
  const [hour, minute] = (["hour", "minute"] as const).map((unit) => new Intl.NumberFormat(lang, { style: "unit", unit, unitDisplay, maximumFractionDigits: 0 }));
  const figures = (minutes: number) => {
    const { hours, rest } = split(minutes);
    return [
      { format: hour, value: hours },
      { format: minute, value: rest },
    ].filter((one): one is { format: Intl.NumberFormat; value: number } => one.value !== undefined);
  };
  return {
    duration: (minutes) => figures(minutes).map(({ format, value }) => format.format(value).replaceAll(" ", "\u00a0")).join(" "),
    parts: (minutes) =>
      figures(minutes).flatMap(({ format, value }) => {
        const written = format.formatToParts(value).filter(({ type }) => type !== "literal");
        const text = (unit: boolean) => written.filter(({ type }) => (type === "unit") === unit).map((part) => part.value).join("");
        return [{ text: text(false) }, { text: text(true), unit: true }];
      }),
  };
}

function english(): Words {
  const number: Words["number"] = (value) => {
    const whole = Math.round(Math.abs(value));
    return `${value < 0 && whole ? "-" : ""}${String(whole).replace(/\B(?=(\d{3})+$)/g, ",")}`;
  };
  const month: Words["month"] = (index, length = "long") => (length === "long" ? months[index] : months[index].slice(0, length === "short" ? 3 : 1));
  const weekday: Words["weekday"] = (index, length = "long") => (length === "long" ? weekdays[index] : weekdays[index].slice(0, length === "short" ? 3 : 1));
  const date = (day: number) => dateOf(day).getUTCDate();
  return {
    lang: "en",
    rtl: false,
    number,
    percent: (share) => `${number(share * 100)}%`,
    ...shortLengths(number),
    time: (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
    weekday,
    month,
    monthYear: (day) => `${months[monthOf(day)]} ${dateOf(day).getUTCFullYear()}`,
    day: (day, { short, year } = {}) => {
      const length = short ? "short" : "long";
      return `${weekday(weekdayOf(day), length)} ${date(day)} ${month(monthOf(day), length)}${year ? ` ${yearOf(day)}` : ""}`;
    },
    range: ([from, until], { short, year } = {}) => {
      const last = until - 1;
      const behind = (day: number) => (year ? ` ${yearOf(day)}` : "");
      if (monthOf(from) === monthOf(last)) return `${last > from ? `${date(from)} to ` : ""}${date(last)} ${month(monthOf(last), short ? "short" : "long")}${behind(last)}`;
      const [a, b] = [from, last].map((day) => `${date(day)} ${month(monthOf(day), "short")}`);
      return `${a}${yearOf(from) === yearOf(last) ? "" : behind(from)} to ${b}${behind(last)}`;
    },
    year: String,
    money: (amount, currency) => {
      const sign = { EUR: "€", GBP: "£", USD: "$" }[currency];
      const written = cents(amount) ? amount.toFixed(2) : number(amount);
      return sign ? `${sign}${written}` : `${currency}\u00a0${written}`;
    },
    count: count(number),
  };
}

function other(lang: string): Words {
  const zone = { calendar: "gregory", timeZone: "UTC" } as const;
  const date = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang, { ...zone, ...options });
  const ms = (day: number) => day * 86_400_000;
  const whole = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
  const number: Words["number"] = (value) => whole.format(value);
  const plain = new Intl.NumberFormat(lang, { useGrouping: false });
  const two = new Intl.NumberFormat(lang, { minimumIntegerDigits: 2 });
  const percents = new Intl.NumberFormat(lang, { style: "percent" });
  const names = {
    weekday: { long: date({ weekday: "long" }), short: date({ weekday: "short" }), narrow: date({ weekday: "narrow" }) },
    month: { long: date({ month: "long" }), short: date({ month: "short" }), narrow: date({ month: "narrow" }) },
  };
  const monthYear = date({ month: "long", year: "numeric" });
  /** Long and short dates, without the year and with it. */
  const styles = (weekday: boolean) => {
    const made = [false, true].map((year) => (["long", "short"] as const).map((length) => date({ weekday: weekday ? length : undefined, day: "numeric", month: length, year: year ? "numeric" : undefined })));
    return ({ short = false, year = false }: DateStyle) => made[Number(year)][Number(short)];
  };
  const [dates, spans] = [styles(true), styles(false)];
  const money = new Map<string, Intl.NumberFormat>();
  return {
    lang,
    rtl: lang === "ar" || lang === "ur",
    number,
    percent: (share) => percents.format(share),
    ...(withH.includes(lang) ? shortLengths(number) : longLengths(lang)),
    time: (minutes) => `${two.format(Math.floor(minutes / 60))}:${two.format(minutes % 60)}`,
    weekday: (index, length = "long") => names.weekday[length].format(ms(someMonday + index)),
    month: (index, length = "long") => names.month[length].format(Date.UTC(2026, index, 1)),
    monthYear: (day) => monthYear.format(ms(day)),
    day: (day, style = {}) => dates(style).format(ms(day)),
    range: ([from, until], style = {}) => spans(monthOf(from) === monthOf(until - 1) ? style : { ...style, short: true }).formatRange(ms(from), ms(until - 1)),
    year: (year) => plain.format(year),
    money: (amount, currency) => {
      const digits = cents(amount);
      const id = `${currency}${digits}`;
      let format = money.get(id);
      if (!format) {
        format = new Intl.NumberFormat(lang, { style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits });
        money.set(id, format);
      }
      return format.format(amount);
    },
    count: count(number),
  };
}

const made = new Map<string, Words>();
/** The formats of a language. They are made once, since Intl takes its time. */
export function wordsIn(lang: string): Words {
  let words = made.get(lang);
  if (!words) {
    words = lang === "en" ? english() : other(lang);
    made.set(lang, words);
  }
  return words;
}

/** How heavy a word or a figure is set: light for few hours, black for many. */
export const weight = (share: number): number => Math.round(300 + 600 * Math.min(1, Math.max(0, share)));

/** A title of ours in the language on screen, and a title from a file as it is. */
export const shown = ({ title, ours }: { title: string; ours?: boolean }): string => (ours ? t(title) : title);
export const called = ({ name, ours }: { name: string; ours?: boolean }): string => (ours ? t(name) : name);
export const said = ({ text, ours }: { text: string; ours?: boolean }): string => (ours ? t(text) : text);
