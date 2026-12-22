// Numbers, times and dates in the language on screen. English is written out
// by hand: the pages are built on a server, and its idea of a date must not
// differ by a space from the browser's.
import { plural, t } from "./i18n";
import { dateOf, monthOf, type Range, weekdayOf } from "./time/clock";

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** Any Monday, to ask for the names of weekdays. */
const someMonday = 4;

type Length = "long" | "short" | "narrow";
type Figure = { value: string; unit: string };

export type Words = {
  lang: string;
  /** Written from right to left. */
  rtl: boolean;
  number: (value: number, digits?: number) => string;
  percent: (share: number) => string;
  /** Hours as a figure with its unit apart: 14.8 and h. */
  hours: (minutes: number) => Figure;
  /** Hours in running text: 14.8 h. */
  hoursText: (minutes: number) => string;
  /** 1 h 30 m */
  duration: (minutes: number) => string;
  /** 09:30. The end of a day stays 24:00. */
  time: (minutes: number) => string;
  weekday: (index: number, length?: Length) => string;
  month: (index: number, length?: Length) => string;
  monthYear: (day: number) => string;
  /** Monday 16 March */
  day: (day: number, length?: Exclude<Length, "narrow">) => string;
  /** 16 to 22 March. A range over two months has short names in any case. */
  range: (range: Range, length?: Exclude<Length, "narrow">) => string;
  year: (year: number) => string;
  money: (amount: number, currency: string) => string;
  /** A count with its noun. The number is written the way the language writes numbers. */
  count: (value: number, one: string, other: string, values?: Record<string, string | number>) => string;
};

const count = (number: Words["number"]): Words["count"] => (value, one, other, values) => plural(value, one, other, values).replace(String(value), number(value));
/** Large sums need no decimals, small ones do. */
const cents = (amount: number) => (Math.abs(amount) < 100 && !Number.isInteger(amount) ? 2 : 0);
/** Halves and quarters are worth a decimal; nobody plans in hundredths. */
const step = (minutes: number) => (minutes >= 6000 || minutes % 60 === 0 ? 0 : 1);
/** 14.75 is 14.8, and 0.05 stays 0.1 rather than nothing. */
const hour = (minutes: number) => (minutes > 0 && minutes < 6 ? 0.1 : minutes / 60);

function english(): Words {
  const number: Words["number"] = (value, digits = 0) => {
    const [whole, rest] = Math.abs(value).toFixed(digits).split(".");
    const sign = value < 0 && Number(value.toFixed(digits)) !== 0 ? "-" : "";
    return `${sign}${whole.replace(/\B(?=(\d{3})+$)/g, ",")}${rest && Number(rest) ? `.${rest.replace(/0+$/, "")}` : ""}`;
  };
  const hours: Words["hours"] = (minutes) => ({ value: number(hour(minutes), step(minutes)), unit: "h" });
  const month: Words["month"] = (index, length = "long") => (length === "long" ? months[index] : months[index].slice(0, length === "short" ? 3 : 1));
  const weekday: Words["weekday"] = (index, length = "long") => (length === "long" ? weekdays[index] : weekdays[index].slice(0, length === "short" ? 3 : 1));
  const date = (day: number) => dateOf(day).getUTCDate();
  return {
    lang: "en",
    rtl: false,
    number,
    percent: (share) => `${number(share * 100)}%`,
    hours,
    hoursText: (minutes) => `${hours(minutes).value}\u00a0h`,
    duration: (minutes) => (minutes < 60 ? `${number(minutes)}\u00a0min` : `${number(Math.floor(minutes / 60))}\u00a0h${minutes % 60 ? ` ${Math.round(minutes % 60)}\u00a0min` : ""}`),
    time: (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
    weekday,
    month,
    monthYear: (day) => `${months[monthOf(day)]} ${dateOf(day).getUTCFullYear()}`,
    day: (day, length = "long") => `${weekday(weekdayOf(day), length)} ${date(day)} ${month(monthOf(day), length)}`,
    range: ([from, until], length = "long") => {
      const last = until - 1;
      if (last <= from) return `${date(from)} ${month(monthOf(from), length)}`;
      return monthOf(from) === monthOf(last) ? `${date(from)} to ${date(last)} ${month(monthOf(last), length)}` : `${date(from)} ${month(monthOf(from), "short")} to ${date(last)} ${month(monthOf(last), "short")}`;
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
  const numbers = [0, 1, 2].map((digits) => new Intl.NumberFormat(lang, { maximumFractionDigits: digits }));
  const number: Words["number"] = (value, digits = 0) => numbers[Math.min(2, digits)].format(value);
  const plain = new Intl.NumberFormat(lang, { useGrouping: false });
  const two = new Intl.NumberFormat(lang, { minimumIntegerDigits: 2 });
  const percents = new Intl.NumberFormat(lang, { style: "percent" });
  // In some languages the narrow form of "hour" is a letter nobody reads as an hour.
  const unitDisplay = ["ja", "tr", "uk", "nl", "vi"].includes(lang) ? "short" : "narrow";
  const unit = (name: "hour" | "minute", digits: number) => new Intl.NumberFormat(lang, { style: "unit", unit: name, unitDisplay, maximumFractionDigits: digits });
  const hourUnits = [unit("hour", 0), unit("hour", 1)];
  const minuteUnit = unit("minute", 0);
  const hours: Words["hours"] = (minutes) => {
    const parts = hourUnits[step(minutes)].formatToParts(hour(minutes));
    const pick = (wanted: boolean) => parts.filter(({ type }) => (type === "unit") === wanted && type !== "literal").map(({ value }) => value).join("").trim();
    return { value: pick(false), unit: pick(true) };
  };
  const names = {
    weekday: { long: date({ weekday: "long" }), short: date({ weekday: "short" }), narrow: date({ weekday: "narrow" }) },
    month: { long: date({ month: "long" }), short: date({ month: "short" }), narrow: date({ month: "narrow" }) },
    day: { long: date({ weekday: "long", day: "numeric", month: "long" }), short: date({ weekday: "short", day: "numeric", month: "short" }) },
  };
  const monthYear = date({ month: "long", year: "numeric" });
  const spans = { long: date({ day: "numeric", month: "long" }), short: date({ day: "numeric", month: "short" }) };
  const money = new Map<string, Intl.NumberFormat>();
  const tight = (text: string) => text.replaceAll(" ", "\u00a0");
  return {
    lang,
    rtl: lang === "ar" || lang === "ur",
    number,
    percent: (share) => percents.format(share),
    hours,
    hoursText: (minutes) => tight(hourUnits[step(minutes)].format(hour(minutes))),
    duration: (minutes) => {
      if (minutes < 60) return tight(minuteUnit.format(minutes));
      const whole = tight(hourUnits[0].format(Math.floor(minutes / 60)));
      return minutes % 60 ? `${whole} ${tight(minuteUnit.format(minutes % 60))}` : whole;
    },
    time: (minutes) => `${two.format(Math.floor(minutes / 60))}:${two.format(minutes % 60)}`,
    weekday: (index, length = "long") => names.weekday[length].format(ms(someMonday + index)),
    month: (index, length = "long") => names.month[length].format(Date.UTC(2026, index, 1)),
    monthYear: (day) => monthYear.format(ms(day)),
    day: (day, length = "long") => names.day[length].format(ms(day)),
    range: ([from, until], length = "long") => spans[monthOf(from) === monthOf(until - 1) ? length : "short"].formatRange(ms(from), ms(until - 1)),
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
