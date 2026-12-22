import { describe, expect, it } from "vitest";
import { archive } from "../../e2e/archive";
import { isZip, openZip } from "./zip";

const text = async (bytes: Promise<Uint8Array>) => new TextDecoder().decode(await bytes);

describe("ZIP archives", () => {
  it("unpacks stored and packed files", async () => {
    const long = "BEGIN:VCALENDAR\r\n".repeat(400);
    const files = openZip(archive([{ name: "takeout/work.ics", text: long, packed: true }, { name: "home.ics", text: "short", packed: false }]));
    expect(files.map(({ name }) => name)).toEqual(["work.ics", "home.ics"]);
    expect(await text(files[0].bytes())).toBe(long);
    expect(await text(files[1].bytes())).toBe("short");
  });
  it("leaves out folders, and the shadows a Mac adds", () => {
    const files = openZip(archive(["Calendars/", "Calendars/work.ics", "__MACOSX/Calendars/._work.ics", "__MACOSX/._Calendars"].map((name) => ({ name, text: "", packed: false }))));
    expect(files.map(({ name }) => name)).toEqual(["work.ics"]);
  });
  it("knows an archive from a calendar", () => {
    expect(isZip(archive([{ name: "a", text: "", packed: false }]))).toBe(true);
    expect(isZip(new TextEncoder().encode("BEGIN:VCALENDAR and more than that"))).toBe(false);
  });
  it("refuses damaged and locked archives", async () => {
    const good = archive([{ name: "a.ics", text: "text", packed: true, locked: true }]);
    await expect(openZip(good)[0].bytes()).rejects.toThrow("locked");
    expect(() => openZip(good.slice(0, 40))).toThrow();
  });
});
