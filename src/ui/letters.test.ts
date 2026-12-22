import { describe, expect, it } from "vitest";
import { broken, emsOf, fitted, shortened } from "./letters";

describe("room for words", () => {
  it("gives wide letters more than narrow ones", () => {
    expect(emsOf("mm")).toBeGreaterThan(emsOf("ii"));
    expect(emsOf("会議")).toBe(2);
  });
  it("makes a long headline smaller and leaves a short one alone", () => {
    expect(fitted("Zeit", 600, 60)).toBe(60);
    expect(fitted("Wohin geht deine Zeit eigentlich, und wer hat sie", 600, 60)).toBeLessThan(40);
  });
  it("cuts with dots, and drops what would be a letter or two", () => {
    expect(shortened("Handle committee", 20)).toBe("Handle committee");
    expect(shortened("Handle committee", 4)).toMatch(/^Handl?e?…$/);
    expect(shortened("Handle", 0.8)).toBe("");
  });
  it("breaks lines between words first", () => {
    expect(broken("Handle committee", [5, 5, 5])).toEqual(["Handle", "committee"]);
    expect(broken("One-to-one with Robin", [9, 9])).toEqual(["One-to-one with", "Robin"]);
    expect(broken("Swim before work", [4])[0]).toContain("…");
    expect(broken("", [4, 4])).toEqual([]);
  });
});
