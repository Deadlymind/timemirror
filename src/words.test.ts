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
    expect(words.number(14.75, 1)).toBe("14.8");
    expect(words.number(-0.2)).toBe("0");
    expect(words.hours(885)).toEqual({ value: "14.8", unit: "h" });
    expect(words.hoursText(66180)).toBe("1,103\u00a0h");
    expect(words.hoursText(3)).toBe("0.1\u00a0h");
    expect(words.duration(90)).toBe("1\u00a0h 30\u00a0min");
    expect(words.duration(45)).toBe("45\u00a0min");
    expect(words.time(570)).toBe("09:30");
    expect(words.time(1440)).toBe("24:00");
    expect(words.day(monday)).toBe("Monday 16 March");
    expect(words.range([monday, monday + 7])).toBe("16 to 22 March");
    expect(words.range([monday + 14, monday + 21])).toBe("30 Mar to 5 Apr");
    expect(words.money(48397.5, "EUR")).toBe("€48,398");
    expect(words.money(12.5, "CHF")).toBe("CHF\u00a012.50");
    expect(words.count(1, "{count} event", "{count} events")).toBe("1 event");
    expect(words.count(1200, "{count} event", "{count} events")).toBe("1,200 events");
  });
  it("leaves the rest to the language", () => {
    expect(wordsIn("de").weekday(0)).toBe("Montag");
    expect(wordsIn("de").month(2)).toBe("März");
    expect(wordsIn("de").hoursText(885)).toContain("14,8");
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
