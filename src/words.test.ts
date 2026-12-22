import { afterEach, describe, expect, it } from "vitest";
import { covers } from "./report/letters";
import { dayOf } from "./time/clock";
import { setDictionary } from "./i18n";
import { shown, weight, wordsIn } from "./words";

const monday = dayOf(2026, 2, 16);
afterEach(() => setDictionary("en", {}));

describe("words for numbers and dates", () => {
  it("writes English by hand, the same on the server and in the browser", () => {
    const words = wordsIn("en");
    expect(words.number(1234567)).toBe("1,234,567");
    expect(words.number(-0.2)).toBe("0");
    expect(words.time(570)).toBe("09:30");
    expect(words.time(1440)).toBe("24:00");
    expect(words.day(monday)).toBe("Monday 16 March");
    expect(words.range([monday, monday + 7])).toBe("16 to 22 March");
    expect(words.range([monday + 14, monday + 21])).toBe("30 Mar to 5 Apr");
    expect(words.range([monday, monday + 1], { year: true })).toBe("16 March 2026");
    expect(words.day(monday, { short: true, year: true })).toBe("Mon 16 Mar 2026");
    expect(words.money(48397.5, "EUR")).toBe("€48,398");
    expect(words.money(12.5, "CHF")).toBe("CHF\u00a012.50");
    expect(words.count(1, "{count} event", "{count} events")).toBe("1 event");
    expect(words.count(1200, "{count} event", "{count} events")).toBe("1,200 events");
  });
  it("has one way to write how long something takes", () => {
    const said = (minutes: number, lang = "en") => wordsIn(lang).duration(minutes).replaceAll("\u00a0", " ");
    expect([255, 245, 240, 15, 1, 0, 59.6, 885].map((minutes) => said(minutes))).toEqual(["4 h 15", "4 h 05", "4 h", "15 min", "1 min", "0 h", "1 h", "14 h 45"]);
    // Two halves of a day add up on paper: 4 h 15 and 3 h 45 are 8 h.
    expect(said(255 + 225)).toBe("8 h");
    // From a hundred hours on, nobody asks for the minutes.
    expect([5999, 6000, 66180, 66229].map((minutes) => said(minutes))).toEqual(["99 h 59", "100 h", "1,103 h", "1,104 h"]);
    expect([said(245, "de"), said(245, "fr"), said(45, "de")]).toEqual(["4 h 05", "4 h 05", "45 min"]);
    expect(said(245, "ru")).toMatch(/^4 ч 5 мин/);
    expect(said(15, "ja")).toMatch(/^15 ?分$/);
    expect(wordsIn("en").parts(885)).toEqual([{ text: "14" }, { text: "h", unit: true }, { text: "45" }]);
    expect(wordsIn("ru").parts(885)).toMatchObject([{ text: "14" }, { text: "ч", unit: true }, { text: "45" }, { unit: true }]);
  });
  it("names both years at the turn of the year", () => {
    const week53: [number, number] = [dayOf(2026, 11, 28), dayOf(2027, 0, 4)];
    expect(wordsIn("en").range(week53, { year: true })).toBe("28 Dec 2026 to 3 Jan 2027");
    expect(wordsIn("en").range(week53)).toBe("28 Dec to 3 Jan");
    expect(wordsIn("de").range(week53, { year: true })).toMatch(/2026.*2027/);
  });
  it("leaves the rest to the language", () => {
    expect(wordsIn("de").weekday(0)).toBe("Montag");
    expect(wordsIn("de").month(2)).toBe("März");
    expect(wordsIn("fr").time(570)).toBe("09:30");
    expect(wordsIn("fr")).toBe(wordsIn("fr"));
  });
  it("translates its own titles and nobody else's", () => {
    setDictionary("de", { "Client call": "Kundengespräch" });
    expect(shown({ title: "Client call", ours: true })).toBe("Kundengespräch");
    expect(shown({ title: "Client call" })).toBe("Client call");
  });
  it("sets much in black and little in light", () => {
    expect([weight(0), weight(1), weight(5)]).toEqual([300, 900, 900]);
  });
});

describe("letters for the report", () => {
  it("takes a font file only when it holds a letter that is needed", () => {
    const latin = "U+0000-00FF, U+0131, U+2000-206F";
    expect(covers(latin, new Set([0x41]))).toBe(true);
    expect(covers(latin, new Set([0x0627]))).toBe(false);
    expect(covers("U+06??", new Set([0x0627]))).toBe(true);
    expect(covers("", new Set([0x0627]))).toBe(true);
  });
});
